"use client";

/**
 * The rich text editor's document model, with no DOM and no React, so it can be tested on its own.
 *
 * A document is a list of blocks: paragraphs, two heading levels and list items (bulleted or numbered; neighboring
 * items of one kind form one list). A block holds runs of text, each with its marks: bold, italic, code and a link.
 * Every edit is a pure function from a document and a selection to a new document and selection, so undo is a stack
 * of snapshots and the HTML out is always written from the model: the same document gives the same HTML, and only
 * the elements and the link schemes the model knows can appear in it.
 */

export interface Marks {
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  /** An http, https or mailto address. */
  link?: string;
}
export type MarkName = "bold" | "italic" | "code";

export interface Run {
  text: string;
  marks: Marks;
}

export type BlockType = "p" | "h2" | "h3" | "ul" | "ol";

export interface Block {
  type: BlockType;
  runs: Run[];
}

export type Doc = Block[];

/** A place in the text: a block, and a character offset inside it. */
export interface Pos {
  block: number;
  offset: number;
}

export interface Sel {
  anchor: Pos;
  focus: Pos;
}

export interface State {
  doc: Doc;
  sel: Sel;
}

/* ------------------------------------------------------------------ basics ------------------------------------------ */

/** Only web and mail links survive; javascript:, data: and the rest are dropped. */
export function safeHref(href: string | null | undefined): string | null {
  if (!href) return null;
  const h = href.trim();
  return /^(https?:\/\/|mailto:)/i.test(h) ? h : null;
}

const sameMarks = (a: Marks, b: Marks) => !!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.code === !!b.code && (a.link ?? "") === (b.link ?? "");

/** Marks with false and empty values left out, so equal marks compare and print the same. */
const clean = (m: Marks): Marks => ({ ...(m.bold ? { bold: true } : null), ...(m.italic ? { italic: true } : null), ...(m.code ? { code: true } : null), ...(m.link ? { link: m.link } : null) });

/** Joins neighboring runs with the same marks and drops empty runs. */
export function normalizeRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    if (!r.text) continue;
    const last = out[out.length - 1];
    if (last && sameMarks(last.marks, r.marks)) last.text += r.text;
    else out.push({ text: r.text, marks: clean(r.marks) });
  }
  return out;
}

export const blockText = (b: Block) => b.runs.map((r) => r.text).join("");
export const blockLength = (b: Block) => b.runs.reduce((n, r) => n + r.text.length, 0);
export const emptyDoc = (): Doc => [{ type: "p", runs: [] }];
export const caret = (block: number, offset: number): Sel => ({ anchor: { block, offset }, focus: { block, offset } });
export const isCollapsed = (s: Sel) => s.anchor.block === s.focus.block && s.anchor.offset === s.focus.offset;
const cmp = (a: Pos, b: Pos) => a.block - b.block || a.offset - b.offset;

/** The selection's two ends in document order. */
export function ordered(s: Sel): [Pos, Pos] {
  return cmp(s.anchor, s.focus) <= 0 ? [s.anchor, s.focus] : [s.focus, s.anchor];
}

/** Splits runs at a character offset. */
function cut(runs: Run[], offset: number): [Run[], Run[]] {
  const left: Run[] = [];
  const right: Run[] = [];
  let at = 0;
  for (const r of runs) {
    const end = at + r.text.length;
    if (end <= offset) left.push(r);
    else if (at >= offset) right.push(r);
    else {
      left.push({ text: r.text.slice(0, offset - at), marks: r.marks });
      right.push({ text: r.text.slice(offset - at), marks: r.marks });
    }
    at = end;
  }
  return [left, right];
}

/** The runs between two offsets of one block. */
const slice = (runs: Run[], from: number, to: number) => cut(cut(runs, to)[0], from)[1];

