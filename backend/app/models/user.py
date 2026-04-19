import uuid

from sqlalchemy import Boolean, ForeignKey, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, AuditMixin, UUIDMixin

DEFAULT_AGENT_PERMISSIONS = {
    "can_create_orders": True,
    "can_advance_status": True,
    "can_handle_pickup": True,
    "can_apply_discounts": False,
    "can_view_customer_history": True,
    "can_view_phone": True,
}


class User(Base, UUIDMixin, AuditMixin):
    __tablename__ = "users"

    shop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("shops.id"), nullable=False
    )
    username: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False, default="agent")
    permissions: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=DEFAULT_AGENT_PERMISSIONS
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    shop = relationship("Shop", back_populates="users")
