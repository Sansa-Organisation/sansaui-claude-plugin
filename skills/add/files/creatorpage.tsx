"use client";

import { type CSSProperties, type ReactNode, useId } from "react";
import { Badge } from "./badge";
import { cx } from "./lib";
import { type CreatorNumber, dotColumns, readNumber } from "./creatorpage-model";
import { Link } from "./link";
import { useDir, useLocale } from "./provider";
import { useToday } from "./reader-clock";

const TALL = 8, STEP = 6;

function Columns({ history, label, rtl }: { history: number[]; label: string; rtl: boolean }) {
  const n = history.length, w = n * STEP;
  return (
    <svg className="sui-creatorpage-dots" viewBox={`0 0 ${w} ${TALL * STEP}`} width={w} height={TALL * STEP} role="img" aria-label={label}>
      {dotColumns(history, TALL).map((k, i) => (
        <g key={i} className="sui-creatorpage-column" data-active={i === n - 1 ? "" : undefined}>
          {Array.from({ length: k }, (_, j) => <circle key={j} cx={(rtl ? n - 1 - i : i) * STEP + STEP / 2} cy={(TALL - j) * STEP - STEP / 2} r={1.9} />)}
        </g>
      ))}
    </svg>
  );
}

export interface CreatorNumbersProps {
  /** Each number, with where it was counted, when it was read and how it got here. */
  numbers: CreatorNumber[];
  /** The day to count from, as "2027-01-15". Default the reader's own today. */
  today?: string;
  locale?: string;
  className?: string;
}

/** Numbers that say what they count, where, over which days, when they were read and how they got here. */
export function CreatorNumbers({ numbers, today: given, locale: own, className }: CreatorNumbersProps) {
  const locale = useLocale(own), rtl = useDir() === "rtl", { today } = useToday(given, () => numbers.map((n) => n.on));
  return (
    <ul className={cx("sui-creatorpage-numbers", className)} role="list">
      {numbers.map((n) => {
        const r = readNumber(n, today, locale), h = n.history ?? [], write = (value: number) => readNumber({ ...n, value }, today, locale).value;
        return (
          <li key={`${n.where} ${n.name}`} className="sui-creatorpage-number">
            <div className="sui-creatorpage-top">
              <bdi className="sui-creatorpage-value">{r.value}</bdi>
              {h.length > 1 && <Columns history={h} rtl={rtl} label={`${h.length} values, from ${write(h[0]!)} to ${write(h[h.length - 1]!)}`} />}
            </div>
            <p className="sui-creatorpage-name">{n.name}, {n.where}</p>
            {n.over && <p className="sui-creatorpage-text">{n.over}</p>}
            {r.period && <p className="sui-creatorpage-text">{r.period}</p>}
            <p className="sui-creatorpage-note">{r.source}</p>
            {r.old && <Badge tone="warning"><bdi>{r.old}</bdi></Badge>}
          </li>
        );
      })}
    </ul>
  );
}

export interface CreatorRate {
  name: string;
  /** What is in it. */
  words?: ReactNode;
  /** Leave out for "On request". */
  price?: number;
  currency?: string;
  /** The price is where it starts. */
  from?: boolean;
}

export interface CreatorPageProps {
  name: string;
  /** What they make, in a line or two. */
  words: ReactNode;
  /** Across the top: a picture, a film or an art piece. */
  art?: ReactNode;
  /** The shape of the art. Default "3 / 1", and squarer on a phone. */
  ratio?: string;
  /** Where else they are. */
  links?: { name: string; href: string }[];
  /** The one thing to do: write a mail, send a brief. */
  action?: ReactNode;
  /** When they have time: "Open for work from February". */
  open?: ReactNode;
  /** Each number, with where it was counted, when it was read and how it got here. */
  numbers?: CreatorNumber[];
  /** Films, to be played right here: one or more VideoPlayers, or a ClipRow. */
  films?: ReactNode;
  /** What it costs. Leave it out to say nothing about it. */
  rates?: CreatorRate[];
  /** Who they worked with, and what it was. */
  partners?: { name: string; words?: ReactNode; href?: string }[];
  /** More of the page, before the last line. */
  children?: ReactNode;
  /** A last line. */
  note?: ReactNode;
  /** The day to count from, as "2027-01-15". Default the reader's own today. */
  today?: string;
  locale?: string;
  labels?: Partial<typeof LABELS>;
  /** The level of the name. Default 1. */
  headingLevel?: 1 | 2;
  className?: string;
  style?: CSSProperties;
}
const LABELS = { numbers: "Numbers", films: "Films", rates: "Prices", partners: "Worked with", request: "On request", from: (price: string) => `From ${price}` };

