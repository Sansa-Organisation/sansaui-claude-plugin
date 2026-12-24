"use client";

import { type DragEvent, type ReactNode, useId, useRef, useState } from "react";
import { cx } from "./lib";
import { CloseIcon, UploadIcon } from "./icon-set";
import { Meter } from "./meter";

export interface DropzoneFile {
  id: string;
  name: string;
  /** Bytes. */
  size: number;
  /** 0 to 100 while uploading, null while the length is unknown; leave it out once the file is done. */
  progress?: number | null;
  /** Why the upload failed, in words. */
  error?: string;
}

export interface FileRejection {
  file: File;
  /** The reason in words, e.g. "photo.heic isn't a PDF or PNG file." */
  reason: string;
}

export interface FileDropzoneProps {
  /** The files the app holds, with their upload progress. */
  files?: DropzoneFile[];
  /** The files that passed the checks. */
  onFilesAdded?: (files: File[]) => void;
  /** Files that failed a check; they are also listed under the area with the reason. */
  onFilesRejected?: (rejections: FileRejection[]) => void;
  onRemove?: (id: string) => void;
  /** As the input's accept attribute: ".pdf,image/png" or "image/*". */
  accept?: string;
  /** Bytes per file. */
  maxSize?: number;
  /** How many files in all, counting those already in `files`. */
  maxFiles?: number;
  /** Default true. */
  multiple?: boolean;
  /** The field's name, shown above the area. */
  label?: ReactNode;
  /** The rules in words, such as "PDF or PNG, up to 10 MB". */
  hint?: ReactNode;
  /** The area's main line. Default "Drag files here or". */
  title?: ReactNode;
  /** The button's text. Default "choose files". */
  browseLabel?: string;
  disabled?: boolean;
  className?: string;
}

/** In decimal units, as file managers show them: 1500 becomes "1.5 KB", 5000000 "5 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let n = bytes / 1000;
  let i = 0;
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000;
    i++;
  }
  return `${n >= 10 ? Math.round(n) : Math.round(n * 10) / 10} ${units[i]}`;
}

/** Whether a file matches an accept string: extensions, exact types and type/* wildcards. */
export function acceptsFile(file: Pick<File, "name" | "type">, accept?: string): boolean {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  const type = (file.type || "").toLowerCase();
  return accept
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) => (rule.startsWith(".") ? name.endsWith(rule) : rule.endsWith("/*") ? type.startsWith(rule.slice(0, -1)) : type === rule));
}

/** "image/png,.pdf" becomes "PNG or PDF". */
function describeAccept(accept: string): string {
  const parts = accept
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((r) => (r.startsWith(".") ? r.slice(1).toUpperCase() : r.endsWith("/*") ? `${r.slice(0, -2)} files` : (r.split("/")[1] ?? r).toUpperCase()));
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} or ${parts[parts.length - 1]}` : (parts[0] ?? "");
}

/** Splits files into those that pass the accept, size and count rules and those that don't, with the reason in words. */
export function checkFiles(files: File[], rules: { accept?: string; maxSize?: number; maxFiles?: number; existing?: number }): { accepted: File[]; rejected: FileRejection[] } {
  const accepted: File[] = [];
  const rejected: FileRejection[] = [];
  let room = rules.maxFiles == null ? Infinity : Math.max(0, rules.maxFiles - (rules.existing ?? 0));
  for (const file of files) {
    if (!acceptsFile(file, rules.accept)) rejected.push({ file, reason: `${file.name} isn't an accepted type. Use ${describeAccept(rules.accept!)}.` });
    else if (rules.maxSize != null && file.size > rules.maxSize) rejected.push({ file, reason: `${file.name} is ${formatBytes(file.size)}; the limit is ${formatBytes(rules.maxSize)}.` });
    else if (room <= 0) rejected.push({ file, reason: `${file.name} wasn't added: the limit is ${rules.maxFiles} ${rules.maxFiles === 1 ? "file" : "files"}.` });
    else {
      accepted.push(file);
      room--;
    }
  }
  return { accepted, rejected };
}

/**
 * Drop files on the area or choose them with its button. Files are checked against accept, maxSize and maxFiles;
 * those that pass go to onFilesAdded, and the app adds them to `files` with their progress. Those that fail are
 * listed with the reason until dismissed.
 */
