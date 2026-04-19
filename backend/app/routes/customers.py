from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.middleware.auth import get_current_user
from app.models.customer import Customer
from app.models.order import Order
from app.schemas.customer import CustomerLookupResponse, CustomerNotesUpdate, CustomerResponse
from app.services.customer import hash_phone
from app.services.encryption import encryption_service
from app.services.feature_flags import require_feature, require_permission
from app.services.timezone import to_local

router = APIRouter(prefix="/customers", tags=["customers"])


@router.get("")
async def list_customers(
    search: str | None = None,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    await require_feature(db, current_user["shop_id"], "customer_history")
    require_permission(current_user, "can_view_customer_history")

    query = select(Customer).where(Customer.shop_id == current_user["shop_id"])
    if search:
        query = query.where(Customer.name.ilike(f"%{search}%"))

    count_q = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_q)).scalar() or 0

    query = query.order_by(Customer.last_order_at.desc().nullslast())
    query = query.offset((page - 1) * per_page).limit(per_page)
    result = await db.execute(query)
    customers = result.scalars().all()

    can_view_phone = current_user.get("role") == "owner" or current_user.get("permissions", {}).get("can_view_phone", False)

    items = []
    for c in customers:
        items.append(CustomerResponse(
            id=str(c.id),
            name=c.name,
            phone=encryption_service.decrypt(c.phone) if can_view_phone else None,
            notes=c.notes,
            telegram_chat_id=c.telegram_chat_id,
            total_orders=c.total_orders,
            first_order_at=to_local(c.first_order_at),
            last_order_at=to_local(c.last_order_at),
        ))

    return {"items": items, "total": total, "page": page, "per_page": per_page}


@router.get("/lookup")
async def lookup_customer(
    phone: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """Look up a customer by phone number. Used for auto-fill on order creation."""
    ph = hash_phone(phone)
    result = await db.execute(
        select(Customer).where(
            Customer.shop_id == current_user["shop_id"],
            Customer.phone_hash == ph,
        )
    )
    customer = result.scalar_one_or_none()

    if not customer:
        return CustomerLookupResponse(exists=False)

    return CustomerLookupResponse(
        exists=True,
        customer=CustomerResponse(
            id=str(customer.id),
            name=customer.name,
            phone=phone,
            notes=customer.notes,
            telegram_chat_id=customer.telegram_chat_id,
            total_orders=customer.total_orders,
            first_order_at=to_local(customer.first_order_at),
            last_order_at=to_local(customer.last_order_at),
        ),
    )


@router.get("/{customer_id}")
async def get_customer(
    customer_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    await require_feature(db, current_user["shop_id"], "customer_history")
    require_permission(current_user, "can_view_customer_history")

    result = await db.execute(
        select(Customer).where(
            Customer.id == customer_id,
            Customer.shop_id == current_user["shop_id"],
        )
    )
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    # Fetch order history
    orders_result = await db.execute(
        select(Order)
        .where(Order.customer_id == customer.id)
        .order_by(Order.created_at.desc())
        .limit(50)
    )
    orders = orders_result.scalars().all()

    can_view_phone = current_user.get("role") == "owner" or current_user.get("permissions", {}).get("can_view_phone", False)

    order_list = []
    for o in orders:
        order_list.append({
            "order_code": o.order_code,
            "status": o.status,
            "total": float(o.total),
            "payment_status": o.payment_status,
            "items_summary": ", ".join(f"{i['qty']}x {i['type']}" for i in (o.items or [])),
            "created_at": to_local(o.created_at),
            "completed_at": to_local(o.completed_at),
        })

    return {
        "customer": CustomerResponse(
            id=str(customer.id),
            name=customer.name,
            phone=encryption_service.decrypt(customer.phone) if can_view_phone else None,
            notes=customer.notes,
            telegram_chat_id=customer.telegram_chat_id,
            total_orders=customer.total_orders,
            first_order_at=to_local(customer.first_order_at),
            last_order_at=to_local(customer.last_order_at),
        ),
        "orders": order_list,
    }


@router.patch("/{customer_id}/notes")
async def update_notes(
    customer_id: str,
    body: CustomerNotesUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(Customer).where(
            Customer.id == customer_id,
            Customer.shop_id == current_user["shop_id"],
        )
    )
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    customer.notes = body.notes
    customer.updated_by = current_user["sub"]
    await db.commit()

    return {"message": "Notes updated"}