/** A creator's own page, and the media kit in one: what they make, for whom, what it costs, and numbers that can be checked. */
export function CreatorPage({ name, words, art, ratio = "3 / 1", links = [], action, open, numbers = [], films, rates = [], partners = [], children, note, today, locale: own, labels, headingLevel = 1, className, style }: CreatorPageProps) {
  const id = useId(), locale = useLocale(own), say = { ...LABELS, ...labels }, H = `h${headingLevel}` as const, T = `h${headingLevel + 1}` as "h2" | "h3";
  const money = (r: CreatorRate) => {
    if (r.price === undefined) return say.request;
    const p = new Intl.NumberFormat(locale, { style: "currency", currency: r.currency ?? "USD", ...(Number.isInteger(r.price) && { minimumFractionDigits: 0, maximumFractionDigits: 0 }) }).format(r.price);
    return r.from ? say.from(p) : p;
  };
  const part = (key: string, title: string, body: ReactNode) => (
    <section className="sui-creatorpage-part" aria-labelledby={`${id}-${key}`}>
      <T id={`${id}-${key}`} className="sui-creatorpage-heading">{title}</T>
      <div className="sui-creatorpage-body">{body}</div>
    </section>
  );
  return (
    <article className={cx("sui-creatorpage", className)} aria-labelledby={id} style={style}>
      {art != null && <div className="sui-creatorpage-art" style={{ "--_ratio": ratio } as CSSProperties}>{art}</div>}
      <header className="sui-creatorpage-head">
        <div className="sui-creatorpage-who">
          <H id={id} className="sui-creatorpage-title">{name}</H>
          <p className="sui-creatorpage-words">{words}</p>
          {links.length > 0 && (
            <ul className="sui-creatorpage-links" role="list">
              {links.map((l) => <li key={l.href}><Link href={l.href}>{l.name}</Link></li>)}
            </ul>
          )}
        </div>
        {(action != null || open != null) && (
          <div className="sui-creatorpage-act">
            {action}
            {open != null && <p className="sui-creatorpage-note">{open}</p>}
          </div>
        )}
      </header>
      {numbers.length > 0 && part("numbers", say.numbers, <CreatorNumbers numbers={numbers} today={today} locale={locale} />)}
      {films != null && part("films", say.films, films)}
      {rates.length > 0 && part("rates", say.rates, (
        <dl className="sui-creatorpage-rates">
          {rates.map((r) => (
            <div key={r.name} className="sui-creatorpage-rate">
              <dt className="sui-creatorpage-for">
                <span className="sui-creatorpage-name">{r.name}</span>
                {r.words != null && <span className="sui-creatorpage-text">{r.words}</span>}
              </dt>
              <dd className="sui-creatorpage-price" data-limited={r.price === undefined ? "" : undefined}>{money(r)}</dd>
            </div>
          ))}
        </dl>
      ))}
      {partners.length > 0 && part("partners", say.partners, (
        <ul className="sui-creatorpage-partners" role="list">
          {partners.map((p) => (
            <li key={p.name} className="sui-creatorpage-partner">
              <span className="sui-creatorpage-name">{p.href ? <Link href={p.href}>{p.name}</Link> : p.name}</span>
              {p.words != null && <span className="sui-creatorpage-text">{p.words}</span>}
            </li>
          ))}
        </ul>
      ))}
      {children}
      {note != null && <p className="sui-creatorpage-note">{note}</p>}
    </article>
  );
}
