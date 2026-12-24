"use client";

import { Button } from "../../button";
import { MoneyInput } from "../../moneyinput";
import { Select } from "../../select";
import { useReducedMotion } from "../../swap";
import { useToast, useUndoToast } from "../../toast";
import { type PointerEvent, useMemo, useRef, useState } from "react";
import { Icon } from "../kit/icons";
import { Skip } from "../kit/site";
import "./page.css";

/* All money is whole cents, so nothing is lost between two envelopes. */
interface Envelope { id: string; name: string; put: number; spent: number }
interface Bill { id: string; day: number; name: string; from: string; cost: number }
interface Move { id: number; from: string; to: string; cents: number; when: string }

const envelopes: Envelope[] = [
  { id: "food", name: "Groceries", put: 62000, spent: 43100 },
  { id: "kids", name: "Ida & Nils", put: 18000, spent: 9600 },
  { id: "out", name: "Eating out", put: 14000, spent: 13200 },
  { id: "travel", name: "Bus & train", put: 16000, spent: 11800 },
  { id: "home", name: "House", put: 15000, spent: 3500 },
  { id: "gifts", name: "Presents", put: 18000, spent: 17400 },
  { id: "fun", name: "Just for us", put: 14000, spent: 4000 },
  { id: "rain", name: "Rainy day", put: 20000, spent: 0 },
];
const coming: Bill[] = [
  { id: "boots", day: 23, name: "Winter boots, Ida", from: "kids", cost: 7500 },
  { id: "feast", day: 24, name: "Christmas dinner", from: "food", cost: 14000 },
  { id: "gran", day: 26, name: "Lunch with Grandma", from: "out", cost: 6000 },
  { id: "nils", day: 28, name: "Nils turns seven", from: "gifts", cost: 2500 },
  { id: "train", day: 31, name: "Train to Aunt Lotte", from: "travel", cost: 5800 },
];
const earlier: Move[] = [{ id: 0, from: "fun", to: "gifts", cents: 4000, when: "3 December" }];
const TODAY = 22, LAST = 31;
const weekday = (d: number) => new Date(2026, 11, d).toLocaleDateString("en-GB", { weekday: "short" });
const euro = (cents: number) => `€${(cents / 100).toLocaleString("en-IE", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
const nameOf = (id: string) => envelopes.find((e) => e.id === id)!.name;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** The notes a bank would hand you for an amount, largest first. Coins stay in the drawing's bottom. */
const kinds = [{ of: 50, paper: "#f0b377", ink: "#5f2f05" }, { of: 20, paper: "#9dbfe0", ink: "#15365a" }, { of: 10, paper: "#e59a93", ink: "#5d1712" }, { of: 5, paper: "#c5cbc4", ink: "#2f3830" }];
function notesFor(cents: number) {
  let left = Math.floor(Math.max(0, cents) / 100);
  return kinds.flatMap((k) => {
    const n = Math.floor(left / k.of);
    left -= n * k.of;
    return Array.from({ length: n }, () => k);
  });
}

function Paper({ cents }: { cents: number }) {
  const notes = notesFor(cents);
  return (
    <svg className="paper" viewBox="0 0 300 236" aria-hidden="true">
      <path className="flap" d="M8 100 L138 20 Q150 12 162 20 L292 100 V160 H8 Z" />
      {notes.map((k, i) => {
        const back = notes.length - 1 - i;
        return (
          <g key={i} transform={`translate(${62 + (i % 2 ? 5 : -4)} ${68 - back * Math.min(11, 52 / notes.length)}) rotate(${((i * 37) % 7) - 3} 88 40)`}>
            <rect width="176" height="88" rx="4" fill={k.paper} stroke={k.ink} strokeOpacity="0.35" />
            <rect x="6" y="6" width="164" height="76" rx="2" fill="none" stroke={k.ink} strokeOpacity="0.3" />
            {!back && <text x="13" y="24" fill={k.ink} fontSize="17" fontWeight="700">{k.of}</text>}
            <circle cx="120" cy="40" r="22" fill={k.ink} fillOpacity="0.14" />
          </g>
        );
      })}
      <path className="pocket" d="M8 100 Q8 96 12 98 L142 142 Q150 145 158 142 L288 98 Q292 96 292 100 V222 Q292 230 284 230 H16 Q8 230 8 222 Z" />
      <path className="fold" d="M8 98 L142 142 Q150 145 158 142 L292 98" />
    </svg>
  );
}

export default function HouseholdBudget() {
  const toast = useToast(), undoToast = useUndoToast(), still = useReducedMotion();
  const [moves, setMoves] = useState(earlier);
  const [paid, setPaid] = useState<string[]>([]);
  const [from, setFrom] = useState("rain"), [to, setTo] = useState("out");
  const [amount, setAmount] = useState<number | null>(52);
  const [half, setHalf] = useState(false); // one envelope tapped, waiting for the second
  const [drag, setDrag] = useState<{ from: string; over: string | null; x: number; y: number } | null>(null);
  const press = useRef<{ id: string; x: number; y: number } | null>(null), dragged = useRef(false);
  const list = useRef<HTMLUListElement>(null);

  const state = useMemo(() => {
    const of = Object.fromEntries(envelopes.map((e) => [e.id, e.put + sum(moves.filter((m) => m.to === e.id).map((m) => m.cents)) - sum(moves.filter((m) => m.from === e.id).map((m) => m.cents))]));
    const left = Object.fromEntries(envelopes.map((e) => [e.id, of[e.id]! - e.spent - sum(coming.filter((b) => paid.includes(b.id) && b.from === e.id).map((b) => b.cost))]));
    const need = Object.fromEntries(envelopes.map((e) => [e.id, sum(coming.filter((b) => !paid.includes(b.id) && b.from === e.id).map((b) => b.cost))]));
    return { of, left, need, free: sum(Object.values(left)) - sum(Object.values(need)) };
  }, [moves, paid]);
  const { of, left, need, free } = state;
  const short = (id: string) => Math.max(0, need[id]! - left[id]!);
  const thin = envelopes.filter((e) => short(e.id) > 0);
  const cents = Math.round((amount ?? 0) * 100);
  const most = Math.max(0, left[from]!);
  const ok = cents > 0 && cents <= most && from !== to;
  const spare = (id: string) => left[id]! - need[id]!;

  /** A pair of envelopes, with the amount that would settle the second one. */
  const pair = (a: string, b: string) => {
    setFrom(a);
    setTo(b);
    setHalf(false);
    const wants = short(b) || 2000;
    setAmount(Math.min(wants, Math.max(0, left[a]!)) / 100);
  };
  const tap = (id: string) => {
    if (dragged.current) return;
    if (half && id !== from) return pair(from, id);
    setFrom(id);
    if (id === to) setTo(envelopes.find((e) => e.id !== id && short(e.id) > 0)?.id ?? envelopes.find((e) => e.id !== id)!.id);
    setHalf(!half);
  };
  const helpFor = (id: string) => {
    const giver = [...envelopes].filter((e) => e.id !== id).sort((a, b) => spare(b.id) - spare(a.id))[0]!;
    pair(giver.id, id);
  };

  /** A note crosses the table from one envelope to the other. */
  const fly = (a: string, b: string) => {
    const box = (id: string) => list.current?.querySelector(`[data-id="${id}"]`)?.getBoundingClientRect();
    const start = box(a), end = box(b);
    if (still || !start || !end || !list.current) return;
    const home = list.current.getBoundingClientRect();
    const note = document.createElement("span");
    note.className = "flying";
    note.setAttribute("aria-hidden", "true");
    list.current.append(note);
    const place = (r: DOMRect, lift: number) => `translate(${r.left - home.left + r.width / 2 - 60}px, ${r.top - home.top + lift}px)`;
    note.animate([{ transform: `${place(start, 30)} rotate(-4deg)` }, { transform: `${place(end, -30)} rotate(6deg)`, offset: 0.75 }, { transform: `${place(end, 40)} rotate(0deg)`, opacity: 0.4 }], { duration: 620, easing: "cubic-bezier(0.3, 0.1, 0.2, 1)" }).finished.finally(() => note.remove());
  };
  const move = () => {
    if (!ok) return;
    const m: Move = { id: Date.now(), from, to, cents, when: "Today" };
    setMoves((all) => [...all, m]);
    fly(from, to);
    const next = thin.find((e) => e.id !== to && e.id !== from);
    if (next) {
      setTo(next.id);
      setAmount(Math.min(short(next.id), left[from]! - cents) / 100);
    }
    undoToast({ title: `${euro(cents)} moved into ${nameOf(to)}`, onUndo: () => setMoves((all) => all.filter((x) => x.id !== m.id)) });
  };

  const overAt = (e: PointerEvent) => document.elementsFromPoint(e.clientX, e.clientY).map((n) => n.closest<HTMLElement>("[data-id]")?.dataset.id).find(Boolean) ?? null;
  const down = (id: string) => (e: PointerEvent) => {
    dragged.current = false;
    if (e.pointerType !== "touch" && e.button === 0) press.current = { id, x: e.clientX, y: e.clientY };
  };
  const onMove = (e: PointerEvent) => {
    const p = press.current;
    if (!p || (!drag && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6)) return;
    if (!drag) (e.currentTarget as Element).setPointerCapture(e.pointerId);
    dragged.current = true;
    const home = list.current!.getBoundingClientRect(), over = overAt(e);
    setDrag({ from: p.id, over: over === p.id ? null : over, x: e.clientX - home.left, y: e.clientY - home.top });
  };
  const up = () => {
    if (drag?.over) pair(drag.from, drag.over);
    press.current = null;
    setDrag(null);
  };

  const known = coming.length - paid.length;
  const running: Record<string, number> = { ...left };
  const calendar = coming.map((b) => {
    if (paid.includes(b.id)) return { ...b, gap: 0, done: true };
    const gap = Math.max(0, b.cost - Math.max(0, running[b.from]!));
    running[b.from]! -= b.cost;
    return { ...b, gap, done: false };
  });

  return (
    <>
      <Skip />
      <main id="main">
        <header className="say">
          <h1>December can still take <span className="sum">{euro(free)}</span></h1>
          <p>
            {free > 0 ? `About ${euro(Math.floor(free / (LAST - TODAY + 1) / 100) * 100)} a day until New Year's Eve` : "Nothing is left over"}
            {known ? `, with the ${known === 1 ? "one thing" : `${["", "", "two", "three", "four", "five"][known]} things`} you know about already counted. ` : ", and everything you planned is paid. "}
            {thin.length ? <strong>{thin.map((e) => e.name).join(" and ")} {thin.length > 1 ? "are" : "is"} too thin for what's coming.</strong> : <strong>Every envelope covers what's coming.</strong>}
          </p>
        </header>

        <section className="coming" aria-labelledby="coming">
          <h2 id="coming">Still to come</h2>
          <ol className="month">
            {Array.from({ length: LAST - TODAY + 1 }, (_, i) => TODAY + i).map((d) => {
              const b = calendar.find((x) => x.day === d);
              return (
                <li key={d} data-has={!!b || undefined}>
                  <span className="day">{weekday(d)} <b>{d}</b></span>
                  {b && (
                    <div className="bill" data-short={b.gap > 0 || undefined} data-done={b.done || undefined}>
                      <h3>{b.name}</h3>
                      <p>{euro(b.cost)} from {nameOf(b.from)}</p>
                      {b.gap > 0 ? (
                        <Button size="sm" variant="secondary" aria-label={`${euro(b.gap)} short, find it for ${b.name}`} onClick={() => helpFor(b.from)}>{euro(b.gap)} short</Button>
                      ) : (
                        <Button size="sm" variant="ghost" disabled={b.done} aria-label={b.done ? `Paid, ${b.name}` : `Pay it, ${b.name}`} onClick={() => { setPaid((p) => [...p, b.id]); toast.add({ title: `${b.name}: ${euro(b.cost)} out of ${nameOf(b.from)}`, type: "success" }); }}>{b.done ? <><Icon name="check" size={16} />Paid</> : "Pay it"}</Button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <section className="table" aria-labelledby="move">
          <div className="in">
            <h2 id="move">Move money between envelopes</h2>
            <form className="slip" onSubmit={(e) => { e.preventDefault(); move(); }}>
              <span>Take</span>
              <MoneyInput aria-label="Amount" currency="EUR" locale="en-IE" value={amount} onValueChange={setAmount} className="amount" />
              <span>out of</span>
              <Select aria-label="From" className="pick" value={from} onValueChange={(v) => v && (v === to ? pair(v, from) : setFrom(v))} items={envelopes.map((e) => ({ value: e.id, label: e.name }))} />
              <span>and put it in</span>
              <Select aria-label="Into" className="pick" value={to} onValueChange={(v) => v && (v === from ? pair(to, v) : setTo(v))} items={envelopes.map((e) => ({ value: e.id, label: e.name }))} />
              <Button type="submit" disabled={!ok}>Move it</Button>
            </form>
            <p className="after" aria-live="polite">
              {half ? `${nameOf(from)} is picked. Now tap the envelope the money goes into.` : cents > most ? `${nameOf(from)} only has ${euro(most)}.` : !cents ? "Drag from one envelope to another, or tap the two." : `That leaves ${euro(left[from]! - cents)} in ${nameOf(from)}${left[from]! - cents < need[from]! ? `, but ${euro(need[from]!)} of it is spoken for` : ""}. ${nameOf(to)} would hold ${euro(left[to]! + cents)}.`}
            </p>

            <ul className="envelopes" ref={list} onPointerMove={onMove} onPointerUp={up} onPointerCancel={up} data-dragging={!!drag || undefined}>
              {envelopes.map((e) => {
                const role = drag ? (drag.from === e.id ? "from" : drag.over === e.id ? "to" : undefined) : e.id === from ? "from" : !half && e.id === to ? "to" : undefined;
                return (
                  <li key={e.id} data-id={e.id} data-role={role}>
                    <button type="button" aria-pressed={!!role} onPointerDown={down(e.id)} onClick={() => tap(e.id)}>
                      <Paper cents={left[e.id]!} />
                      <span className="face">
                        <span className="hand">{e.name}</span>
                        <span className="left"><b>{euro(left[e.id]!)}</b> of {euro(of[e.id]!)}</span>
                        <span className="need" data-short={short(e.id) > 0 || undefined}>{short(e.id) ? `${euro(short(e.id))} short` : need[e.id] ? `${euro(need[e.id]!)} spoken for` : "All free"}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
              {drag && <li className="ghost" aria-hidden="true" style={{ transform: `translate(${drag.x - 60}px, ${drag.y - 30}px) rotate(-4deg)` }} />}
            </ul>
          </div>
        </section>

        <section className="log" aria-labelledby="log">
          <h2 id="log">Moved this month</h2>
          <ul>
            {[...moves].reverse().map((m) => (
              <li key={m.id}>
                <span className="when">{m.when}</span>
                <span>{euro(m.cents)} from {nameOf(m.from)} to {nameOf(m.to)}</span>
                {m.id !== 0 && <Button size="sm" variant="ghost" aria-label={`Put back ${euro(m.cents)} from ${nameOf(m.to)}`} onClick={() => setMoves((all) => all.filter((x) => x.id !== m.id))}>Put back</Button>}
              </li>
            ))}
          </ul>
          <p>Rent, power, insurance and the car, €2,380, were paid on the 1st. The other €1,770 of our €4,150 went into these envelopes.</p>
        </section>
      </main>
      <footer>Mara and Tobi's kitchen table, 22 December 2026. A sample with a made-up family.</footer>
    </>
  );
}
