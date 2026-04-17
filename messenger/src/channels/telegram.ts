import { Bot } from "grammy";
import { config } from "../config.js";
import type { ChannelAdapter, InboundMessage } from "../types.js";

export class TelegramAdapter implements ChannelAdapter {
  name = "telegram";
  private bot: Bot;
  private connected = false;
  private messageHandler: ((msg: InboundMessage) => Promise<void>) | null =
    null;

  constructor(token: string) {
    this.bot = new Bot(token);
  }

  async connect(): Promise<void> {
    // Handle /start command — this is where deep links arrive
    // When customer clicks t.me/bot?start=ACK-7X3M, we receive "/start ACK-7X3M"
    this.bot.command("start", async (ctx) => {
      const orderCode = ctx.match; // The part after "/start "

      if (!orderCode) {
        await ctx.reply(
          'Welcome! Send me "status <ORDER_CODE>" to check your order status.\n\nExample: status ACK-7X3M'
        );
        return;
      }

      // Register this chat_id with the order in the backend
      try {
        const response = await fetch(
          `${config.backendUrl}/api/internal/register-chat`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-API-Key": config.apiKey,
            },
            body: JSON.stringify({
              order_code: orderCode.toUpperCase(),
              chat_id: String(ctx.chat.id),
              channel: "telegram",
            }),
          }
        );

        if (response.ok) {
          const data = await response.json();
          let msg = `Welcome! Your order has been registered.\n\n`;
          msg += `Order: ${data.order_code}\n`;
          msg += `Shop: ${data.shop_name}\n`;
          msg += `Status: ${data.current_step_name} (Step 1 of ${data.total_steps})\n`;
          if (data.estimated_at) {
            msg += `Estimated: ${data.estimated_at}\n`;
          }
          if (data.otp_line) {
            msg += `\n${data.otp_line}\n`;
          }
          msg += `\nI'll send you updates as your order progresses.`;
          msg += `\nYou can also send "status ${data.order_code}" anytime to check.`;
          await ctx.reply(msg);
        } else if (response.status === 404) {
          await ctx.reply(
            `Order ${orderCode.toUpperCase()} not found. Please check your order code.`
          );
        } else {
          await ctx.reply(
            "Sorry, something went wrong. Please try again later."
          );
        }
      } catch (err) {
        console.error("Error registering chat:", err);
        await ctx.reply("Sorry, unable to register right now. Please try again later.");
      }
    });

    // Handle all other text messages — route to inbound handler
    this.bot.on("message:text", async (ctx) => {
      if (this.messageHandler) {
        await this.messageHandler({
          channel: "telegram",
          sender: String(ctx.chat.id),
          text: ctx.message.text,
        });
      }
    });

    // Error handler
    this.bot.catch((err) => {
      console.error("Telegram bot error:", err);
    });

    // Start long polling (non-blocking)
    this.bot.start({
      onStart: () => {
        this.connected = true;
        console.log("[Telegram] Bot connected and polling");
      },
    });
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    await this.bot.stop();
  }

  async sendMessage(
    chatId: string,
    message: string
  ): Promise<{ messageId?: string }> {
    const result = await this.bot.api.sendMessage(Number(chatId), message);
    return { messageId: String(result.message_id) };
  }

  isConnected(): boolean {
    return this.connected;
  }

  onMessage(handler: (msg: InboundMessage) => Promise<void>): void {
    this.messageHandler = handler;
  }
}