/** The marks a character typed at a position takes: those of the character before it, else after it. */
export function marksAt(doc: Doc, pos: Pos): Marks {
  const b = doc[pos.block];
  if (!b) return {};
  let at = 0;
  let after: Marks | null = null;
  for (const r of b.runs) {
    const end = at + r.text.length;
    if (pos.offset > at && pos.offset <= end) {
      // A link does not grow from its end: typing after it is plain text, as in every editor.
      const m = { ...r.marks };
      if (pos.offset === end) delete m.link;
      return m;
    }
    if (after === null && pos.offset <= at) after = r.marks;
    at = end;
  }
  if (after) {
    const m = { ...after };
    delete m.link;
    return m;
  }
  return {};
}

/* ------------------------------------------------------------------ edits ------------------------------------------- */

/** Removes the selected text, joining the end blocks; the first block keeps its type. */
export function deleteSelection({ doc, sel }: State): State {
  if (isCollapsed(sel)) return { doc, sel };
  const [a, b] = ordered(sel);
  const first = doc[a.block]!;
  const last = doc[b.block]!;
  const joined: Block = { type: first.type, runs: normalizeRuns([...cut(first.runs, a.offset)[0], ...cut(last.runs, b.offset)[1]]) };
  return { doc: [...doc.slice(0, a.block), joined, ...doc.slice(b.block + 1)], sel: caret(a.block, a.offset) };
}

/** Types text over the selection, with the given marks (default: those of the character before). */
export function insertText(state: State, text: string, marks?: Marks): State {
  const clean0 = text.replace(/\r\n?|\n/g, " ");
  if (!clean0) return deleteSelection(state);
  const { doc, sel } = deleteSelection(state);
  const at = sel.focus;
  const m = marks ?? marksAt(doc, at);
  const b = doc[at.block]!;
  const [l, r] = cut(b.runs, at.offset);
  const next = { ...b, runs: normalizeRuns([...l, { text: clean0, marks: m }, ...r]) };
  return { doc: doc.map((x, i) => (i === at.block ? next : x)), sel: caret(at.block, at.offset + clean0.length) };
}

/**
 * Enter: splits the block at the caret. A heading's second half is a paragraph; an empty list item leaves the list
 * instead, becoming a paragraph.
 */
export function splitBlock(state: State): State {
  const { doc, sel } = deleteSelection(state);
  const at = sel.focus;
  const b = doc[at.block]!;
  if ((b.type === "ul" || b.type === "ol") && blockLength(b) === 0) return setBlockType({ doc, sel }, "p");
  const [l, r] = cut(b.runs, at.offset);
  const nextType: BlockType = b.type === "h2" || b.type === "h3" ? (r.length ? b.type : "p") : b.type;
  const parts: Block[] = [
    { type: b.type, runs: normalizeRuns(l) },
    { type: nextType, runs: normalizeRuns(r) },
  ];
  return { doc: [...doc.slice(0, at.block), ...parts, ...doc.slice(at.block + 1)], sel: caret(at.block + 1, 0) };
}

/** Backspace: deletes the selection, or the character before the caret; at a block's start it joins it to the one before, and a list item becomes a paragraph first. */
export function deleteBackward(state: State): State {
  if (!isCollapsed(state.sel)) return deleteSelection(state);
  const { doc, sel } = state;
  const at = sel.focus;
  const b = doc[at.block]!;
  if (at.offset > 0) {
    // One user-perceived character: a surrogate pair or a combining sequence goes whole.
    const text = blockText(b);
    const before = text.slice(0, at.offset);
    const chars = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(before)];
    const len = chars.length ? chars[chars.length - 1]!.segment.length : 1;
    return deleteSelection({ doc, sel: { anchor: { block: at.block, offset: at.offset - len }, focus: at } });
  }
  if (b.type !== "p") return setBlockType(state, "p");
  if (at.block === 0) return state;
  const prev = doc[at.block - 1]!;
  return deleteSelection({ doc, sel: { anchor: { block: at.block - 1, offset: blockLength(prev) }, focus: at } });
}

