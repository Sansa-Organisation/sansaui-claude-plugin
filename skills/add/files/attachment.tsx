"use client";

import type { CSSProperties } from "react";
import { cx } from "./lib";
import { formatBytes } from "./dropzone";
import { CloseIcon, FileIcon, ImageIcon } from "./icon-set";

export interface AttachmentChipProps {
  name: string;
  /** Bytes. */
  size?: number;
  /** 0 to 100 while uploading, null while the length is unknown. Leave out once uploaded. */
  progress?: number | null;
  /** Why the upload failed, in words. */
  error?: string;
  /** Shows the remove button ("Cancel" while uploading). */
  onRemove?: () => void;
  className?: string;
}

const srOnly: CSSProperties = { position: "absolute", width: 1, height: 1, margin: -1, padding: 0, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0 };

/** A file attached to a message: its name, its size or upload progress, and a remove button. Render inside a list. */
export function AttachmentChip({ name, size, progress, error, onRemove, className }: AttachmentChipProps) {
  const uploading = progress !== undefined && !error;
  const image = /\.(png|jpe?g|gif|webp|avif|svg|heic)$/i.test(name);
  const meta = error ? "Failed" : uploading ? (progress == null ? "Uploading" : `${Math.round(progress)}%`) : size != null ? formatBytes(size) : null;
  return (
    <span className={cx("sui-attachment", className)} data-invalid={error ? "" : undefined} title={error ?? name}>
      <span className="sui-attachment-icon">
        {image ? <ImageIcon /> : <FileIcon />}
      </span>
      <span className="sui-attachment-text">
        <span className="sui-attachment-name">{name}</span>
        {meta && <span className="sui-attachment-meta" data-invalid={error ? "" : undefined}><bdi>{meta}</bdi></span>}
        {error && <span style={srOnly}>: {error}</span>}
      </span>
      {uploading && <span className="sui-attachment-progress" style={{ width: `${progress ?? 30}%` }} aria-hidden="true" />}
      {onRemove && (
        <button type="button" className="sui-attachment-remove" aria-label={`${uploading ? "Cancel upload of" : "Remove"} ${name}`} onClick={onRemove}>
          <CloseIcon />
        </button>
      )}
    </span>
  );
}
