import type { ChannelAdapter, InboundMessage } from "../types.js";

export class ConsoleAdapter implements ChannelAdapter {
  name = "console";
  private connected = false;
  private handler: ((msg: InboundMessage) => Promise<void>) | null = null;

  async connect(): Promise<void> {
    this.connected = true;
    console.log("[Console] Channel connected (dev mode)");
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  async sendMessage(
    recipient: string,
    message: string
  ): Promise<{ messageId?: string }> {
    console.log(`[Console] To: ${recipient}`);
    console.log(`[Console] Message: ${message}`);
    console.log("---");
    return {};
  }

  isConnected(): boolean {
    return this.connected;
  }

  onMessage(handler: (msg: InboundMessage) => Promise<void>): void {
    this.handler = handler;
  }
}