/** Delete: the character after the caret, or the next block joined to this one. */
export function deleteForward(state: State): State {
  if (!isCollapsed(state.sel)) return deleteSelection(state);
  const { doc, sel } = state;
  const at = sel.focus;
  const b = doc[at.block]!;
  const len = blockLength(b);
  if (at.offset < len) {
    const after = blockText(b).slice(at.offset);
    const first = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(after)][0];
    return deleteSelection({ doc, sel: { anchor: at, focus: { block: at.block, offset: at.offset + (first?.segment.length ?? 1) } } });
  }
  if (at.block === doc.length - 1) return state;
  return deleteSelection({ doc, sel: { anchor: at, focus: { block: at.block + 1, offset: 0 } } });
}

/** Whether every selected character has the mark; at a caret, whether typing would. */
export function hasMark(state: State, mark: MarkName | "link"): boolean {
  const { doc, sel } = state;
  if (isCollapsed(sel)) return !!marksAt(doc, sel.focus)[mark];
  const [a, b] = ordered(sel);
  let any = false;
  for (let i = a.block; i <= b.block; i++) {
    const blk = doc[i]!;
    const runs = slice(blk.runs, i === a.block ? a.offset : 0, i === b.block ? b.offset : blockLength(blk));
    for (const r of runs) {
      any = true;
      if (!r.marks[mark]) return false;
    }
  }
  return any;
}

/** Applies a change to the marks of the selected characters. */
function mapMarks(state: State, change: (m: Marks) => Marks): State {
  const { doc, sel } = state;
  if (isCollapsed(sel)) return state;
  const [a, b] = ordered(sel);
  const next = doc.map((blk, i) => {
    if (i < a.block || i > b.block) return blk;
    const from = i === a.block ? a.offset : 0;
    const to = i === b.block ? b.offset : blockLength(blk);
    const [head, rest] = cut(blk.runs, from);
    const [mid, tail] = cut(rest, to - from);
    return { ...blk, runs: normalizeRuns([...head, ...mid.map((r) => ({ text: r.text, marks: change(r.marks) })), ...tail]) };
  });
  return { doc: next, sel };
}

/** Bold, italic or code on the selection: off if every character has it, on otherwise. */
export function toggleMark(state: State, mark: MarkName): State {
  const on = !hasMark(state, mark);
  return mapMarks(state, (m) => ({ ...m, [mark]: on }));
}

/** The link around a caret or under a selection: its address and where it runs in its block. */
export function linkAt(state: State): { href: string; block: number; from: number; to: number } | null {
  const [a] = ordered(state.sel);
  const b = state.doc[a.block];
  if (!b) return null;
  let at = 0;
  const spans: { href: string; from: number; to: number }[] = [];
  for (const r of b.runs) {
    const end = at + r.text.length;
    const last = spans[spans.length - 1];
    if (r.marks.link) last && last.href === r.marks.link && last.to === at ? (last.to = end) : spans.push({ href: r.marks.link, from: at, to: end });
    at = end;
  }
  const hit = spans.find((s) => a.offset >= s.from && a.offset <= s.to && (a.offset < s.to || a.offset > s.from));
  return hit ? { ...hit, block: a.block } : null;
}

/**
 * Links the selection to an address, or with a caret inside a link, changes that link's address. With a caret
 * elsewhere it inserts the address as linked text. Unsafe addresses do nothing; null removes the link.
 */
export function setLink(state: State, href: string | null): State {
  const url = href === null ? null : safeHref(href);
  if (href !== null && !url) return state;
  let target = state;
  if (isCollapsed(state.sel)) {
    const around = linkAt(state);
    if (around) target = { doc: state.doc, sel: { anchor: { block: around.block, offset: around.from }, focus: { block: around.block, offset: around.to } } };
    else if (url) return insertText(state, url, { ...marksAt(state.doc, state.sel.focus), link: url });
    else return state;
  }
  const done = mapMarks(target, (m) => ({ ...m, link: url ?? undefined }));
  return { doc: done.doc, sel: state.sel };
}

