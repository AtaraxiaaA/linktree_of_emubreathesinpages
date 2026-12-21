"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { Upload } from "lucide-react";
import { saveProfile } from "@/app/admin/actions";
import { SOCIAL_LABELS, SOCIAL_PLATFORMS, type Profile, type Socials } from "@/lib/types";
import { Field } from "./field";
import { shrinkImage } from "./shrink-image";

export function ProfileForm({ profile }: { profile: Profile }) {
  const bioId = useId();
  const [values, setValues] = useState({ title: profile.title, name: profile.name, handle: profile.handle, bio: profile.bio });
  const [socials, setSocials] = useState<Socials>(profile.socials);
  const [avatar, setAvatar] = useState<string | null | undefined>(undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [saving, startSaving] = useTransition();

  const set = (key: keyof typeof values) => (value: string) => {
    setSaved(false);
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };
  const shownAvatar = avatar === undefined ? profile.avatarId && `/img/${profile.avatarId}` : avatar;

  async function upload(file: File | undefined) {
    if (!file) return;
    setSaved(false);
    try {
      setAvatar(await shrinkImage(file, 400, "cover"));
      setErrors((current) => ({ ...current, avatar: "" }));
    } catch {
      setErrors((current) => ({ ...current, avatar: "That picture could not be read. Try a PNG or JPG." }));
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    startSaving(async () => {
      try {
        const result = await saveProfile({ ...values, avatar, socials });
        setErrors(result.ok ? {} : result.errors);
        setSaved(result.ok);
        if (result.ok) setAvatar(undefined);
      } catch {
        setErrors({ form: "This was not saved. Check your connection and try again." });
      }
    });
  }

  return (
    <form className="profile" onSubmit={submit} noValidate>
      <h1>Profile</h1>
      <div className="avatar-picker">
        <div className="avatar">
          {shownAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shownAvatar} alt="Your picture" width={116} height={116} />
          ) : (
            <span aria-hidden>{[...values.name][0]?.toUpperCase()}</span>
          )}
        </div>
        <div className="icon-buttons">
          <label className="secondary">
            <Upload aria-hidden size={17} /> Upload picture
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
          {shownAvatar && <button type="button" className="quiet" onClick={() => { setSaved(false); setAvatar(null); }}>Remove</button>}
        </div>
      </div>
      {errors.avatar && <p className="error" role="alert">{errors.avatar}</p>}

      <Field
        label="Page title (optional)"
        hint="The big heading on your page. Leave it empty to use your name."
        maxLength={80}
        value={values.title}
        error={errors.title}
        onValue={set("title")}
      />
      <Field label="Name" maxLength={50} value={values.name} error={errors.name} onValue={set("name")} />
      <Field label="Instagram handle (optional)" autoCapitalize="none" autoCorrect="off" maxLength={40} value={values.handle} error={errors.handle} onValue={set("handle")} />
      <div className="field">
        <label htmlFor={bioId}>Bio (optional)</label>
        <textarea id={bioId} rows={3} maxLength={200} value={values.bio} onChange={(event) => set("bio")(event.target.value)} />
        {errors.bio && <p className="error">{errors.bio}</p>}
      </div>

      <h2>Your other profiles</h2>
      <p className="hint">Only the ones you fill in show up on your page.</p>
      {SOCIAL_PLATFORMS.map((platform) => (
        <Field
          key={platform}
          label={SOCIAL_LABELS[platform]}
          type={platform === "email" ? "email" : "url"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder={platform === "email" ? "you@example.com" : "https://"}
          value={socials[platform] ?? ""}
          error={errors[platform]}
          onValue={(value) => {
            setSaved(false);
            setSocials((current) => ({ ...current, [platform]: value }));
            setErrors((current) => ({ ...current, [platform]: "" }));
          }}
        />
      ))}

      <div className="save-bar">
        <button className="primary" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
        <p role="status">{saved ? "Saved. Your page is up to date." : ""}</p>
        {Object.values(errors).some(Boolean) && <p className="error" role="alert">{errors.form || "Something above needs fixing."}</p>}
      </div>
    </form>
  );
}
