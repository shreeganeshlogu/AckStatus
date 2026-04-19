from fastapi import APIRouter, Depends, HTTPException, Header, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_db
from app.models.order import Order
from app.models.shop import Shop
from app.models.tenant_settings import TenantSettings, DEFAULT_FEATURES
from app.models.user import User
from app.schemas.superadmin import ShopCreate, ShopListItem, SuperadminLogin, TenantSettingsUpdate
from app.services.auth import create_access_token, hash_password, verify_password

from jose import jwt, JWTError

router = APIRouter(prefix="/superadmin", tags=["superadmin"])

SUPERADMIN_SECRET = settings.JWT_SECRET + "_superadmin"


async def get_superadmin(authorization: str = Header(...)):
    """Verify superadmin JWT."""
    try:
        token = authorization.replace("Bearer ", "")
        payload = jwt.decode(token, SUPERADMIN_SECRET, algorithms=["HS256"])
        if payload.get("role") != "superadmin":
            raise HTTPException(status_code=403, detail="Not a superadmin")
        return payload
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid superadmin token")


@router.post("/login")
async def superadmin_login(body: SuperadminLogin):
    # Superadmin credentials from env
    if (
        body.username != settings.SUPERADMIN_USERNAME
        or body.password != settings.SUPERADMIN_PASSWORD
    ):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    from datetime import datetime, timedelta, timezone

    token = jwt.encode(
        {
            "sub": "superadmin",
            "role": "superadmin",
            "exp": datetime.now(timezone.utc) + timedelta(hours=24),
        },
        SUPERADMIN_SECRET,
        algorithm="HS256",
    )
    return {"access_token": token, "token_type": "bearer"}


@router.get("/shops")
async def list_shops(
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_superadmin),
):
    result = await db.execute(select(Shop).order_by(Shop.created_at.desc()))
    shops = result.scalars().all()

    items = []
    for shop in shops:
        agent_count = (await db.execute(
            select(func.count()).where(User.shop_id == shop.id, User.role == "agent")
        )).scalar() or 0

        order_count = (await db.execute(
            select(func.count()).where(Order.shop_id == shop.id)
        )).scalar() or 0

        ts_result = await db.execute(
            select(TenantSettings).where(TenantSettings.shop_id == shop.id)
        )
        ts = ts_result.scalar_one_or_none()
        plan = ts.plan if ts else "standard"

        items.append(ShopListItem(
            id=str(shop.id),
            name=shop.name,
            phone=shop.phone,
            is_active=shop.is_active,
            plan=plan,
            agent_count=agent_count,
            order_count=order_count,
        ))

    return {"shops": items}


@router.post("/shops", status_code=201)
async def create_shop(
    body: ShopCreate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_superadmin),
):
    shop = Shop(name=body.name, phone=body.phone, address=body.address)
    db.add(shop)
    await db.flush()

    # Create tenant settings
    ts = TenantSettings(
        shop_id=shop.id,
        plan=body.plan,
        features_enabled=DEFAULT_FEATURES,
    )
    db.add(ts)

    # Create owner
    owner = User(
        shop_id=shop.id,
        username=body.owner_username,
        password_hash=hash_password(body.owner_password),
        role="owner",
    )
    db.add(owner)
    await db.commit()

    return {"id": str(shop.id), "name": shop.name, "message": "Shop created"}


@router.get("/shops/{shop_id}")
async def get_shop_detail(
    shop_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_superadmin),
):
    result = await db.execute(select(Shop).where(Shop.id == shop_id))
    shop = result.scalar_one_or_none()
    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")

    ts_result = await db.execute(
        select(TenantSettings).where(TenantSettings.shop_id == shop.id)
    )
    ts = ts_result.scalar_one_or_none()

    agent_count = (await db.execute(
        select(func.count()).where(User.shop_id == shop.id, User.role == "agent")
    )).scalar() or 0

    order_count = (await db.execute(
        select(func.count()).where(Order.shop_id == shop.id)
    )).scalar() or 0

    return {
        "shop": {
            "id": str(shop.id),
            "name": shop.name,
            "phone": shop.phone,
            "address": shop.address,
            "is_active": shop.is_active,
            "steps": shop.steps,
            "item_types": shop.item_types,
            "currency": shop.currency,
        },
        "tenant_settings": {
            "plan": ts.plan if ts else "standard",
            "features_enabled": ts.features_enabled if ts else DEFAULT_FEATURES,
            "max_agents": ts.max_agents if ts else 5,
            "max_orders_per_day": ts.max_orders_per_day if ts else 0,
        },
        "stats": {
            "agent_count": agent_count,
            "order_count": order_count,
        },
    }


@router.patch("/shops/{shop_id}/settings")
async def update_tenant_settings(
    shop_id: str,
    body: TenantSettingsUpdate,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_superadmin),
):
    result = await db.execute(
        select(TenantSettings).where(TenantSettings.shop_id == shop_id)
    )
    ts = result.scalar_one_or_none()
    if not ts:
        raise HTTPException(status_code=404, detail="Tenant settings not found")

    if body.features_enabled is not None:
        ts.features_enabled = body.features_enabled
    if body.plan is not None:
        ts.plan = body.plan
    if body.max_agents is not None:
        ts.max_agents = body.max_agents
    if body.max_orders_per_day is not None:
        ts.max_orders_per_day = body.max_orders_per_day

    await db.commit()
    return {"message": "Tenant settings updated"}


@router.patch("/shops/{shop_id}/toggle")
async def toggle_shop(
    shop_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_superadmin),
):
    result = await db.execute(select(Shop).where(Shop.id == shop_id))
    shop = result.scalar_one_or_none()
    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")

    shop.is_active = not shop.is_active
    await db.commit()

    return {"is_active": shop.is_active, "message": f"Shop {'enabled' if shop.is_active else 'disabled'}"}