/** Sets the type of every block the selection touches. Choosing the list the blocks already are turns them back into paragraphs. */
export function setBlockType(state: State, type: BlockType): State {
  const [a, b] = ordered(state.sel);
  const all = state.doc.slice(a.block, b.block + 1).every((x) => x.type === type);
  const to: BlockType = all && (type === "ul" || type === "ol") ? "p" : type;
  return { doc: state.doc.map((blk, i) => (i >= a.block && i <= b.block ? { ...blk, type: to } : blk)), sel: state.sel };
}

/** Puts a document (pasted, say) in place of the selection. */
export function insertDoc(state: State, frag: Doc): State {
  const blocks = frag.filter((b, i) => i === 0 || i === frag.length - 1 || blockLength(b) > 0 || b.type !== "p");
  if (blocks.length === 0) return deleteSelection(state);
  const { doc, sel } = deleteSelection(state);
  const at = sel.focus;
  const host = doc[at.block]!;
  const [l, r] = cut(host.runs, at.offset);
  if (blocks.length === 1) {
    const add = blocks[0]!.runs;
    const runs = normalizeRuns([...l, ...add, ...r]);
    const n = add.reduce((s, x) => s + x.text.length, 0);
    return { doc: doc.map((x, i) => (i === at.block ? { ...host, runs } : x)), sel: caret(at.block, at.offset + n) };
  }
  const first = blocks[0]!;
  const last = blocks[blocks.length - 1]!;
  const head: Block = { type: blockLength(host) === 0 ? first.type : host.type, runs: normalizeRuns([...l, ...first.runs]) };
  const tail: Block = { type: last.type, runs: normalizeRuns([...last.runs, ...r]) };
  const middle = blocks.slice(1, -1);
  const lastLen = blockLength(last);
  return {
    doc: [...doc.slice(0, at.block), head, ...middle, tail, ...doc.slice(at.block + 1)],
    sel: caret(at.block + blocks.length - 1, lastLen),
  };
}

/* ------------------------------------------------------------------ HTML out ---------------------------------------- */

const escapeText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttr = (s: string) => escapeText(s).replace(/"/g, "&quot;");

/** One run's HTML, with its marks nested in a fixed order (a, strong, em, code), so the output never varies. */
function runHtml(r: Run) {
  let h = escapeText(r.text);
  if (r.marks.code) h = `<code>${h}</code>`;
  if (r.marks.italic) h = `<em>${h}</em>`;
  if (r.marks.bold) h = `<strong>${h}</strong>`;
  return h;
}

/** A block's inline HTML; neighboring runs in one link share one <a>. */
function inlineHtml(b: Block) {
  let out = "";
  let i = 0;
  while (i < b.runs.length) {
    const href = b.runs[i]!.marks.link;
    if (!href) {
      out += runHtml(b.runs[i]!);
      i++;
      continue;
    }
    let inner = "";
    while (i < b.runs.length && b.runs[i]!.marks.link === href) inner += runHtml(b.runs[i++]!);
    out += `<a href="${escapeAttr(href)}">${inner}</a>`;
  }
  return out;
}

/**
 * The document as HTML: p, h2, h3, ul and ol with li, strong, em, code and a. Empty paragraphs are left out, so an
 * empty editor gives "". Options: `keepEmpty` keeps empty blocks (as <br>) for the editor's own view.
 */
export function toHtml(doc: Doc, opts: { keepEmpty?: boolean } = {}): string {
  let out = "";
  let i = 0;
  while (i < doc.length) {
    const b = doc[i]!;
    if (b.type === "ul" || b.type === "ol") {
      let items = "";
      while (i < doc.length && doc[i]!.type === b.type) {
        const inner = inlineHtml(doc[i]!);
        items += `<li>${inner || (opts.keepEmpty ? "<br>" : "")}</li>`;
        i++;
      }
      out += `<${b.type}>${items}</${b.type}>`;
      continue;
    }
    const inner = inlineHtml(b);
    if (inner || opts.keepEmpty) out += `<${b.type}>${inner || "<br>"}</${b.type}>`;
    i++;
  }
  return out;
}

/* ------------------------------------------------------------------ HTML in ----------------------------------------- */

/** A tree node as both the HTML reader and a live DOM give it. */
export type TreeNode = string | { tag: string; href?: string | null; children: TreeNode[] };

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", "#39": "'" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*|#39);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return entities[e.toLowerCase()] ?? m;
  });

