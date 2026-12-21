"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { LinkIcon } from "./glyph";
import type { LinkItem } from "@/lib/types";

function countClick(id: number) {
  // Runs beside the normal link, so a failed count never stops the visit.
  try {
    if (!navigator.sendBeacon?.(`/api/click/${id}`)) {
      void fetch(`/api/click/${id}`, { method: "POST", keepalive: true }).catch(() => {});
    }
  } catch {}
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some in-app browsers block the clipboard API but still allow this.
    const field = document.createElement("textarea");
    field.value = text;
    field.readOnly = true;
    field.style.cssText = "position:fixed;top:0;opacity:0";
    document.body.append(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    return copied;
  }
}

const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

export function LinkCard({ link }: { link: LinkItem }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // The page is the same for everyone, so the visitor's own browser picks the store.
  const [android, setAndroid] = useState(false);
  useEffect(() => setAndroid(/android/i.test(navigator.userAgent)), []);
  const href = android && link.playUrl ? link.playUrl : link.url;
  const count = () => countClick(link.id);

  async function copy() {
    setStatus((await copyText(link.couponCode)) ? "copied" : "failed");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2500);
  }

  const summary = (
    <>
      <LinkIcon image={link.imageId && `/img/${link.imageId}`} glyph={link.glyph} />
      <span className="card-text">
        <span className="card-title">{link.title}</span>
        {link.description && <span className="card-description">{link.description}</span>}
      </span>
    </>
  );

  return (
    <li className="card">
      {link.kind === "both" ? (
        <div className="card-link card-both">
          {summary}
          <span className="choices">
            <a className="go go-main" href={href} onClick={count} aria-label={`Get app: ${link.title}`}>
              Get app
              <ArrowUpRight aria-hidden size={16} strokeWidth={2.4} />
            </a>
            <a className="go go-second" href={link.webUrl} onClick={count} aria-label={`Visit website: ${link.title}`}>
              Visit website
              <ArrowUpRight aria-hidden size={16} strokeWidth={2.4} />
            </a>
          </span>
        </div>
      ) : (
        <a className="card-link" href={href} onClick={count}>
          {summary}
          <span className="go">
            {link.kind === "app" ? "Get app" : "Visit"}
            <ArrowUpRight aria-hidden size={16} strokeWidth={2.4} />
          </span>
        </a>
      )}
      {link.couponCode && (
        <div className="stub">
          <p>
            <span className="visually-hidden">Coupon code: </span>
            <span className="code">{link.couponCode}</span>
            <span className="code-note">
              {[link.couponNote, link.couponExpires && `Until ${formatDate(link.couponExpires)}`].filter(Boolean).join(" · ")}
            </span>
          </p>
          <button type="button" onClick={copy} aria-label={`Copy code ${link.couponCode}`}>
            {status === "copied" ? <Check aria-hidden size={16} /> : <Copy aria-hidden size={16} />}
            {status === "copied" ? "Copied" : status === "failed" ? "Hold code to copy" : "Copy code"}
          </button>
          <span className="visually-hidden" role="status">{status === "copied" ? "Code copied" : ""}</span>
        </div>
      )}
    </li>
  );
}
