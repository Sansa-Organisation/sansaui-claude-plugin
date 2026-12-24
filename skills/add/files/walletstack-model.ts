"use client";

/** Where every card in the wallet is, at rest, while one is out and while one is dragged. Plain functions, no DOM. */

export interface WalletShape {
  /** Width of a card and its height, in pixels. */
  width: number;
  height: number;
  /** How much of each card shows above the next. */
  peek: number;
  /** Turn between the first card and the last, in degrees. */
  fan: number;
  /** Height of the details shown under a card that is out. */
  detail: number;
}

/** Space above the first card, between a card and its details, and how much of the pocket stays when it slides down. */
export const HEAD = 14, GAP = 16, LIP = 64;

/** The space between two cards when the wallet, tall enough for the details, has room to spare for them. */
export function roomyPeek(count: number, s: WalletShape): number {
  const spare = HEAD + s.height + GAP + s.detail + GAP - 84 - HEAD;
  return Math.round(Math.max(s.peek, Math.min(s.peek * 1.4, spare / Math.max(1, count - 1))));
}

/** Where a card is drawn: past its highest place it meets the wallet's edge softly, so a bounce never cuts it off. */
export const underEdge = (y: number) => (y < HEAD ? HEAD - 6 * Math.tanh((HEAD - y) / 6) : y);

export interface WalletFrame {
  /** Height of the whole wallet. The same whether or not a card is out, so the page never jumps. */
  height: number;
  /** Top of the pocket's front with every card in, and with one out. */
  pocket: number;
  pocketOpen: number;
}

export function walletFrame(count: number, s: WalletShape): WalletFrame {
  const stack = HEAD + Math.max(0, count - 1) * s.peek + Math.max(56, s.peek + 14);
  const height = Math.max(stack + LIP + 20, HEAD + s.height + GAP + s.detail + GAP + LIP);
  return { height, pocket: Math.max(stack, Math.min(HEAD + s.height * 0.72, height - LIP - 20)), pocketOpen: height - LIP };
}

export interface CardPose {
  x: number;
  y: number;
  turn: number;
}

/**
 * The pose of the card in `slot`. Tucked in, they stand in a small fan around a point far below. With one out, it
 * stands straight at the top and the others are down in the pocket with only their tops showing.
 */
export function cardPose(slot: number, count: number, open: number | null, s: WalletShape): CardPose {
  const frame = walletFrame(count, s), from = count > 1 ? slot / (count - 1) - 0.5 : 0;
  if (open === null) {
    const turn = from * s.fan;
    return { x: Math.tan((turn * Math.PI) / 180) * s.height * 0.6, y: HEAD + slot * s.peek, turn };
  }
  if (slot === open) return { x: 0, y: HEAD, turn: 0 };
  const rank = slot > open ? slot - 1 : slot, spread = Math.min(7, 26 / Math.max(1, count - 1));
  return { x: 0, y: frame.pocketOpen - 8 - (count - 2 - rank) * spread, turn: from * s.fan * 0.5 };
}

/** The slot a card dragged to `y` belongs in. */
export const slotAt = (y: number, count: number, s: WalletShape) => Math.max(0, Math.min(count - 1, Math.round((y - HEAD) / s.peek)));

/** The order with one card taken out and put in at another place. */
export function moveCard<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list], [card] = next.splice(from, 1);
  next.splice(to, 0, card!);
  return next;
}

/** Whether a card pulled down by `dy` at `speed` pixels a second goes back in. A flick is enough, and so is a slow third of its height. */
export const putsBack = (dy: number, speed: number, height: number) => dy + speed * 0.12 > height * 0.33;