const voids = new Set(["br", "hr", "img", "input", "meta", "link", "col", "wbr", "source"]);
const dropped = new Set(["script", "style", "template", "iframe", "object", "svg", "math", "head", "title", "noscript", "textarea"]);

/**
 * Reads HTML into a tree with a small tolerant tokenizer: enough for the editor's own output and for HTML that has
 * been through a browser (paste). Comments are skipped; script, style and the like are dropped with their contents.
 */
export function parseTree(html: string): TreeNode[] {
  const root: { tag: string; href?: string | null; children: TreeNode[] } = { tag: "#root", children: [] };
  const stack = [root];
  // Tags may carry a namespace (Word's <o:p>); doctypes and processing instructions are skipped like comments.
  const re = /<!--[\s\S]*?-->|<![^>]*>|<\?[^>]*>|<\/?([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>|([^<]+)|</g;
  let m: RegExpExecArray | null;
  let skip: string | null = null;
  while ((m = re.exec(html))) {
    const [all, name, attrs, text] = m;
    const top = stack[stack.length - 1]!;
    if (all.startsWith("<!") || all.startsWith("<?")) continue;
    if (name) {
      const tag = name.toLowerCase();
      const closing = all[1] === "/";
      if (skip) {
        if (closing && tag === skip) skip = null;
        continue;
      }
      if (closing) {
        const at = stack.map((n) => n.tag).lastIndexOf(tag);
        if (at > 0) stack.length = at;
        continue;
      }
      if (dropped.has(tag)) {
        if (!/\/\s*$/.test(attrs ?? "")) skip = tag;
        continue;
      }
      const hrefMatch = /\bhref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs ?? "");
      const node = { tag, href: hrefMatch ? decode(hrefMatch[2] ?? hrefMatch[3] ?? hrefMatch[4] ?? "") : null, children: [] as TreeNode[] };
      top.children.push(node);
      if (!voids.has(tag) && !/\/\s*$/.test(attrs ?? "")) stack.push(node);
    } else if (!skip) top.children.push(decode(text ?? all));
  }
  return root.children;
}

const blockTags: Record<string, BlockType> = { p: "p", div: "p", h1: "h2", h2: "h2", h3: "h3", h4: "h3", h5: "h3", h6: "h3", blockquote: "p", pre: "p", section: "p", article: "p", header: "p", footer: "p" };
const markTags: Record<string, MarkName> = { strong: "bold", b: "bold", em: "italic", i: "italic", code: "code", kbd: "code", samp: "code", tt: "code" };

/**
 * A tree as a document: block elements become blocks (h1 and h4-h6 the nearest heading; li a list item of its list's
 * kind), strong/b, em/i and code mark text, a with a safe href links it, and everything else gives only its text.
 * Whitespace runs collapse as HTML's do.
 */
export function treeToDoc(nodes: TreeNode[], opts: { preserveSpace?: boolean } = {}): Doc {
  const keep = !!opts.preserveSpace;
  const doc: Doc = [];
  let current: Block | null = null;
  const open = (type: BlockType) => {
    current = { type, runs: [] };
    doc.push(current);
    return current;
  };
  const close = () => (current = null);
  const walk = (list: TreeNode[], marks: Marks, listType: "ul" | "ol" | null) => {
    for (const n of list) {
      if (typeof n === "string") {
        // The editor's own text keeps its spaces (it is shown pre-wrapped); other HTML collapses them as a page would.
        const text = keep ? n.replace(/[\r\n]+/g, "") : n.replace(/[\t\n\r ]+/g, " ");
        if (!text || (!keep && !text.trim() && !current)) continue;
        (current ?? open(listType ?? "p")).runs.push({ text, marks });
        continue;
      }
      if (n.tag === "br") {
        // A line break ends the block: the model has no soft breaks.
        if (current) close();
        continue;
      }
      if (n.tag === "ul" || n.tag === "ol") {
        close();
        walk(n.children, marks, n.tag);
        close();
        continue;
      }
      if (n.tag === "li") {
        close();
        open(listType ?? "ul");
        walk(n.children, marks, listType ?? "ul");
        close();
        continue;
      }
      const bt = blockTags[n.tag];
      if (bt) {
        // A paragraph straight inside a list item is that item, not a second one.
        const host = current as Block | null;
        if (host && host.runs.length === 0) host.type = listType ?? bt;
        else (close(), open(listType ?? bt));
        walk(n.children, marks, listType);
        close();
        continue;
      }
      const mk = markTags[n.tag];
      if (mk) walk(n.children, { ...marks, [mk]: true }, listType);
      else if (n.tag === "a") {
        const href = safeHref(n.href);
        walk(n.children, href ? { ...marks, link: href } : marks, listType);
      } else walk(n.children, marks, listType);
    }
  };
  walk(nodes, {}, null);
  // Trim the spaces HTML layout would not show at the edges of each block.
  const out = doc
    .map((b) => {
      const runs = normalizeRuns(b.runs);
      if (runs.length && !keep) {
        runs[0] = { ...runs[0]!, text: runs[0]!.text.replace(/^ +/, "") };
        const l = runs.length - 1;
        runs[l] = { ...runs[l]!, text: runs[l]!.text.replace(/ +$/, "") };
      }
      return { type: b.type, runs: normalizeRuns(runs) };
    })
    .filter((b) => b.runs.length > 0 || b.type !== "p");
  return out.length ? out : emptyDoc();
}

export const fromHtml = (html: string): Doc => treeToDoc(parseTree(html));

/** Sanitized HTML: any HTML through the model and back. Only the model's elements and safe links come out. */
export const sanitizeHtml = (html: string): string => toHtml(fromHtml(html));

/* ------------------------------------------------------------------ history ----------------------------------------- */

export interface History {
  past: State[];
  future: State[];
  /** The kind and time of the last entry, so a run of typing undoes as one step. */
  last: { kind: string; at: number } | null;
}

export const emptyHistory = (): History => ({ past: [], future: [], last: null });

/**
 * Records the state before an edit. Typing within a second of the last keystroke of the same kind joins its step;
 * every other edit is a step of its own. At most 200 steps are kept.
 */
export function record(h: History, before: State, kind: string, now: number): History {
  const join = kind === "type" && h.last?.kind === "type" && now - h.last.at < 1000 && h.past.length > 0;
  const past = join ? h.past : [...h.past, before].slice(-200);
  return { past, future: [], last: { kind, at: now } };
}

export function undo(h: History, current: State): { history: History; state: State } | null {
  const prev = h.past[h.past.length - 1];
  if (!prev) return null;
  return { history: { past: h.past.slice(0, -1), future: [current, ...h.future], last: null }, state: prev };
}

export function redo(h: History, current: State): { history: History; state: State } | null {
  const next = h.future[0];
  if (!next) return null;
  return { history: { past: [...h.past, current], future: h.future.slice(1), last: null }, state: next };
}
