import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, LargeBinary, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin


class Order(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "orders"

    shop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("shops.id"), nullable=False
    )
    order_code: Mapped[str] = mapped_column(
        String(10), unique=True, nullable=False, index=True
    )
    customer_phone: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    customer_name: Mapped[str] = mapped_column(String(255), nullable=False)
    items: Mapped[list | None] = mapped_column(JSONB)  # [{"type": "Shirt", "qty": 3}, ...]
    items_note: Mapped[str | None] = mapped_column(Text)  # Special instructions
    current_step: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    otp_hash: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="active", index=True
    )
    estimated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    telegram_chat_id: Mapped[str | None] = mapped_column(String(50))

    shop = relationship("Shop", back_populates="orders")
    status_logs = relationship("OrderStatusLog", back_populates="order")
