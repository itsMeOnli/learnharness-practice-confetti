// LearnHarness v0.8.0 opens a session at /chat/<encodeURIComponent(id)>
// (components/plugin-manager.ts, openSession).
export function showingChat(pathname, chatId) {
  if (typeof pathname !== 'string' || typeof chatId !== 'string' || !chatId) return false;
  const match = /^\/chat\/([^/?#]+)\/?$/.exec(pathname);
  if (!match) return false;
  try { return decodeURIComponent(match[1]) === chatId; } catch { return false; }
}
