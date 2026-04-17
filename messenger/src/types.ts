export interface InboundMessage {
  channel: string;
  sender: string;
  text: string;
  raw?: unknown;
}

export interface ChannelAdapter {
  name: string;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  sendMessage(recipient: string, message: string): Promise<{ messageId?: string }>;
  isConnected(): boolean;
  onMessage(handler: (msg: InboundMessage) => Promise<void>): void;
}

export interface SendRequest {
  channel: string;
  recipient: string;
  message: string;
}

export interface SendResponse {
  success: boolean;
  channel: string;
  message_id?: string;
  error?: string;
}

export interface HealthResponse {
  status: string;
  channels: Record<string, string>;
}
