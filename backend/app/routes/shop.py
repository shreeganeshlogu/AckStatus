from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_db
from app.middleware.auth import get_current_user, require_owner
from app.models.shop import Shop
from app.models.tenant_settings import TenantSettings
from app.schemas.shop import (
    ItemTypesUpdateRequest,
    ItemTypesUpdateResponse,
    ShopResponse,
    StepsUpdateRequest,
    StepsUpdateResponse,
)

router = APIRouter(prefix="/shop", tags=["shop"])


@router.get("", response_model=ShopResponse)
async def get_shop(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(Shop).where(Shop.id == current_user["shop_id"])
    )
    shop = result.scalar_one_or_none()
    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")

    # Get feature flags
    ts_result = await db.execute(
        select(TenantSettings).where(TenantSettings.shop_id == shop.id)
    )
    ts = ts_result.scalar_one_or_none()

    return ShopResponse(
        id=str(shop.id),
        name=shop.name,
        phone=shop.phone,
        address=shop.address,
        steps=shop.steps,
        item_types=shop.item_types,
        currency=shop.currency,
        otp_required=settings.OTP_REQUIRED,
        auto_archive_days=settings.AUTO_ARCHIVE_DAYS,
        telegram_bot_username=settings.TELEGRAM_BOT_USERNAME or None,
        features_enabled=ts.features_enabled if ts else None,
    )


@router.patch("/steps", response_model=StepsUpdateResponse)
async def update_steps(
    body: StepsUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    result = await db.execute(
        select(Shop).where(Shop.id == current_user["shop_id"])
    )
    shop = result.scalar_one_or_none()
    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")

    shop.steps = body.steps
    shop.updated_by = current_user["sub"]
    await db.commit()

    return StepsUpdateResponse(
        steps=body.steps,
        message="Steps updated. Active orders are not affected.",
    )


@router.patch("/item-types", response_model=ItemTypesUpdateResponse)
async def update_item_types(
    body: ItemTypesUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    result = await db.execute(
        select(Shop).where(Shop.id == current_user["shop_id"])
    )
    shop = result.scalar_one_or_none()
    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")

    shop.item_types = [it.model_dump() for it in body.item_types]
    shop.updated_by = current_user["sub"]
    await db.commit()

    return ItemTypesUpdateResponse(
        item_types=body.item_types,
        message="Item types updated.",
    )
