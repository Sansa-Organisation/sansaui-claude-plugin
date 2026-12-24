"use client";

const focusable = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The first visible focusable element after `el` in document order, outside it. */
export function nextFocusable(el: HTMLElement): HTMLElement | null {
  for (const candidate of Array.from(document.querySelectorAll<HTMLElement>(focusable))) {
    if (el.contains(candidate)) continue;
    if (el.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING && candidate.offsetParent !== null) return candidate;
  }
  return null;
}

/** Before `el` disappears: if focus is inside it, move focus on rather than drop it to the page. */
export function handOffFocus(el: HTMLElement | null) {
  if (el && el.contains(document.activeElement)) nextFocusable(el)?.focus();
}

/**
 * For an action that may remove the control that started it, such as deleting its row. Call it before the action; call
 * what it returns once the control is gone. If focus was lost, it lands as close by as possible: the next control in
 * the nearest surviving container, or else the one before. Focus the person has already moved is left alone.
 */
export function focusAfterRemoval(el: HTMLElement): () => void {
  const around: HTMLElement[] = [];
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    around.push(p);
    if (p.matches("main, [role=main], [role=dialog], [role=alertdialog]")) break;
  }
  const outer = around.at(-1);
  const all = outer ? Array.from(outer.querySelectorAll<HTMLElement>(focusable)).filter((c) => c !== el && !el.contains(c)) : [];
  const after = all.filter((c) => el.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING);
  const before = all.filter((c) => el.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_PRECEDING).reverse();
  return () => {
    if (document.activeElement && document.activeElement !== document.body) return;
    for (const box of around) {
      if (!box.isConnected) continue;
      const near = (c: HTMLElement) => box.contains(c) && c.offsetParent !== null;
      const next = after.find(near) ?? before.find(near);
      if (next) return next.focus();
    }
  };
}
