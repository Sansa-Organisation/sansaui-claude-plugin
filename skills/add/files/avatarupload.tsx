"use client";

import { type CSSProperties, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Avatar } from "./avatar";
import { cx } from "./lib";
import { Button } from "./button";
import { acceptsFile, formatBytes } from "./dropzone";
import { CameraIcon } from "./icon-set";

export interface AvatarUploadProps {
  /** Whose photo it is: the initials and the photo's name come from it. */
  name: string;
  /** The saved photo. */
  src?: string;
  /** A new photo was chosen (with its local preview URL), or the photo was removed (null). */
  onChange?: (file: File | null, previewUrl: string | null) => void;
  /** Default "image/png,image/jpeg,image/gif,image/webp". */
  accept?: string;
  /** Bytes. */
  maxSize?: number;
  /** E.g. "Profile photo". */
  title?: ReactNode;
  /** The rules in words. */
  hint?: ReactNode;
  shape?: "circle" | "square";
  disabled?: boolean;
  className?: string;
}

/**
 * A profile photo with a Change button over its lower edge, a preview of the chosen image before it is saved, and a
 * Remove button. Files of the wrong type or over the limit are refused with the reason; the old photo stays.
 */
export function AvatarUpload({ name, src, onChange, accept = "image/png,image/jpeg,image/gif,image/webp", maxSize, title, hint, shape = "circle", disabled = false, className }: AvatarUploadProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const changeButton = useRef<HTMLButtonElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState("");
  const [announce, setAnnounce] = useState("");

  // Object URLs hold the file in memory until revoked: drop the old one when it is replaced and on unmount.
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const shown = preview ?? (removed ? undefined : src);
  const choose = (file: File | undefined) => {
    if (!file) return;
    if (!acceptsFile(file, accept)) return setError(`${file.name} isn't an image this accepts. Choose a PNG, JPG, GIF or WebP file.`);
    if (maxSize != null && file.size > maxSize) return setError(`${file.name} is ${formatBytes(file.size)}; the limit is ${formatBytes(maxSize)}.`);
    const url = URL.createObjectURL(file);
    setError("");
    setRemoved(false);
    setPreview(url);
    setAnnounce("New photo chosen. It shows as a preview.");
    onChange?.(file, url);
  };
  const remove = () => {
    setPreview(null);
    setRemoved(true);
    setError("");
    setAnnounce("Photo removed.");
    onChange?.(null, null);
    // The Remove button goes away with the photo, so focus moves to Change rather than to the page.
    changeButton.current?.focus();
  };

  return (
    <div className={cx("sui-avatarupload", className)} role="group" aria-labelledby={title != null ? `${id}-title` : undefined} aria-label={title == null ? `${name}'s photo` : undefined}>
      <div className="sui-avatarupload-frame">
        <Avatar name={name} src={shown} shape={shape} style={{ "--_s": "var(--sui-avatarupload-size)" } as CSSProperties} />
        <button
          type="button"
          ref={changeButton}
          id={`${id}-change`}
          className="sui-avatarupload-change"
          disabled={disabled}
          aria-describedby={[hint != null ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined}
          onClick={() => input.current?.click()}
        >
          <CameraIcon size={14} />
          Change<span className="sui-avatarupload-input"> photo</span>
        </button>
        <input
          ref={input}
          className="sui-avatarupload-input"
          type="file"
          accept={accept}
          tabIndex={-1}
          aria-hidden="true"
          disabled={disabled}
          onChange={(e) => {
            choose(e.currentTarget.files?.[0]);
            e.currentTarget.value = "";
          }}
        />
      </div>
      {(title != null || hint != null || shown || error) && (
        <div className="sui-avatarupload-side">
          {title != null && (
            <p className="sui-avatarupload-title" id={`${id}-title`}>
              {title}
            </p>
          )}
          {hint != null && (
            <p className="sui-avatarupload-hint" id={`${id}-hint`}>
              {hint}
            </p>
          )}
          {error && (
            <p className="sui-avatarupload-error" id={`${id}-error`} role="alert">
              {error}
            </p>
          )}
          {shown && (
            <div className="sui-avatarupload-actions">
              <Button variant="secondary" size="sm" disabled={disabled} onClick={remove}>
                Remove photo
              </Button>
            </div>
          )}
        </div>
      )}
      <span className="sui-avatarupload-input" role="status">
        {announce}
      </span>
    </div>
  );
}
