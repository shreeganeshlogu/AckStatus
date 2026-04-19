from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models.user import User
from app.schemas.auth import LoginRequest, LoginResponse, UserInfo
from app.services.auth import create_access_token, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=LoginResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(User).where(User.username == body.username, User.is_active.is_(True))
    )
    user = result.scalar_one_or_none()

    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials"
        )

    # Check if shop is active
    from app.models.shop import Shop
    shop_result = await db.execute(select(Shop).where(Shop.id == user.shop_id))
    shop = shop_result.scalar_one_or_none()
    if shop and not shop.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Shop is disabled"
        )

    token = create_access_token(
        user_id=str(user.id),
        shop_id=str(user.shop_id),
        role=user.role,
        permissions=user.permissions,
    )
    return LoginResponse(
        access_token=token,
        user=UserInfo(id=str(user.id), username=user.username, role=user.role),
    )
