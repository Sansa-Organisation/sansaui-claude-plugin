"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { Button } from "./button";
import { TextField } from "./field";
import {
  type BlockType,
  blockLength,
  type Doc,
  deleteBackward,
  deleteForward,
  deleteSelection,
  emptyDoc,
  fromHtml,
  type History,
  hasMark,
  insertDoc,
  insertText,
  isCollapsed,
  linkAt,
  type MarkName,
  type Marks,
  marksAt,
  emptyHistory,
  type Pos,
  record,
  redo,
  type Sel,
  setBlockType,
  setLink,
  splitBlock,
  type State,
  safeHref,
  type TreeNode,
  toggleMark,
  toHtml,
  treeToDoc,
  undo,
} from "./richtext-model";
import { ToggleGroup } from "./segmented";
import { CodeIcon, LinkIcon, ListIcon, ListNumberedIcon } from "./icon-set";

export { safeHref, sanitizeHtml } from "./richtext-model";

/** Styles the editor's own content from this component's parameters; the sanitizer strips them on the way out. */
function decorate(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("h2, h3").forEach((h) => {
    h.style.fontSize = `var(--sui-richtext-${h.tagName.toLowerCase()}-size)`;
    h.style.fontWeight = "var(--sui-richtext-heading-weight)";
    h.style.lineHeight = "1.3";
  });
  root.querySelectorAll<HTMLElement>("a").forEach((a) => (a.style.color = "var(--sui-richtext-link-fg)"));
  root.querySelectorAll<HTMLElement>("ul, ol").forEach((l) => (l.style.paddingInlineStart = "1.5em"));
  root.querySelectorAll<HTMLElement>("code").forEach((c) => {
    c.style.fontFamily = "var(--sui-richtext-code-font-family)";
    c.style.fontSize = "0.9em";
    c.style.backgroundColor = "var(--sui-richtext-code-bg)";
    c.style.borderRadius = "var(--sui-richtext-code-radius)";
    c.style.padding = "0.1em 0.3em";
  });
}

/* --------------------------------------------------------- between the DOM and the model ------------------------------ */

/** The editor's blocks in document order, as the model renders them. */
const blockEls = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>(":scope > p, :scope > h2, :scope > h3, :scope > ul > li, :scope > ol > li")];

/** A DOM position as a model position: the block that holds it and the characters before it in that block. */
function posFromDom(root: HTMLElement, node: Node, offset: number): Pos | null {
  if (node !== root && !root.contains(node)) return null;
  const blocks = blockEls(root);
  if (blocks.length === 0) return { block: 0, offset: 0 };
  let i = blocks.findIndex((b) => b === node || b.contains(node));
  if (i < 0) {
    // The root or a list element: the position sits between blocks; take the start of the next one, or the end.
    const probe = document.createRange();
    probe.setStart(node, offset);
    i = blocks.findIndex((b) => probe.comparePoint(b, 0) >= 0);
    if (i < 0) return { block: blocks.length - 1, offset: (blocks[blocks.length - 1]!.textContent ?? "").length };
    return { block: i, offset: 0 };
  }
  const r = document.createRange();
  r.setStart(blocks[i]!, 0);
  r.setEnd(node, offset);
  return { block: i, offset: r.toString().length };
}

/** A model position as a DOM position: inside the text node that holds it, at the end of the earlier node at a boundary. */
function domFromPos(root: HTMLElement, pos: Pos): [Node, number] {
  const block = blockEls(root)[pos.block];
  if (!block) return [root, 0];
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let left = pos.offset;
  let last: Text | null = null;
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    if (left <= n.data.length) return [n, left];
    left -= n.data.length;
    last = n;
  }
  return last ? [last, last.data.length] : [block, 0];
}

/** The live DOM as the model's tree, for reading back what the browser changed on its own (composition, drops). */
const domTree = (node: Node): TreeNode[] =>
  [...node.childNodes].flatMap((c): TreeNode[] => {
    if (c.nodeType === Node.TEXT_NODE) return [(c as Text).data];
    if (c.nodeType !== Node.ELEMENT_NODE) return [];
    const el = c as Element;
    return [{ tag: el.tagName.toLowerCase(), href: el.getAttribute("href"), children: domTree(el) }];
  });

/** Plain text as paragraphs, one per line. */
const textDoc = (text: string): Doc => text.split(/\r\n?|\n/).map((line) => ({ type: "p" as const, runs: line ? [{ text: line, marks: {} }] : [] }));

