import type { ChannelAdapter } from "../types.js";

const registry = new Map<string, ChannelAdapter>();

export function registerChannel(adapter: ChannelAdapter): void {
  registry.set(adapter.name, adapter);
}

export function getChannel(name: string): ChannelAdapter | undefined {
  return registry.get(name);
}

export function getAllChannels(): ChannelAdapter[] {
  return [...registry.values()];
}

export function getChannelStatus(): Record<string, string> {
  const status: Record<string, string> = {};
  for (const [name, adapter] of registry) {
    status[name] = adapter.isConnected() ? "connected" : "disconnected";
  }
  return status;
}
