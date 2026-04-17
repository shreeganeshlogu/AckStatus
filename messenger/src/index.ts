import express from "express";
import { config } from "./config.js";
import { apiRouter } from "./api.js";
import { registerChannel, getAllChannels } from "./channels/index.js";
import { ConsoleAdapter } from "./channels/console.js";
import { TelegramAdapter } from "./channels/telegram.js";
import { handleInbound } from "./inbound-handler.js";

async function main() {
  const app = express();
  app.use(apiRouter);

  // Register enabled channels
  for (const channelName of config.channelsEnabled) {
    switch (channelName) {
      case "console": {
        const adapter = new ConsoleAdapter();
        registerChannel(adapter);
        break;
      }
      case "telegram": {
        if (!config.telegramBotToken) {
          console.warn("Telegram enabled but TELEGRAM_BOT_TOKEN not set, skipping");
          break;
        }
        const tgAdapter = new TelegramAdapter(config.telegramBotToken);
        registerChannel(tgAdapter);
        break;
      }
      // Future channels:
      // case "whatsapp": { ... }
      // case "slack": { ... }
      // case "discord": { ... }
      default:
        console.warn(`Unknown channel: ${channelName}, skipping`);
    }
  }

  // Connect all channels and register inbound handler
  for (const adapter of getAllChannels()) {
    adapter.onMessage(async (msg) => {
      const reply = await handleInbound(msg);
      await adapter.sendMessage(msg.sender, reply);
    });
    await adapter.connect();
  }

  const channels = getAllChannels().map((c) => c.name);
  if (channels.length === 0) {
    console.error("No channels connected. Exiting.");
    process.exit(1);
  }

  app.listen(config.port, () => {
    console.log(`Messenger service running on :${config.port}`);
    console.log(`Channels: ${channels.join(", ")}`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log("Shutting down...");
    for (const adapter of getAllChannels()) {
      await adapter.disconnect();
    }
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err) => {
  console.error("Failed to start messenger:", err);
  process.exit(1);
});
