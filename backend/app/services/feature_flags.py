import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.tenant_settings import TenantSettings


async def is_feature_enabled(db: AsyncSession, shop_id: uuid.UUID, feature: str) -> bool:
    """Check if a feature is enabled for a shop at the superadmin level."""
    result = await db.execute(
        select(TenantSettings).where(TenantSettings.shop_id == shop_id)
    )
    ts = result.scalar_one_or_none()
    if not ts:
        return True  # No tenant settings = all features on (default)
    return ts.features_enabled.get(feature, True)


async def require_feature(db: AsyncSession, shop_id: uuid.UUID, feature: str):
    """Raise 403 if feature is not enabled for this shop."""
    if not await is_feature_enabled(db, shop_id, feature):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Feature '{feature}' is not available on your plan",
        )


def check_permission(user: dict, permission: str) -> bool:
    """Check if the current user has a specific permission."""
    if user.get("role") in ("owner", "superadmin"):
        return True
    perms = user.get("permissions", {})
    return perms.get(permission, False)


def require_permission(user: dict, permission: str):
    """Raise 403 if agent doesn't have the required permission."""
    if not check_permission(user, permission):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission for this action",
        )
