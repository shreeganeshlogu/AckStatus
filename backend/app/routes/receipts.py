from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_db
from app.middleware.auth import get_current_user
from app.models.order import Order
from app.models.shop import Shop
from app.services.encryption import encryption_service
from app.services.receipt import generate_receipt_pdf

router = APIRouter(prefix="/orders", tags=["receipts"])


@router.get("/{order_code}/receipt")
async def download_receipt(
    order_code: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(Order).where(
            Order.order_code == order_code,
            Order.shop_id == current_user["shop_id"],
        )
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    shop_result = await db.execute(select(Shop).where(Shop.id == order.shop_id))
    shop = shop_result.scalar_one()

    customer_phone = encryption_service.decrypt(order.customer_phone)

    telegram_link = None
    if settings.TELEGRAM_BOT_USERNAME:
        telegram_link = f"https://t.me/{settings.TELEGRAM_BOT_USERNAME}?start={order.order_code}"

    pdf_bytes = generate_receipt_pdf(
        order=order,
        shop=shop,
        customer_name=order.customer_name,
        customer_phone=customer_phone,
        telegram_link=telegram_link,
    )

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=receipt-{order.order_code}.pdf"
        },
    )