export interface RichTextEditorProps {
  label: ReactNode;
  /** HTML; sanitized before it is shown. */
  defaultValue?: string;
  /** Sanitized HTML after each change. */
  onChange?: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * A small rich text editor on contenteditable, on its own document model (richtext-model.ts) rather than
 * document.execCommand: bold, italic, code, links, two heading levels and bulleted and numbered lists, with undo and
 * redo. Every edit goes through the model and the editor is redrawn from it, so the HTML out is always the model's:
 * stable, and only p, h2, h3, ul, ol, li, strong, em, code and a with an http, https or mailto address. What the
 * browser does on its own (composing with an input method, spelling fixes, drag and drop) is read back through the
 * same model. The toolbar's pressed states follow the selection.
 */
export function RichTextEditor({ label, defaultValue = "", onChange, placeholder = "", disabled = false, className }: RichTextEditorProps) {
  const id = useId();
  const editor = useRef<HTMLDivElement>(null);
  const state = useRef<State>({ doc: fromHtml(defaultValue), sel: { anchor: { block: 0, offset: 0 }, focus: { block: 0, offset: 0 } } });
  const history = useRef<History>(emptyHistory());
  // Marks chosen at a caret, for the next characters typed there (Ctrl B, then type).
  const pending = useRef<Marks | null>(null);
  const composing = useRef(false);
  const [marks, setMarks] = useState<string[]>([]);
  const [list, setList] = useState<string[]>([]);
  const [block, setBlock] = useState<"p" | "h2" | "h3">("p");
  const [linking, setLinking] = useState(false);
  const [href, setHref] = useState("https://");
  const [linkError, setLinkError] = useState("");
  const [announce, setAnnounce] = useState("");
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  /** The toolbar follows the model: pressed marks at the selection, the block type and list kind of its focus block. */
  const syncToolbar = () => {
    const s = state.current;
    const p = pending.current;
    setMarks((["bold", "italic", "code"] as MarkName[]).filter((m) => (p && m in p ? !!p[m] : hasMark(s, m))));
    const t = s.doc[s.sel.focus.block]?.type ?? "p";
    setList(t === "ul" || t === "ol" ? [t] : []);
    setBlock(t === "h2" || t === "h3" ? t : "p");
  };

  /** Draws the model into the editor and, while it has focus, puts the selection back where the model has it. */
  const paint = () => {
    const el = editor.current;
    if (!el) return;
    const { doc, sel } = state.current;
    // A document holding one empty paragraph draws as nothing, so the placeholder shows.
    const empty = doc.length === 1 && doc[0]!.type === "p" && blockLength(doc[0]!) === 0;
    el.innerHTML = empty ? "" : toHtml(doc, { keepEmpty: true });
    decorate(el);
    if (document.activeElement === el) {
      const [an, ao] = domFromPos(el, sel.anchor);
      const [fn, fo] = domFromPos(el, sel.focus);
      document.getSelection()?.setBaseAndExtent(an, ao, fn, fo);
    }
  };

  useLayoutEffect(() => {
    paint();
    // Only the first value seeds the editor; after that the text is the user's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Reads the DOM selection into the model. */
  const readSel = (): Sel | null => {
    const el = editor.current;
    const ds = document.getSelection();
    if (!el || !ds || ds.rangeCount === 0 || !ds.anchorNode || !ds.focusNode) return null;
    const anchor = posFromDom(el, ds.anchorNode, ds.anchorOffset);
    const focus = posFromDom(el, ds.focusNode, ds.focusOffset);
    return anchor && focus ? { anchor, focus } : null;
  };

  /** Makes an edit: records the state before it for undo, redraws, and reports the HTML. */
  const commit = (next: State, kind: string) => {
    if (next === state.current) return;
    history.current = record(history.current, state.current, kind, Date.now());
    state.current = next;
    if (kind !== "mark") pending.current = null;
    paint();
    syncToolbar();
    onChangeRef.current?.(toHtml(next.doc));
  };
  const travel = (dir: "undo" | "redo") => {
    const step = (dir === "undo" ? undo : redo)(history.current, state.current);
    if (!step) return;
    history.current = step.history;
    state.current = step.state;
    pending.current = null;
    paint();
    syncToolbar();
    onChangeRef.current?.(toHtml(step.state.doc));
    setAnnounce(dir === "undo" ? "Undone." : "Redone.");
  };

  /** Takes what the browser changed by itself into the model, then redraws from the model. */
  const readBack = () => {
    const el = editor.current;
    if (!el) return;
    const sel = readSel() ?? state.current.sel;
    const doc = treeToDoc(domTree(el), { preserveSpace: true });
    const clamp = (p: Pos): Pos => {
      const b = Math.min(p.block, doc.length - 1);
      return { block: b, offset: Math.min(p.offset, blockLength(doc[b]!)) };
    };
    commit({ doc, sel: { anchor: clamp(sel.anchor), focus: clamp(sel.focus) } }, "edit");
  };

  // The selection lives in the model too; the toolbar follows it.
  useEffect(() => {
    const onSel = () => {
      if (composing.current) return;
      const sel = readSel();
      if (!sel) return;
      const old = state.current.sel;
      if (old.focus.block !== sel.focus.block || old.focus.offset !== sel.focus.offset || old.anchor.block !== sel.anchor.block || old.anchor.offset !== sel.anchor.offset) pending.current = null;
      state.current = { ...state.current, sel };
      syncToolbar();
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Edits arrive as beforeinput. The ones the model knows are made there and the browser's own is cancelled; the
  // rest the browser makes, and the input event reads them back.
  useEffect(() => {
    const el = editor.current!;
    const before = (e: InputEvent) => {
      if (composing.current || e.isComposing) return;
      const sel = readSel();
      if (sel) state.current = { ...state.current, sel };
      const s = state.current;
      let next: State | null = null;
      let kind = "edit";
      switch (e.inputType) {
        case "insertText":
          if (e.data == null) return;
          next = insertText(s, e.data, pending.current ?? undefined);
          kind = "type";
          break;
        case "insertParagraph":
        case "insertLineBreak":
          next = splitBlock(s);
          kind = "split";
          break;
        case "deleteContentBackward":
          next = deleteBackward(s);
          kind = "delete";
          break;
        case "deleteContentForward":
          next = deleteForward(s);
          kind = "delete";
          break;
        case "deleteByCut":
          next = deleteSelection(s);
          break;
        case "historyUndo":
          e.preventDefault();
          return travel("undo");
        case "historyRedo":
          e.preventDefault();
          return travel("redo");
        case "formatBold":
        case "formatItalic":
          next = toggleMark(s, e.inputType === "formatBold" ? "bold" : "italic");
          break;
        default:
          return;
      }
      e.preventDefault();
      commit(next, kind);
    };
    const input = (e: Event) => {
      if (composing.current || (e as InputEvent).isComposing) return;
      readBack();
    };
    const start = () => (composing.current = true);
    const end = () => {
      composing.current = false;
      readBack();
    };
    el.addEventListener("beforeinput", before);
    el.addEventListener("input", input);
    el.addEventListener("compositionstart", start);
    el.addEventListener("compositionend", end);
    return () => {
      el.removeEventListener("beforeinput", before);
      el.removeEventListener("input", input);
      el.removeEventListener("compositionstart", start);
      el.removeEventListener("compositionend", end);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Takes the DOM selection into the model now, without waiting for selectionchange (which arrives as a later task). */
  const syncSel = () => {
    const sel = readSel();
    if (!sel) return;
    const old = state.current.sel;
    if (old.anchor.block !== sel.anchor.block || old.anchor.offset !== sel.anchor.offset || old.focus.block !== sel.focus.block || old.focus.offset !== sel.focus.offset) pending.current = null;
    state.current = { ...state.current, sel };
  };

  /** Puts focus back in the editor, at the model's selection, after the toolbar or the link field had it. */
  const refocus = () => {
    const el = editor.current!;
    // Still focused: the DOM selection is the current one (selectionchange may not have reached the model yet).
    if (document.activeElement === el) return syncSel();
    el.focus({ preventScroll: true });
    const { sel } = state.current;
    const [an, ao] = domFromPos(el, sel.anchor);
    const [fn, fo] = domFromPos(el, sel.focus);
    document.getSelection()?.setBaseAndExtent(an, ao, fn, fo);
  };

  const mark = (m: MarkName) => {
    refocus();
    const s = state.current;
    if (isCollapsed(s.sel)) {
      // At a caret the mark waits for the next characters typed.
      const base = pending.current ?? marksAt(s.doc, s.sel.focus);
      pending.current = { ...base, [m]: !base[m] };
      syncToolbar();
      return;
    }
    commit(toggleMark(s, m), "mark");
  };
  const blockTo = (t: BlockType) => {
    refocus();
    commit(setBlockType(state.current, t), "block");
  };

  const openLink = () => {
    if (document.activeElement === editor.current) syncSel();
    const around = linkAt(state.current);
    setHref(around?.href ?? "https://");
    setLinkError("");
    setLinking(true);
    requestAnimationFrame(() => (document.getElementById(`${id}-href`) as HTMLInputElement | null)?.select());
  };
  const applyLink = () => {
    const url = safeHref(href);
    if (!url) return setLinkError("Use a web address starting with https:// or http://, or a mailto: address.");
    setLinking(false);
    refocus();
    commit(setLink(state.current, url), "link");
    setAnnounce("Link added.");
  };
  const removeLink = () => {
    setLinking(false);
    refocus();
    commit(setLink(state.current, null), "link");
    setAnnounce("Link removed.");
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    const take = () => (e.preventDefault(), e.stopPropagation());
    // The editor owns these shortcuts while it has focus, so an app-wide Cmd+K (a command palette) doesn't also fire.
    if (k === "k") take(), openLink();
    else if (k === "b" || k === "i" || k === "e") take(), mark(k === "b" ? "bold" : k === "i" ? "italic" : "code");
    else if (k === "z") take(), travel(e.shiftKey ? "redo" : "undo");
    else if (k === "y") take(), travel("redo");
  };

  const labelId = `${id}-label`;
  return (
    <div className={cx("sui-richtext", className)}>
      <div className="sui-richtext-label" id={labelId}>
        {label}
      </div>
      <div className="sui-richtext-box" data-disabled={disabled ? "" : undefined}>
        {/* The mouse must not move focus out of the text, or the selection to format is lost. */}
        <div className="sui-richtext-toolbar" role="toolbar" aria-label="Formatting" aria-controls={`${id}-editor`} onMouseDown={(e) => e.preventDefault()}>
          <ToggleGroup
            multiple
            aria-label="Text style"
            value={marks}
            onValueChange={(next) => {
              const toggled = [...next.filter((x) => !marks.includes(x)), ...marks.filter((x) => !next.includes(x))];
              toggled.forEach((c) => mark(c as MarkName));
            }}
            items={[
              { value: "bold", label: <strong aria-hidden="true">B</strong>, "aria-label": "Bold" },
              { value: "italic", label: <em aria-hidden="true">I</em>, "aria-label": "Italic" },
              { value: "code", label: <CodeIcon />, "aria-label": "Code" },
            ]}
          />
          <ToggleGroup
            aria-label="Block"
            value={list.length ? [] : [block]}
            onValueChange={(next) => next[0] && blockTo(next[0] as BlockType)}
            items={[
              { value: "p", label: "Text" },
              { value: "h2", label: "H2", "aria-label": "H2, heading 2" },
              { value: "h3", label: "H3", "aria-label": "H3, heading 3" },
            ]}
          />
          <ToggleGroup
            deselectable
            aria-label="List"
            value={list}
            onValueChange={(next) => {
              const target = next[0] ?? list[0];
              if (target) blockTo(target as BlockType);
            }}
            items={[
              { value: "ul", label: <ListIcon />, "aria-label": "Bulleted list" },
              { value: "ol", label: <ListNumberedIcon />, "aria-label": "Numbered list" },
            ]}
          />
          <Button variant="ghost" size="sm" iconOnly onClick={openLink} aria-label="Link" aria-keyshortcuts="Control+K Meta+K" aria-expanded={linking}>
            <LinkIcon />
          </Button>
        </div>
        <hr className="sui-richtext-separator" />
        <div
          ref={editor}
          id={`${id}-editor`}
          className="sui-richtext-editor"
          contentEditable={!disabled}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-labelledby={labelId}
          aria-disabled={disabled || undefined}
          data-placeholder={placeholder}
          onKeyDown={onKey}
          onPaste={(e) => {
            // Pasted HTML is read through the model, which keeps only what it knows; plain text becomes paragraphs.
            e.preventDefault();
            const html = e.clipboardData.getData("text/html");
            const text = e.clipboardData.getData("text/plain");
            const sel = readSel();
            if (sel) state.current = { ...state.current, sel };
            const frag = html ? fromHtml(html) : textDoc(text);
            commit(insertDoc(state.current, frag.length ? frag : emptyDoc()), "paste");
          }}
        />
        {linking && (
          <div className="sui-richtext-linkbar">
            <div style={{ flex: "1 1 200px" }}>
              <TextField
                id={`${id}-href`}
                label="Link address"
                value={href}
                invalid={!!linkError}
                error={linkError || undefined}
                onChange={(e) => setHref(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    applyLink();
                  } else if (e.key === "Escape") {
                    setLinking(false);
                    refocus();
                  }
                }}
              />
            </div>
            <Button size="sm" onClick={applyLink}>
              Apply
            </Button>
            <Button size="sm" variant="secondary" onClick={removeLink}>
              Remove link
            </Button>
          </div>
        )}
      </div>
      <div className="sui-richtext-status" role="status">
        {announce}
      </div>
    </div>
  );
}
