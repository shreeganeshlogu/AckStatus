from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_db
from app.middleware.auth import get_current_user
from app.models.customer import Customer
from app.models.order import Order
from app.models.order_status_log import OrderStatusLog
from app.models.shop import Shop
from app.schemas.order import (
    OrderCreate,
    OrderDetailResponse,
    OrderListResponse,
    OrderResponse,
    PickupRequest,
    PickupResponse,
    StatusLogEntry,
    StepAdvanceResponse,
)
from app.services.customer import hash_phone
from app.services.encryption import encryption_service
from app.services.feature_flags import require_permission
from app.services.messenger_client import messenger_client
from app.services.order_code import generate_order_code
from app.services.otp import otp_service
from app.services.pricing import calculate_order_total
from app.services.timezone import to_local, format_local

from datetime import datetime, timezone

router = APIRouter(prefix="/orders", tags=["orders"])


def _items_summary(items: list | None) -> str | None:
    if not items:
        return None
    parts = []
    for item in items:
        parts.append(f"{item['qty']}x {item['type']}")
    return ", ".join(parts)


def _localize_order(o: Order, steps: list, **extra) -> OrderResponse:
    step_idx = min(o.current_step, len(steps) - 1)
    return OrderResponse(
        id=str(o.id),
        order_code=o.order_code,
        customer_name=o.customer_name,
        items=o.items,
        items_note=o.items_note,
        items_summary=_items_summary(o.items),
        subtotal=float(o.subtotal),
        discount_type=o.discount_type,
        discount_value=float(o.discount_value) if o.discount_value else None,
        total=float(o.total),
        payment_status=o.payment_status,
        payment_method=o.payment_method,
        current_step=o.current_step,
        current_step_name=steps[step_idx],
        total_steps=len(steps),
        status=o.status,
        estimated_at=to_local(o.estimated_at),
        created_at=to_local(o.created_at),
        updated_at=to_local(o.updated_at),
        **extra,
    )


async def _get_shop(db: AsyncSession, shop_id: str) -> Shop:
    result = await db.execute(select(Shop).where(Shop.id == shop_id))
    shop = result.scalar_one_or_none()
    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")
    return shop


async def _get_or_create_customer(
    db: AsyncSession, shop_id, phone: str, name: str, user_id: str | None = None
) -> Customer:
    """Find existing customer by phone hash, or create a new one."""
    ph = hash_phone(phone)
    result = await db.execute(
        select(Customer).where(Customer.shop_id == shop_id, Customer.phone_hash == ph)
    )
    customer = result.scalar_one_or_none()

    if customer:
        # Update name if changed
        if customer.name != name:
            customer.name = name
            customer.updated_by = user_id
        return customer

    # Create new customer
    customer = Customer(
        shop_id=shop_id,
        phone=encryption_service.encrypt(phone),
        phone_hash=ph,
        name=name,
        created_by=user_id,
    )
    db.add(customer)
    await db.flush()
    return customer


