from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.middleware.auth import require_owner
from app.models.user import User, DEFAULT_AGENT_PERMISSIONS
from app.models.tenant_settings import TenantSettings
from app.services.auth import hash_password
from app.services.feature_flags import require_feature

router = APIRouter(prefix="/agents", tags=["agents"])


class AgentCreate(BaseModel):
    username: str
    password: str
    permissions: dict | None = None


class AgentUpdate(BaseModel):
    permissions: dict | None = None
    is_active: bool | None = None
    password: str | None = None


@router.get("")
async def list_agents(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    await require_feature(db, current_user["shop_id"], "agent_management")

    result = await db.execute(
        select(User).where(
            User.shop_id == current_user["shop_id"],
            User.role == "agent",
        ).order_by(User.created_at.asc())
    )
    agents = result.scalars().all()

    return {
        "agents": [
            {
                "id": str(a.id),
                "username": a.username,
                "role": a.role,
                "permissions": a.permissions,
                "is_active": a.is_active,
                "created_at": a.created_at,
            }
            for a in agents
        ]
    }


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_agent(
    body: AgentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    await require_feature(db, current_user["shop_id"], "agent_management")

    # Check max agents limit
    ts_result = await db.execute(
        select(TenantSettings).where(TenantSettings.shop_id == current_user["shop_id"])
    )
    ts = ts_result.scalar_one_or_none()
    if ts and ts.max_agents > 0:
        count_result = await db.execute(
            select(func.count()).where(
                User.shop_id == current_user["shop_id"],
                User.role == "agent",
                User.is_active.is_(True),
            )
        )
        current_count = count_result.scalar() or 0
        if current_count >= ts.max_agents:
            raise HTTPException(
                status_code=400,
                detail=f"Maximum {ts.max_agents} agents allowed on your plan",
            )

    # Check username uniqueness
    existing = await db.execute(select(User).where(User.username == body.username))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Username already taken")

    agent = User(
        shop_id=current_user["shop_id"],
        username=body.username,
        password_hash=hash_password(body.password),
        role="agent",
        permissions=body.permissions or DEFAULT_AGENT_PERMISSIONS,
        created_by=current_user["sub"],
    )
    db.add(agent)
    await db.commit()
    await db.refresh(agent)

    return {
        "id": str(agent.id),
        "username": agent.username,
        "permissions": agent.permissions,
        "message": "Agent created",
    }


@router.patch("/{agent_id}")
async def update_agent(
    agent_id: str,
    body: AgentUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_owner),
):
    result = await db.execute(
        select(User).where(
            User.id == agent_id,
            User.shop_id == current_user["shop_id"],
            User.role == "agent",
        )
    )
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")

    if body.permissions is not None:
        agent.permissions = body.permissions
    if body.is_active is not None:
        agent.is_active = body.is_active
    if body.password is not None:
        agent.password_hash = hash_password(body.password)

    agent.updated_by = current_user["sub"]
    await db.commit()

    return {"message": "Agent updated"}
