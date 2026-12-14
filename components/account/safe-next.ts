/**
 * Open-redirect protection for `?next=`. Only same-origin, root-relative paths
 * are allowed: "//evil.com" and "/\evil.com" are protocol-relative to browsers,
 * and control characters (tabs/newlines are stripped by URL parsers) could be
 * used to smuggle either form past a naive prefix check.
 */
export function safeNextPath(raw: string | null | undefined, fallback = "/"): string {
  if (!raw || raw.length > 512) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  // Control characters and backslashes are never legitimate in our paths.
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return fallback;
  // Never bounce back to the login page itself.
  if (raw === "/login" || raw.startsWith("/login?") || raw.startsWith("/login/")) return fallback;
  return raw;
}
