import json

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Shop
    SHOP_NAME: str = "My Shop"
    SHOP_PHONE: str = ""
    SHOP_ADDRESS: str = ""
    SHOP_STEPS: str = '["Received","In Progress","Ready for Pickup"]'

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://ackstatus:ackstatus@db:5432/ackstatus"

    # Security
    ENCRYPTION_KEY: str = ""
    JWT_SECRET: str = "dev-secret-change-me"
    JWT_EXPIRY_HOURS: int = 24
    OTP_REQUIRED: bool = False

    # Messenger
    MESSENGER_URL: str = "http://messenger:4000"
    MESSENGER_API_KEY: str = ""
    DEFAULT_CHANNEL: str = "telegram"

    # Telegram
    TELEGRAM_BOT_USERNAME: str = ""

    # Timezone
    TIMEZONE: str = "Asia/Kolkata"

    # Archive
    AUTO_ARCHIVE_DAYS: int = 7

    # Shop Admin
    DEFAULT_ADMIN_USERNAME: str = "admin"
    DEFAULT_ADMIN_PASSWORD: str = "changeme123"

    # Superadmin
    SUPERADMIN_USERNAME: str = "superadmin"
    SUPERADMIN_PASSWORD: str = "superadmin123"

    # App
    DEBUG: bool = False

    @property
    def shop_steps_list(self) -> list[str]:
        return json.loads(self.SHOP_STEPS)

    model_config = {"env_file": ".env", "extra": "ignore"}


settings = Settings()