@router.get("/stats")
async def order_stats(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    shop = await _get_shop(db, current_user["shop_id"])
    steps = shop.steps

    result = await db.execute(
        select(Order.current_step, func.count())
        .where(Order.shop_id == shop.id, Order.status == "active")
        .group_by(Order.current_step)
    )
    counts = dict(result.all())

    step_counts = []
    total_active = 0
    for i, step_name in enumerate(steps):
        count = counts.get(i, 0)
        total_active += count
        step_counts.append({"step": step_name, "count": count})

    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    completed_today_result = await db.execute(
        select(func.count()).where(
            Order.shop_id == shop.id,
            Order.status == "completed",
            Order.completed_at >= today_start,
        )
    )
    completed_today = completed_today_result.scalar() or 0

    # Today's revenue
    revenue_result = await db.execute(
        select(func.sum(Order.total)).where(
            Order.shop_id == shop.id,
            Order.payment_status == "paid",
            Order.completed_at >= today_start,
        )
    )
    revenue_today = float(revenue_result.scalar() or 0)

    return {
        "steps": step_counts,
        "total_active": total_active,
        "completed_today": completed_today,
        "revenue_today": revenue_today,
        "currency": shop.currency,
    }


@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def create_order(
    body: OrderCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    require_permission(current_user, "can_create_orders")
    shop = await _get_shop(db, current_user["shop_id"])
    steps = shop.steps

    # Generate unique order code
    for _ in range(10):
        code = generate_order_code()
        exists = await db.execute(select(Order).where(Order.order_code == code))
        if not exists.scalar_one_or_none():
            break
    else:
        raise HTTPException(status_code=500, detail="Failed to generate unique code")

    # Get or create customer
    customer = await _get_or_create_customer(
        db, shop.id, body.customer_phone, body.customer_name, current_user["sub"]
    )

    # Encrypt phone
    encrypted_phone = encryption_service.encrypt(body.customer_phone)

    # Build items with prices from shop config
    items_data = None
    if body.items:
        price_map = {it["name"]: it.get("price", 0) for it in shop.item_types}
        items_data = []
        for item in body.items:
            price = item.price if item.price is not None else price_map.get(item.type, 0)
            items_data.append({
                "type": item.type,
                "qty": item.qty,
                "price": price,
                "discount": 0,
            })

    # Calculate totals
    subtotal, total = calculate_order_total(items_data)

    # OTP
    otp_plain = None
    otp_hash = None
    if settings.OTP_REQUIRED:
        otp_plain, otp_hash = otp_service.generate()

    order = Order(
        shop_id=shop.id,
        customer_id=customer.id,
        order_code=code,
        customer_phone=encrypted_phone,
        customer_name=body.customer_name,
        items=items_data,
        items_note=body.items_note,
        subtotal=subtotal,
        total=total,
        current_step=0,
        otp_hash=otp_hash,
        status="active",
        estimated_at=body.estimated_at,
        created_by=current_user["sub"],
    )
    db.add(order)

    # Update customer stats
    now = datetime.now(timezone.utc)
    customer.total_orders += 1
    customer.last_order_at = now
    if not customer.first_order_at:
        customer.first_order_at = now

    await db.commit()
    await db.refresh(order)

    # Send notification
    otp_line = f"OTP: {otp_plain} (show this at pickup)\n" if otp_plain else ""
    est_line = (
        f"Estimated ready: {format_local(body.estimated_at)}\n"
        if body.estimated_at
        else ""
    )
    msg = (
        f"Your laundry has been received at {shop.name}.\n"
        f"Order ID: {code}\n"
        f"{otp_line}"
        f"{est_line}"
        f'Track status: send "status {code}" to this number.'
    )
    await messenger_client.send_message(body.customer_phone, msg)

    return _localize_order(
        order, steps,
        customer_phone=body.customer_phone,
        otp=otp_plain,
    )


@router.get("", response_model=OrderListResponse)
async def list_orders(
    status_filter: str = Query("active", alias="status"),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    step: int | None = None,
    created_from: datetime | None = None,
    created_to: datetime | None = None,
    sort: str = Query("created_desc"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    shop = await _get_shop(db, current_user["shop_id"])
    steps = shop.steps

    query = select(Order).where(
        Order.shop_id == shop.id, Order.status == status_filter
    )

    if step is not None:
        query = query.where(Order.current_step == step)
    if created_from:
        query = query.where(Order.created_at >= created_from)
    if created_to:
        query = query.where(Order.created_at <= created_to)

    if search:
        search_term = search.strip()
        query = query.where(
            or_(
                Order.order_code.ilike(f"%{search_term}%"),
                Order.customer_name.ilike(f"%{search_term}%"),
            )
        )

    if sort == "created_asc":
        query = query.order_by(Order.created_at.asc())
    elif sort == "estimated_asc":
        query = query.order_by(Order.estimated_at.asc().nullslast())
    elif sort == "estimated_desc":
        query = query.order_by(Order.estimated_at.desc().nullsfirst())
    else:
        query = query.order_by(Order.created_at.desc())

    count_query = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_query)).scalar() or 0

    query = query.offset((page - 1) * per_page).limit(per_page)
    result = await db.execute(query)
    orders = result.scalars().all()

    items = [_localize_order(o, steps) for o in orders]

    return OrderListResponse(items=items, total=total, page=page, per_page=per_page)


@router.get("/{order_code}", response_model=OrderDetailResponse)
async def get_order(
    order_code: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    shop = await _get_shop(db, current_user["shop_id"])
    steps = shop.steps

    result = await db.execute(
        select(Order).where(Order.order_code == order_code, Order.shop_id == shop.id)
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    logs_result = await db.execute(
        select(OrderStatusLog)
        .where(OrderStatusLog.order_id == order.id)
        .order_by(OrderStatusLog.changed_at.asc())
    )
    logs = logs_result.scalars().all()

    status_log = []
    for log in logs:
        from_idx = min(log.from_step, len(steps) - 1)
        to_idx = min(log.to_step, len(steps) - 1)
        status_log.append(
            StatusLogEntry(
                from_step=log.from_step,
                to_step=log.to_step,
                from_step_name=steps[from_idx],
                to_step_name=steps[to_idx],
                changed_by=str(log.changed_by),
                changed_at=to_local(log.changed_at),
            )
        )

    can_view_phone = current_user.get("role") == "owner" or current_user.get("permissions", {}).get("can_view_phone", False)
    phone = encryption_service.decrypt(order.customer_phone) if can_view_phone else "****"

    base = _localize_order(order, steps, customer_phone=phone)

    return OrderDetailResponse(
        **base.model_dump(),
        steps=steps,
        otp_required=settings.OTP_REQUIRED,
        status_log=status_log,
    )


@router.patch("/{order_code}/step", response_model=StepAdvanceResponse)
async def advance_step(
    order_code: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    require_permission(current_user, "can_advance_status")
    shop = await _get_shop(db, current_user["shop_id"])
    steps = shop.steps

    result = await db.execute(
        select(Order).where(Order.order_code == order_code, Order.shop_id == shop.id)
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status != "active":
        raise HTTPException(status_code=400, detail="Order is not active")
    if order.current_step >= len(steps) - 1:
        raise HTTPException(
            status_code=400,
            detail="Order is already at the final step. Use pickup endpoint to complete.",
        )

    from_step = order.current_step
    order.current_step += 1
    order.updated_at = datetime.now(timezone.utc)
    order.updated_by = current_user["sub"]

    log = OrderStatusLog(
        order_id=order.id,
        from_step=from_step,
        to_step=order.current_step,
        changed_by=current_user["sub"],
    )
    db.add(log)
    await db.commit()
    await db.refresh(order)

    step_name = steps[order.current_step]
    if order.current_step == len(steps) - 1:
        otp_line = ""
        if settings.OTP_REQUIRED:
            otp_line = "\nPlease bring your OTP for pickup verification."
        msg = f"Your laundry {order.order_code} is ready for pickup at {shop.name}!{otp_line}"
    else:
        msg = f"Order {order.order_code} update: {step_name} (Step {order.current_step + 1} of {len(steps)})"
    await messenger_client.send_to_order(order.order_code, msg)

    return StepAdvanceResponse(
        order_code=order.order_code,
        current_step=order.current_step,
        current_step_name=step_name,
        total_steps=len(steps),
        message=f"Status updated to: {step_name} (Step {order.current_step + 1} of {len(steps)})",
    )


class PaymentRequest(BaseModel):
    amount: float
    method: str  # cash, upi, card, other


@router.post("/{order_code}/payment")
async def record_payment(
    order_code: str,
    body: PaymentRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    require_permission(current_user, "can_handle_pickup")

    result = await db.execute(
        select(Order).where(
            Order.order_code == order_code, Order.shop_id == current_user["shop_id"]
        )
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    from decimal import Decimal
    order.payment_amount = Decimal(str(body.amount))
    order.payment_method = body.method
    order.payment_status = "paid" if body.amount >= float(order.total) else "partial"
    order.updated_by = current_user["sub"]
    await db.commit()

    return {"message": "Payment recorded", "payment_status": order.payment_status}


class DiscountRequest(BaseModel):
    discount_type: str  # percentage, flat
    discount_value: float


@router.post("/{order_code}/discount")
async def apply_discount(
    order_code: str,
    body: DiscountRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    require_permission(current_user, "can_apply_discounts")

    result = await db.execute(
        select(Order).where(
            Order.order_code == order_code, Order.shop_id == current_user["shop_id"]
        )
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    from decimal import Decimal
    order.discount_type = body.discount_type
    order.discount_value = Decimal(str(body.discount_value))

    _, new_total = calculate_order_total(order.items, body.discount_type, body.discount_value)
    order.total = new_total
    order.updated_by = current_user["sub"]
    await db.commit()

    return {"message": "Discount applied", "total": float(order.total)}


@router.post("/{order_code}/pickup", response_model=PickupResponse)
async def pickup_order(
    order_code: str,
    body: PickupRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    require_permission(current_user, "can_handle_pickup")
    shop = await _get_shop(db, current_user["shop_id"])

    result = await db.execute(
        select(Order).where(Order.order_code == order_code, Order.shop_id == shop.id)
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status != "active":
        raise HTTPException(status_code=400, detail="Order is not active")

    if settings.OTP_REQUIRED:
        if not body.otp:
            raise HTTPException(status_code=400, detail="OTP is required")
        if not order.otp_hash:
            raise HTTPException(status_code=400, detail="No OTP set for this order")
        if not otp_service.verify(body.otp, order.otp_hash):
            raise HTTPException(status_code=400, detail="Invalid OTP")

    now = datetime.now(timezone.utc)
    order.status = "completed"
    order.completed_at = now
    order.updated_at = now
    order.updated_by = current_user["sub"]
    await db.commit()
    await db.refresh(order)

    msg = f"Order {order.order_code} picked up. Thank you for choosing {shop.name}!"
    await messenger_client.send_to_order(order.order_code, msg)

    return PickupResponse(
        order_code=order.order_code,
        status="completed",
        completed_at=to_local(order.completed_at),
        message="Order marked as completed",
    )
