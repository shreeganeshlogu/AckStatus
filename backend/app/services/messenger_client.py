import logging

import httpx

from app.config import settings

logger = logging.getLogger(__name__)


class MessengerClient:
    """HTTP client for the Messenger Service."""

    def __init__(self):
        self.base_url = settings.MESSENGER_URL
        self.api_key = settings.MESSENGER_API_KEY
        self.default_channel = settings.DEFAULT_CHANNEL

    async def send_message(
        self, recipient: str, message: str, channel: str | None = None
    ) -> bool:
        if not self.api_key:
            logger.info("[CONSOLE] To: %s | Message: %s", recipient, message)
            return True

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{self.base_url}/send",
                    json={
                        "channel": channel or self.default_channel,
                        "recipient": recipient,
                        "message": message,
                    },
                    headers={"X-API-Key": self.api_key},
                    timeout=10.0,
                )
                if response.status_code == 200:
                    return response.json().get("success", False)
                logger.warning(
                    "Messenger returned %d: %s", response.status_code, response.text
                )
                return False
        except httpx.RequestError as e:
            logger.error("Messenger service unreachable: %s", e)
            return False

    async def send_to_order(self, order_code: str, message: str) -> bool:
        """Send a notification for an order. Looks up chat_id and routes to the right channel."""
        if not self.api_key:
            logger.info("[CONSOLE] Order %s | Message: %s", order_code, message)
            return True

        try:
            async with httpx.AsyncClient() as client:
                # Look up chat IDs for this order
                lookup = await client.get(
                    f"{self.base_url}/lookup/{order_code}",
                    headers={"X-API-Key": self.api_key},
                    timeout=10.0,
                )

                if lookup.status_code == 200:
                    data = lookup.json()
                    sent = False
                    # Try each available channel
                    for channel_name, chat_id in data.get("channels", {}).items():
                        if chat_id:
                            result = await self.send_message(
                                chat_id, message, channel=channel_name
                            )
                            if result:
                                sent = True
                    if sent:
                        return True

                # Fallback to console log if no channels available
                logger.info(
                    "[NO CHANNEL] Order %s - message not delivered: %s",
                    order_code,
                    message,
                )
                return False
        except httpx.RequestError as e:
            logger.error("Messenger service unreachable: %s", e)
            return False


messenger_client = MessengerClient()
