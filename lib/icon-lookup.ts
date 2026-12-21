import "server-only";
import { normalizeUrl } from "./url";

const MAX_BYTES = 1_400_000;
const IMAGE_HOSTS = [".mzstatic.com", ".googleusercontent.com", ".gstatic.com", "www.google.com"];

export type FoundIcon = { image: string; title: string };

// Only Apple and Google are ever contacted, never the address that was typed in.
const get = (url: string) => fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });

async function download(url: string): Promise<string | null> {
  const { protocol, hostname } = new URL(url);
  if (protocol !== "https:" || !IMAGE_HOSTS.some((host) => hostname.endsWith(host))) return null;
  const response = await get(url);
  const type = response.headers.get("content-type")?.split(";")[0] ?? "";
  if (!response.ok || !type.startsWith("image/")) return null;
  const data = Buffer.from(await response.arrayBuffer());
  return data.length > MAX_BYTES ? null : `data:${type};base64,${data.toString("base64")}`;
}

async function fromAppStore(url: URL): Promise<FoundIcon | null> {
  const id = /\/id(\d+)/.exec(url.pathname)?.[1];
  if (!id) return null;
  const country = /^\/([a-z]{2})\//.exec(url.pathname)?.[1] ?? "us";
  const response = await get(`https://itunes.apple.com/lookup?id=${id}&country=${country}`);
  if (!response.ok) return null;
  const body = (await response.json()) as { results?: { artworkUrl512?: string; trackName?: string }[] };
  const app = body.results?.[0];
  const image = app?.artworkUrl512 ? await download(app.artworkUrl512) : null;
  // Store names often carry a tagline: "Notion: Notes, Tasks, AI"
  return image ? { image, title: (app?.trackName ?? "").split(/\s*[:–—|]\s|\s-\s/)[0]!.trim() } : null;
}

async function fromPlayStore(url: URL): Promise<FoundIcon | null> {
  const id = url.searchParams.get("id") ?? "";
  if (!/^[\w.]+$/.test(id)) return null;
  const response = await get(`https://play.google.com/store/apps/details?id=${id}&hl=en`);
  if (!response.ok) return null;
  const html = await response.text();
  const meta = (name: string) => new RegExp(`<meta property="${name}" content="([^"]+)"`).exec(html)?.[1] ?? "";
  const source = meta("og:image");
  const image = source ? await download(source.replaceAll("&amp;", "&")) : null;
  const title = meta("og:title").replaceAll("&amp;", "&").replace(/ - Apps on Google Play$/, "");
  return image ? { image, title: title.split(/\s*[:–—|]\s|\s-\s/)[0]!.trim() } : null;
}

export async function lookupIcon(raw: string): Promise<FoundIcon | null> {
  const clean = normalizeUrl(raw);
  if (!clean) return null;
  const url = new URL(clean);
  try {
    if (url.hostname === "apps.apple.com" || url.hostname === "itunes.apple.com") return await fromAppStore(url);
    if (url.hostname === "play.google.com") return await fromPlayStore(url);
    const image = await download(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=128`);
    return image ? { image, title: "" } : null;
  } catch (error) {
    console.error("Icon lookup failed:", error);
    return null;
  }
}
