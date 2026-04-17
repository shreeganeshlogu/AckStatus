export const config = {
  port: parseInt(process.env.MESSENGER_PORT || "4000", 10),
  apiKey: process.env.MESSENGER_API_KEY || "",
  backendUrl: process.env.BACKEND_URL || "http://backend:8000",
  channelsEnabled: (process.env.CHANNELS_ENABLED || "console")
    .split(",")
    .map((c) => c.trim().toLowerCase()),
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || "",
};
