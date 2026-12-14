/**
 * Cross-tab session sync. Signing out in one tab signs out every tab; signing
 * in makes other tabs pick up the session via a silent refresh. Only event
 * names are broadcast — never tokens.
 */
export type AuthBroadcast = { type: "login" } | { type: "logout" };

const CHANNEL = "storefront-auth";
let channel: BroadcastChannel | null = null;

function getChannel() {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  return (channel ??= new BroadcastChannel(CHANNEL));
}

export function broadcastAuth(message: AuthBroadcast) {
  getChannel()?.postMessage(message);
}

export function subscribeAuth(listener: (message: AuthBroadcast) => void) {
  const ch = getChannel();
  if (!ch) return () => undefined;
  const onMessage = (e: MessageEvent<AuthBroadcast>) => listener(e.data);
  ch.addEventListener("message", onMessage);
  return () => ch.removeEventListener("message", onMessage);
}
