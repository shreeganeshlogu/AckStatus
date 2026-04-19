import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Integer, LargeBinary, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, AuditMixin, UUIDMixin


class Order(Base, UUIDMixin, AuditMixin):
    __tablename__ = "orders"

    shop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("shops.id"), nullable=False
    )
    customer_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("customers.id"), nullable=True
    )
    order_code: Mapped[str] = mapped_column(
        String(10), unique=True, nullable=False, index=True
    )
    customer_phone: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    customer_name: Mapped[str] = mapped_column(String(255), nullable=False)
    items: Mapped[list | None] = mapped_column(JSONB)
    items_note: Mapped[str | None] = mapped_column(Text)

    # Pricing
    subtotal: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=0)
    discount_type: Mapped[str | None] = mapped_column(String(20))
    discount_value: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    total: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=0)

    # Payment
    payment_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="unpaid"
    )
    payment_method: Mapped[str | None] = mapped_column(String(20))
    payment_amount: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))

    # Workflow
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
    customer = relationship("Customer", back_populates="orders")
    status_logs = relationship("OrderStatusLog", back_populates="order")
