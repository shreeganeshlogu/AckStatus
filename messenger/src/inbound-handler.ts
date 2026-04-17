import { config } from "./config.js";
import type { InboundMessage } from "./types.js";

const STATUS_WITH_CODE = /^\s*status\s+([A-Z0-9]{3}-[A-Z0-9]{4})\s*$/i;
const BARE_STATUS = /^\s*(status|order|orders|my orders?|check)\s*$/i;
const GREETING = /^\s*(hi|hello|hey|hii+|hola|yo|good\s*(morning|afternoon|evening|day)|namaste|sup)\s*[!.?]*\s*$/i;
const HELP_CMD = /^\s*(help|commands|menu|options|\?|\/help)\s*$/i;

const HELP_TEXT = [
  "Here's what I can help you with:\n",
  "status - Check your active orders",
  "status ACK-XXXX - Check a specific order",
  "help - Show this message\n",
  "You can also just say hi!",
].join("\n");

function formatOrderStatus(data: {
  order_code: string;
  current_step_name: string;
  current_step: number;
  total_steps: number;
  shop_name: string;
  items_note?: string | null;
  estimated_at?: string | null;
}): string {
  let msg = `Order ${data.order_code}\n`;
  msg += `Status: ${data.current_step_name} (Step ${data.current_step + 1} of ${data.total_steps})\n`;
  msg += `Shop: ${data.shop_name}`;
  if (data.items_note) {
    msg += `\nItems: ${data.items_note}`;
  }
  if (data.estimated_at) {
    msg += `\nEstimated: ${data.estimated_at}`;
  }
  return msg;
}

async function lookupOrderByCode(orderCode: string): Promise<string> {
  try {
    const response = await fetch(
      `${config.backendUrl}/api/internal/status/${orderCode}`,
      { headers: { "X-API-Key": config.apiKey } }
    );

    if (response.status === 404) {
      return `Order ${orderCode} not found. Please check your order code.`;
    }
    if (!response.ok) {
      return "Sorry, unable to check status right now. Please try again later.";
    }

    const data = await response.json();

    if (data.status === "active") {
      return formatOrderStatus(data);
    }
    if (data.status === "completed") {
      return `Order ${orderCode} was completed on ${data.completed_at}.\nThank you for choosing ${data.shop_name}!`;
    }
    return `Order ${orderCode} has been archived.`;
  } catch (err) {
    console.error("Error looking up order:", err);
    return "Sorry, unable to check status right now. Please try again later.";
  }
}

async function lookupOrdersByChat(
  channel: string,
  chatId: string
): Promise<string> {
  try {
    const response = await fetch(
      `${config.backendUrl}/api/internal/orders-by-chat/${channel}/${chatId}`,
      { headers: { "X-API-Key": config.apiKey } }
    );

    if (!response.ok) {
      return "Sorry, unable to check your orders right now. Please try again later.";
    }

    const data = await response.json();
    const orders = data.orders;

    if (!orders || orders.length === 0) {
      return "You don't have any active orders right now.";
    }

    // Single order — show full status directly
    if (orders.length === 1) {
      return formatOrderStatus(orders[0]);
    }

    // Multiple orders — show a list
    let msg = `You have ${orders.length} active orders:\n`;
    for (const order of orders) {
      msg += `\n${order.order_code} - ${order.current_step_name} (Step ${order.current_step + 1} of ${order.total_steps})`;
      if (order.items_note) {
        msg += ` | ${order.items_note}`;
      }
    }
    msg += `\n\nSend "status ACK-XXXX" to see details for a specific order.`;
    return msg;
  } catch (err) {
    console.error("Error looking up orders by chat:", err);
    return "Sorry, unable to check your orders right now. Please try again later.";
  }
}

export async function handleInbound(msg: InboundMessage): Promise<string> {
  const text = msg.text.trim();

  // Greeting
  if (GREETING.test(text)) {
    return `Hello! Welcome to AckStatus.\n\n${HELP_TEXT}`;
  }

  // Help / commands
  if (HELP_CMD.test(text)) {
    return HELP_TEXT;
  }

  // Status with specific order code
  const codeMatch = text.match(STATUS_WITH_CODE);
  if (codeMatch) {
    return lookupOrderByCode(codeMatch[1].toUpperCase());
  }

  // Bare "status" / "orders" — look up by chat_id
  if (BARE_STATUS.test(text)) {
    return lookupOrdersByChat(msg.channel, msg.sender);
  }

  // Unknown message — friendly fallback
  return `I didn't quite get that.\n\n${HELP_TEXT}`;
}
