from datetime import datetime, timedelta, timezone

from jose import jwt
from passlib.hash import bcrypt

from app.config import settings


def hash_password(password: str) -> str:
    return bcrypt.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.verify(plain, hashed)


def create_access_token(
    user_id: str,
    shop_id: str,
    role: str,
    permissions: dict | None = None,
) -> str:
    payload = {
        "sub": user_id,
        "shop_id": shop_id,
        "role": role,
        "permissions": permissions or {},
        "exp": datetime.now(timezone.utc) + timedelta(hours=settings.JWT_EXPIRY_HOURS),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm="HS256")
