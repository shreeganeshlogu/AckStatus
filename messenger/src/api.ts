import { Router, json } from "express";
import { config } from "./config.js";
import { getChannel, getChannelStatus } from "./channels/index.js";
import type { SendRequest, SendResponse, HealthResponse } from "./types.js";

export const apiRouter = Router();
apiRouter.use(json());

function verifyApiKey(
  req: import("express").Request,
  res: import("express").Response,
  next: import("express").NextFunction
): void {
  const key = req.headers["x-api-key"];
  if (!config.apiKey || key === config.apiKey) {
    next();
    return;
  }
  res.status(401).json({ success: false, error: "Unauthorized" });
}

apiRouter.post("/send", verifyApiKey, async (req, res) => {
  const body = req.body as SendRequest;

  if (!body.channel || !body.recipient || !body.message) {
    res.status(400).json({ success: false, error: "Missing required fields: channel, recipient, message" } satisfies SendResponse);
    return;
  }

  const adapter = getChannel(body.channel);
  if (!adapter) {
    res.status(400).json({ success: false, channel: body.channel, error: `Channel '${body.channel}' is not enabled` } satisfies SendResponse);
    return;
  }

  if (!adapter.isConnected()) {
    res.status(503).json({ success: false, channel: body.channel, error: "Channel disconnected" } satisfies SendResponse);
    return;
  }

  try {
    const result = await adapter.sendMessage(body.recipient, body.message);
    res.json({ success: true, channel: body.channel, message_id: result.messageId } satisfies SendResponse);
  } catch (err) {
    console.error(`Failed to send via ${body.channel}:`, err);
    res.status(500).json({ success: false, channel: body.channel, error: "Failed to deliver message" } satisfies SendResponse);
  }
});

apiRouter.get("/lookup/:orderCode", verifyApiKey, async (req, res) => {
  const orderCode = req.params.orderCode;

  try {
    const response = await fetch(
      `${config.backendUrl}/api/internal/chat-id/${orderCode}`,
      { headers: { "X-API-Key": config.apiKey } }
    );

    if (!response.ok) {
      res.status(response.status).json({ error: "Order not found" });
      return;
    }

    const data = await response.json();
    res.json({
      order_code: orderCode,
      channels: {
        telegram: data.telegram_chat_id || null,
      },
    });
  } catch (err) {
    console.error("Error looking up chat IDs:", err);
    res.status(500).json({ error: "Failed to look up chat IDs" });
  }
});

apiRouter.get("/health", (_req, res) => {
  const response: HealthResponse = {
    status: "ok",
    channels: getChannelStatus(),
  };
  res.json(response);
});
