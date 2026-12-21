/** Returns a clean http(s) URL, or null when the text is not a usable web address. */
export function normalizeUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".") || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function isAppStoreUrl(raw: string) {
  const url = normalizeUrl(raw);
  if (!url) return false;
  return ["apps.apple.com", "itunes.apple.com", "play.google.com"].includes(new URL(url).hostname);
}
