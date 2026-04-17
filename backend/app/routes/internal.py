from fastapi import APIRouter, Header, HTTPException, Depends, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_db
from app.models.order import Order
from app.models.shop import Shop
from app.schemas.order import InternalStatusResponse
from app.services.encryption import encryption_service
from app.services.timezone import to_local, format_local

router = APIRouter(prefix="/internal", tags=["internal"])


async def verify_internal_api_key(x_api_key: str = Header(...)):
    if x_api_key != settings.MESSENGER_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid API key"
        )


@router.get(
    "/status/{order_code}",
    response_model=InternalStatusResponse,
    dependencies=[Depends(verify_internal_api_key)],
)
async def get_order_status(order_code: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Order).where(Order.order_code == order_code.upper())
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    shop_result = await db.execute(select(Shop).where(Shop.id == order.shop_id))
    shop = shop_result.scalar_one()
    steps = shop.steps

    step_idx = min(order.current_step, len(steps) - 1)

    return InternalStatusResponse(
        order_code=order.order_code,
        status=order.status,
        current_step=order.current_step if order.status == "active" else None,
        current_step_name=steps[step_idx],
        total_steps=len(steps) if order.status == "active" else None,
        shop_name=shop.name,
        estimated_at=to_local(order.estimated_at) if order.status == "active" else None,
        completed_at=to_local(order.completed_at),
    )


class RegisterChatRequest(BaseModel):
    order_code: str
    chat_id: str
    channel: str  # "telegram", "whatsapp", etc.


class RegisterChatResponse(BaseModel):
    success: bool
    order_code: str
    shop_name: str
    current_step_name: str
    total_steps: int
    estimated_at: str | None = None
    otp_line: str | None = None


@router.post(
    "/register-chat",
    response_model=RegisterChatResponse,
    dependencies=[Depends(verify_internal_api_key)],
)
async def register_chat(body: RegisterChatRequest, db: AsyncSession = Depends(get_db)):
    """Called by messenger when a customer initiates contact (e.g. Telegram deep link)."""
    result = await db.execute(
        select(Order).where(Order.order_code == body.order_code.upper())
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if body.channel == "telegram":
        order.telegram_chat_id = body.chat_id
        await db.commit()

    shop_result = await db.execute(select(Shop).where(Shop.id == order.shop_id))
    shop = shop_result.scalar_one()
    steps = shop.steps
    step_idx = min(order.current_step, len(steps) - 1)

    otp_line = None
    if settings.OTP_REQUIRED and order.otp_hash:
        otp_line = "You'll need your OTP at pickup."

    est = None
    if order.estimated_at:
        est = format_local(order.estimated_at)

    return RegisterChatResponse(
        success=True,
        order_code=order.order_code,
        shop_name=shop.name,
        current_step_name=steps[step_idx],
        total_steps=len(steps),
        estimated_at=est,
        otp_line=otp_line,
    )


class ChatIdLookupResponse(BaseModel):
    telegram_chat_id: str | None = None


@router.get(
    "/chat-id/{order_code}",
    response_model=ChatIdLookupResponse,
    dependencies=[Depends(verify_internal_api_key)],
)
async def get_chat_id(order_code: str, db: AsyncSession = Depends(get_db)):
    """Look up stored chat IDs for an order (used by messenger for outbound notifications)."""
    result = await db.execute(
        select(Order).where(Order.order_code == order_code.upper())
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    return ChatIdLookupResponse(telegram_chat_id=order.telegram_chat_id)


class OrderSummary(BaseModel):
    order_code: str
    status: str
    current_step: int
    current_step_name: str
    total_steps: int
    shop_name: str
    items_note: str | None = None
    estimated_at: str | None = None
    completed_at: str | None = None


class OrdersByChatResponse(BaseModel):
    orders: list[OrderSummary]


@router.get(
    "/orders-by-chat/{channel}/{chat_id}",
    response_model=OrdersByChatResponse,
    dependencies=[Depends(verify_internal_api_key)],
)
async def get_orders_by_chat(
    channel: str, chat_id: str, db: AsyncSession = Depends(get_db)
):
    """Get all active orders linked to a chat_id."""
    if channel == "telegram":
        result = await db.execute(
            select(Order).where(
                Order.telegram_chat_id == chat_id,
                Order.status == "active",
            ).order_by(Order.created_at.desc())
        )
    else:
        return OrdersByChatResponse(orders=[])

    orders = result.scalars().all()
    summaries = []
    for order in orders:
        shop_result = await db.execute(select(Shop).where(Shop.id == order.shop_id))
        shop = shop_result.scalar_one()
        steps = shop.steps
        step_idx = min(order.current_step, len(steps) - 1)
        est = None
        if order.estimated_at:
            est = format_local(order.estimated_at)
        summaries.append(
            OrderSummary(
                order_code=order.order_code,
                status=order.status,
                current_step=order.current_step,
                current_step_name=steps[step_idx],
                total_steps=len(steps),
                shop_name=shop.name,
                items_note=order.items_note,
                estimated_at=est,
            )
        )

    return OrdersByChatResponse(orders=summaries)