export function FileDropzone({
  files = [],
  onFilesAdded,
  onFilesRejected,
  onRemove,
  accept,
  maxSize,
  maxFiles,
  multiple = true,
  label,
  hint,
  title = "Drag files here or",
  browseLabel = "choose files",
  disabled = false,
  className,
}: FileDropzoneProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [rejected, setRejected] = useState<(FileRejection & { key: string })[]>([]);
  const [announce, setAnnounce] = useState("");
  const depth = useRef(0);

  const take = (list: FileList | null) => {
    if (!list || disabled) return;
    const all = Array.from(list);
    const { accepted, rejected: bad } = checkFiles(multiple ? all : all.slice(0, 1), { accept, maxSize, maxFiles, existing: files.length });
    if (accepted.length) onFilesAdded?.(accepted);
    if (bad.length) onFilesRejected?.(bad);
    setRejected((old) => [...bad.map((r, i) => ({ ...r, key: `${Date.now()}-${i}-${r.file.name}` })), ...old]);
    const added = accepted.length ? `${accepted.length} ${accepted.length === 1 ? "file" : "files"} added.` : "";
    const refused = bad.length ? ` ${bad.length} not added: ${bad.map((b) => b.reason).join(" ")}` : "";
    setAnnounce((added + refused).trim());
  };

  const onDrag = (e: DragEvent<HTMLDivElement>, kind: "enter" | "over" | "leave" | "drop") => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    if (disabled) {
      e.dataTransfer.dropEffect = "none";
      return;
    }
    if (kind === "over") e.dataTransfer.dropEffect = "copy";
    // Enter and leave fire for every child the pointer crosses; a depth count keeps the state steady.
    if (kind === "enter") depth.current++;
    if (kind === "leave") depth.current = Math.max(0, depth.current - 1);
    if (kind === "drop") {
      depth.current = 0;
      take(e.dataTransfer.files);
    }
    setDragging(depth.current > 0);
  };

  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  return (
    <div className={cx("sui-dropzone", className)}>
      {label != null && (
        <div id={labelId} className="sui-field-label" style={{ marginBottom: 8 }}>
          {label}
        </div>
      )}
      <div
        className="sui-dropzone-area"
        data-dragging={dragging ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        onClick={(e) => {
          // The button handles its own click; anywhere else in the area opens the picker for pointer users.
          if (!disabled && !(e.target as HTMLElement).closest("button")) input.current?.click();
        }}
        onDragEnter={(e) => onDrag(e, "enter")}
        onDragOver={(e) => onDrag(e, "over")}
        onDragLeave={(e) => onDrag(e, "leave")}
        onDrop={(e) => onDrag(e, "drop")}
      >
        <UploadIcon className="sui-dropzone-icon" size={24} />
        <p className="sui-dropzone-title">
          <bdi>
            {title}{" "}
            <button
              type="button"
              className="sui-dropzone-browse"
              disabled={disabled}
              aria-describedby={hint != null ? hintId : undefined}
              aria-labelledby={label != null ? `${labelId} ${id}-browse` : undefined}
              id={`${id}-browse`}
              onClick={() => input.current?.click()}
            >
              {browseLabel}
            </button>
          </bdi>
        </p>
        {hint != null && (
          <p className="sui-dropzone-hint" id={hintId}>
            {hint}
          </p>
        )}
        <input
          ref={input}
          className="sui-dropzone-input"
          type="file"
          tabIndex={-1}
          aria-hidden="true"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={(e) => {
            take(e.currentTarget.files);
            e.currentTarget.value = "";
          }}
        />
      </div>
      {(files.length > 0 || rejected.length > 0) && (
        <ul className="sui-dropzone-list" aria-label="Files">
          {rejected.map((r) => (
            <li key={r.key} className="sui-dropzone-file" data-invalid="">
              <div className="sui-dropzone-file-main">
                <span className="sui-dropzone-file-name">{r.file.name}</span>
                <span className="sui-dropzone-error">{r.reason}</span>
              </div>
              <button type="button" className="sui-dropzone-remove" aria-label={`Dismiss ${r.file.name}`} onClick={() => setRejected((old) => old.filter((x) => x.key !== r.key))}>
                <CloseIcon />
              </button>
            </li>
          ))}
          {files.map((f) => {
            const uploading = f.progress !== undefined && !f.error;
            return (
              <li key={f.id} className="sui-dropzone-file" data-invalid={f.error ? "" : undefined}>
                <div className="sui-dropzone-file-main">
                  {uploading ? (
                    <Meter kind="progress" value={f.progress ?? null} label={<span className="sui-dropzone-file-name">{f.name}</span>} format={(v) => `${Math.round(v)}% of ${formatBytes(f.size)}`} />
                  ) : (
                    <>
                      <span className="sui-dropzone-file-name">{f.name}</span>
                      {f.error ? <span className="sui-dropzone-error">{f.error}</span> : <span className="sui-dropzone-file-meta"><bdi>{formatBytes(f.size)}, uploaded</bdi></span>}
                    </>
                  )}
                </div>
                {onRemove && (
                  <button type="button" className="sui-dropzone-remove" aria-label={`${uploading ? "Cancel" : "Remove"} ${f.name}`} onClick={() => onRemove(f.id)}>
                    <CloseIcon />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="sui-dropzone-status" role="status" aria-live="polite">
        {announce}
      </div>
    </div>
  );
}
