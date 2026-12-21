"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { Upload, Wand2, X } from "lucide-react";
import { findIcon, saveLink } from "@/app/admin/actions";
import { GLYPHS, LinkIcon } from "@/components/glyph";
import { KIND_LABELS, LINK_KINDS, type LinkItem, type LinkKind } from "@/lib/types";
import { isAppStoreUrl } from "@/lib/url";
import { Field, Switch } from "./field";
import { shrinkImage } from "./shrink-image";

const ICON_SIZE = 256;

const addressInput = {
  type: "url",
  inputMode: "url",
  autoCapitalize: "none",
  autoCorrect: "off",
  spellCheck: false,
  placeholder: "https://",
} as const;

export function LinkEditor({ link, sections, onClose }: { link: LinkItem | null; sections: string[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState({
    title: link?.title ?? "",
    description: link?.description ?? "",
    appUrl: link && link.kind !== "website" ? link.url : "",
    playUrl: link?.playUrl ?? "",
    webUrl: (link?.kind === "website" ? link.url : link?.webUrl) ?? "",
    kind: (link?.kind ?? "app") as LinkKind,
    section: link?.section ?? "",
    glyph: link?.glyph ?? "smartphone",
    couponCode: link?.couponCode ?? "",
    couponNote: link?.couponNote ?? "",
    couponExpires: link?.couponExpires ?? "",
    visible: link?.visible ?? true,
  });
  const [hasCoupon, setHasCoupon] = useState(Boolean(link?.couponCode));
  // undefined: keep what is saved. null: use the symbol. string: a new picture.
  const [image, setImage] = useState<string | null | undefined>(undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [finding, startFinding] = useTransition();
  const [saving, startSaving] = useTransition();

  useEffect(() => dialog.current?.showModal(), []);

  const set = <K extends keyof typeof values>(key: K) => (value: (typeof values)[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };
  const setImageError = (message: string) => setErrors((current) => ({ ...current, image: message }));

  const hasApp = values.kind !== "website";
  const hasWebsite = values.kind !== "app";
  const addresses = [...(hasApp ? [values.appUrl, values.playUrl] : []), ...(hasWebsite ? [values.webUrl] : [])].filter((url) => url.trim());
  // Store pages have the real app icon, so use one when there is one.
  const iconSource = addresses.find(isAppStoreUrl) ?? addresses.at(-1);

  const savedImage = link?.imageId ? `/img/${link.imageId}` : null;
  const shownImage = image === undefined ? savedImage : image;

  function getIcon() {
    if (!iconSource) return;
    startFinding(async () => {
      setImageError("");
      try {
        const found = await findIcon(iconSource);
        if (!found) return setImageError("No icon found for that link. Upload one or pick a symbol.");
        setImage(await shrinkImage(found.image, ICON_SIZE, "contain"));
        if (found.title) setValues((current) => ({ ...current, title: current.title || found.title.slice(0, 60) }));
      } catch {
        setImageError("The icon could not be loaded. Upload one or pick a symbol.");
      }
    });
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    setImageError("");
    try {
      setImage(await shrinkImage(file, ICON_SIZE, "contain"));
    } catch {
      setImageError("That picture could not be read. Try a PNG or JPG.");
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (hasCoupon && !values.couponCode.trim()) {
      setErrors({ couponCode: "Add the code, or switch the coupon off." });
      return;
    }
    startSaving(async () => {
      try {
        const { appUrl, webUrl, ...rest } = values;
        const result = await saveLink({
          ...rest,
          url: hasApp ? appUrl : webUrl,
          webUrl: values.kind === "both" ? webUrl : "",
          playUrl: hasApp ? values.playUrl : "",
          ...(hasCoupon ? {} : { couponCode: "", couponNote: "", couponExpires: "" }),
          id: link?.id ?? null,
          image,
        });
        if (result.ok) dialog.current?.close();
        else {
          const { url = "", ...others } = result.errors;
          setErrors({ ...others, ...(url && { [hasApp ? "appUrl" : "webUrl"]: url }) });
        }
      } catch {
        setErrors({ form: "This was not saved. Check your connection and try again." });
      }
    });
  }

  return (
    <dialog ref={dialog} className="editor" onClose={onClose} aria-labelledby="editor-title">
      <form onSubmit={submit} noValidate>
        <div className="editor-head">
          <h2 id="editor-title">{link ? "Edit link" : "Add link"}</h2>
          <button type="button" className="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X aria-hidden size={22} /></button>
        </div>

        <div className="editor-body">
          <fieldset className="field">
            <legend>What is it?</legend>
            <div className="segments">
              {LINK_KINDS.map((kind) => (
                <label key={kind}>
                  <input
                    type="radio"
                    name="kind"
                    checked={values.kind === kind}
                    onChange={() => {
                      set("kind")(kind);
                      setErrors({});
                    }}
                  />
                  <span>{KIND_LABELS[kind]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {hasApp && (
            <>
              <Field
                {...addressInput}
                label="App link"
                hint="App Store link, or your own referral link."
                value={values.appUrl}
                error={errors.appUrl}
                onValue={set("appUrl")}
              />
              <Field
                {...addressInput}
                label="Google Play link (optional)"
                hint="Android phones open this one instead."
                value={values.playUrl}
                error={errors.playUrl}
                onValue={set("playUrl")}
              />
            </>
          )}
          {hasWebsite && (
            <Field {...addressInput} label="Website link" value={values.webUrl} error={errors.webUrl} onValue={set("webUrl")} />
          )}

          <fieldset className="field">
            <legend>Icon</legend>
            <div className="icon-picker">
              <LinkIcon image={shownImage} glyph={values.glyph} />
              <div className="icon-buttons">
                <button type="button" className="secondary" onClick={getIcon} disabled={finding || !iconSource}>
                  <Wand2 aria-hidden size={17} /> {finding ? "Looking…" : "Get from link"}
                </button>
                <label className="secondary">
                  <Upload aria-hidden size={17} /> Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="visually-hidden"
                    onChange={(event) => {
                      void upload(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>
            {errors.image && <p className="error" role="alert">{errors.image}</p>}
            <details>
              <summary>Use a symbol instead</summary>
              <div className="glyphs">
                {Object.entries(GLYPHS).map(([name, { label, Icon }]) => (
                  <button
                    key={name}
                    type="button"
                    aria-label={label}
                    title={label}
                    aria-pressed={!shownImage && values.glyph === name}
                    onClick={() => {
                      set("glyph")(name);
                      setImage(null);
                    }}
                  >
                    <Icon aria-hidden size={21} strokeWidth={1.8} />
                  </button>
                ))}
              </div>
            </details>
          </fieldset>

          <Field label="Name" maxLength={60} value={values.title} error={errors.title} onValue={set("title")} />
          <Field
            label="Why you recommend it (optional)"
            maxLength={120}
            value={values.description}
            error={errors.description}
            onValue={set("description")}
          />

          <Field
            label="Section (optional)"
            hint="Links with the same section name are shown together."
            list="section-names"
            maxLength={40}
            value={values.section}
            error={errors.section}
            onValue={set("section")}
          />
          <datalist id="section-names">{sections.map((name) => <option key={name} value={name} />)}</datalist>

          <div className="coupon-fields">
            <Switch label="Add a coupon code" checked={hasCoupon} onValue={(on) => {
                setHasCoupon(on);
                setErrors((current) => ({ ...current, couponCode: "", couponNote: "", couponExpires: "" }));
              }} />
            {hasCoupon && (
              <>
                <Field
                  label="Code"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={40}
                  value={values.couponCode}
                  error={errors.couponCode}
                  onValue={set("couponCode")}
                />
                <Field
                  label="What it gives (optional)"
                  placeholder="20% off the first year"
                  maxLength={80}
                  value={values.couponNote}
                  error={errors.couponNote}
                  onValue={set("couponNote")}
                />
                <Field
                  label="Last day (optional)"
                  hint="The code disappears from your page after this day."
                  type="date"
                  value={values.couponExpires}
                  error={errors.couponExpires}
                  onValue={set("couponExpires")}
                />
              </>
            )}
          </div>

          <Switch label="Show on my page" checked={values.visible} onValue={set("visible")} />
        </div>

        <div className="editor-foot">
          <p className="error" role="alert">
            {errors.form || (Object.values(errors).some(Boolean) ? "Something above needs fixing." : "")}
          </p>
          <button type="button" className="quiet" onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="primary" disabled={saving}>{saving ? "Saving…" : "Save link"}</button>
        </div>
      </form>
    </dialog>
  );
}
