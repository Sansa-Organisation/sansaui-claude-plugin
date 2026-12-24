"use client";

import { Button } from "../../button";
import { Checkbox } from "../../checkbox";
import { ToggleGroup } from "../../segmented";
import { Textarea } from "../../textarea";
import { useToast } from "../../toast";
import { type CSSProperties, useState } from "react";
import { Icon } from "../kit/icons";
import { Skip } from "../kit/site";
import "./page.css";

/* ---------- the month ---------- */

type StepId = "new" | "grown" | "back" | "smaller" | "left";
type Plan = "Team" | "Business" | "Enterprise";
interface Account { name: string; plan: Plan; amount: number; what: string; did: string }

const opening: Record<Plan, number> = { Team: 61200, Business: 74700, Enterprise: 46500 };
const steps: { id: StepId; label: string; title: string; said: string; accounts: Account[] }[] = [
  {
    id: "new", label: "New", title: "New accounts",
    said: "Eight accounts signed. Kestrel closed after a four-month trial and pays yearly. Both larger deals came from the ferry operators' conference in October.",
    accounts: [
      { name: "Kestrel Logistics", plan: "Enterprise", amount: 4900, what: "140 drivers, paid yearly after a four-month trial", did: "signed" },
      { name: "Alder Dental Group", plan: "Business", amount: 2400, what: "Six practices on one rota", did: "signed" },
      { name: "Tilia Schools", plan: "Enterprise", amount: 2100, what: "Supply teachers in eleven schools", did: "signed" },
      { name: "North Quay Housing", plan: "Business", amount: 1950, what: "Repairs team, switched from a spreadsheet", did: "signed" },
      { name: "Pellworm Ferries", plan: "Business", amount: 1620, what: "Crew schedules for the winter timetable", did: "signed" },
      { name: "Studio Marrow", plan: "Team", amount: 480, what: "Signed up on the website", did: "signed" },
      { name: "Ovenbird Bakeries", plan: "Team", amount: 390, what: "Signed up on the website", did: "signed" },
      { name: "Hark Audio", plan: "Team", amount: 360, what: "Signed up on the website", did: "signed" },
    ],
  },
  {
    id: "grown", label: "Grown", title: "Accounts that grew",
    said: "Growth came from new sites, not from price. Meridian opened three clinics and moved their staff over in one week.",
    accounts: [
      { name: "Meridian Clinics", plan: "Enterprise", amount: 2700, what: "90 more seats for three new clinics", did: "opened three clinics" },
      { name: "Fable & Finch", plan: "Business", amount: 1250, what: "Moved from Team after passing 50 people", did: "moved up a plan" },
      { name: "Corvid Security", plan: "Business", amount: 1100, what: "44 seats for a stadium contract", did: "added 44 seats" },
      { name: "Lumen Cinemas", plan: "Business", amount: 900, what: "Added payroll export", did: "added payroll export" },
      { name: "Oda Architects", plan: "Team", amount: 480, what: "Second office", did: "opened a second office" },
      { name: "Brack Water", plan: "Team", amount: 420, what: "14 seats for the night crew", did: "added 14 seats" },
    ],
  },
  {
    id: "back", label: "Returned", title: "Accounts that came back",
    said: "Both had paused over the summer and said so when they left.",
    accounts: [
      { name: "Pomona Cider", plan: "Business", amount: 960, what: "Paused since July, back for the pressing season", did: "came back" },
      { name: "Halden Rowing Club", plan: "Team", amount: 340, what: "Winter training started", did: "came back" },
    ],
  },
  {
    id: "smaller", label: "Shrunk", title: "Accounts that shrank",
    said: "",
    accounts: [
      { name: "Bexmoor Council", plan: "Enterprise", amount: -2200, what: "From 180 seats to 110 after the budget round", did: "cut 70 seats" },
      { name: "Quill & Post", plan: "Business", amount: -980, what: "Closed two of five sorting rooms", did: "closed two sites" },
      { name: "Sorrel Catering", plan: "Team", amount: -420, what: "Fewer staff after the wedding season", did: "cut seats" },
      { name: "Vester Print", plan: "Team", amount: -300, what: "Dropped payroll export", did: "dropped payroll export" },
    ],
  },
  {
    id: "left", label: "Left", title: "Accounts that left",
    said: "",
    accounts: [
      { name: "Tarn Freight", plan: "Enterprise", amount: -5400, what: "Bought by a group that runs its own scheduling tool", did: "left" },
      { name: "Marlow Vets", plan: "Business", amount: -1700, what: "Wanted on-call rotas, which we don't have", did: "left" },
      { name: "Lundby Theatre", plan: "Business", amount: -1150, what: "Wanted on-call rotas, which we don't have", did: "left" },
      { name: "Nine Mills Yoga", plan: "Team", amount: -390, what: "Closed the business", did: "left" },
      { name: "Bolt & Bramble", plan: "Team", amount: -310, what: "No reason given", did: "left" },
      { name: "Copper Lane Cafés", plan: "Team", amount: -250, what: "Card expired, three reminders", did: "left" },
    ],
  },
];
const plans = ["All plans", "Team", "Business", "Enterprise"] as const;
const usd = (n: number) => `$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
const signed = (n: number) => `${n < 0 ? "−" : "+"}${usd(n)}`;
const add = (all: Account[]) => all.reduce((n, a) => n + a.amount, 0);
const list = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

export default function RevenueReview() {
  const toast = useToast();
  const [plan, setPlan] = useState<(typeof plans)[number]>("All plans");
  const [open, setOpen] = useState<StepId>("left");
  const [aside, setAside] = useState<string[]>([]);
  const [over, setOver] = useState<string | null>(null);
  const [said, setSaid] = useState<Record<StepId, string>>(() => Object.fromEntries(steps.map((s) => [s.id, s.said])) as Record<StepId, string>);
  const [ready, setReady] = useState<StepId[]>(["new", "grown", "back"]);

  const inPlan = (a: Account) => plan === "All plans" || a.plan === plan;
  const counted = (a: Account) => inPlan(a) && !aside.includes(a.name);
  const start = plan === "All plans" ? 182400 : opening[plan];

  // Walk the bridge: each step starts where the one before it ended. The axis comes from the full month, so setting an
  // account aside moves the bars and not the scale.
  const walk = (keep: (a: Account) => boolean) => {
    let level = start;
    return steps.map((s) => {
      const accounts = s.accounts.filter(keep).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
      const from = level;
      level += add(accounts);
      return { ...s, accounts, from, to: level, sum: level - from };
    });
  };
  const bridge = walk(counted);
  const end = bridge.at(-1)!.to;
  const levels = [start, ...walk(inPlan).map((s) => s.to)];
  const spread = Math.max(...levels) - Math.min(...levels);
  const low = Math.floor((Math.min(...levels) - spread * 0.45) / 1000) * 1000;
  const high = Math.max(...levels) + spread * 0.12;
  const at = (n: number) => ((n - low) / (high - low)) * 100;
  const place = (a: number, b: number) => ({ "--lo": `${at(Math.min(a, b))}%`, "--size": `${at(Math.max(a, b)) - at(Math.min(a, b))}%`, "--end": `${at(b)}%`, "--top": `${at(Math.max(a, b))}%` }) as CSSProperties;

  const step = bridge.find((s) => s.id === open)!;
  const shown = steps.find((s) => s.id === open)!.accounts.filter(inPlan);
  const sumOf = (id: StepId) => bridge.find((s) => s.id === id)!.sum;
  const top = steps.flatMap((s) => s.accounts).filter(counted).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 3);
  const away = aside.filter((name) => steps.some((s) => s.accounts.some((a) => a.name === name && inPlan(a))));
  const share = (n: number) => (Math.abs(n) / start) * 100;
  const lost = Math.round(share(sumOf("left"))), cut = Math.round(share(sumOf("smaller"))), more = Math.round(share(sumOf("grown")));
  const after = [...steps, ...steps].slice(steps.findIndex((s) => s.id === open) + 1).slice(0, steps.length - 1);
  const next = after.find((s) => !ready.includes(s.id)) ?? after[0]!; // the next step nobody has explained yet
  const explained = ready.includes(open);

  return (
    <div id="top">
      <Skip />
      <header className="bar k-wrap">
        <a className="k-brand" href="#top"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 18V8a6 6 0 0 1 6-6h10v5H9a2 2 0 0 0-2 2v1h8v5H7v3z" fill="currentColor" /></svg>Fernpost</a>
        <span className="doc">Revenue review, December 2026</span>
        <div className="end">
          <span className="count">{ready.length} of {steps.length} steps explained</span>
          <Button size="sm" disabled={ready.length < steps.length} onClick={() => toast.add({ title: "Review sent to the board", description: "Five people will get it as a page and a PDF.", type: "success" })}>Send to the board</Button>
        </div>
      </header>

      <main id="main" className="k-wrap">
        <div className="opening">
          <h1 aria-live="polite">
            {away.length ? <>Without {away.length > 2 ? `${away.length} accounts` : list(away)}, December would have closed at <b>{usd(end)}</b>.</> : <>{plan === "All plans" ? "December" : `${plan} plans`} closed at <b>{usd(end)}</b> a month, {end >= start ? "up" : "down"} {usd(end - start)} on November.</>}
          </h1>
          <p className="k-lead">{top.length ? `The biggest ${top.length === 1 ? "move" : "moves"}: ${list(top.map((a) => `${a.name} ${a.did} (${signed(a.amount).replace("−", "−\u2060")})`))}.` : "Nothing moved."}</p>
        </div>

        <section className="bridge" aria-labelledby="bridge">
          <div className="bridge-top">
            <h2 id="bridge">From November to December</h2>
            <ToggleGroup aria-label="Plan" value={[plan]} onValueChange={([v]) => setPlan(v as typeof plan)} items={plans.map((p) => ({ value: p, label: p }))} />
          </div>
          <ol className="span">
            <li className="total" style={{ ...place(low, start), "--end": `${at(start)}%` } as CSSProperties}>
              <span className="plot"><span className="amount">{usd(start)}</span><span className="bar-fill" /></span>
              <span className="label">November</span>
            </li>
            {bridge.map((s) => (
              <li key={s.id} style={place(s.from, s.to)} data-down={s.id === "smaller" || s.id === "left" || undefined}>
                <button type="button" aria-pressed={s.id === open} aria-controls="accounts" onClick={() => setOpen(s.id)}>
                  <span className="plot">
                    <span className="amount">{s.sum === 0 ? "$0" : signed(s.sum)}</span>
                    <span className="bar-fill">{s.accounts.map((a) => <span key={a.name} data-over={a.name === over || undefined} style={{ flexGrow: Math.abs(a.amount) }} />)}</span>
                  </span>
                  <span className="label">{s.label}{ready.includes(s.id) && <><Icon name="check" size={16} /><span className="sr">, explained</span></>}</span>
                </button>
              </li>
            ))}
            <li className="total" style={{ ...place(low, end), "--end": `${at(end)}%` } as CSSProperties}>
              <span className="plot"><span className="amount">{usd(end)}</span><span className="bar-fill" /></span>
              <span className="label">December</span>
            </li>
          </ol>
          <p className="k-small">Monthly recurring revenue. The scale starts at {usd(low)}, so read the steps, not the height of the two gray bars. Each line inside a step is one account.</p>
        </section>

        <div className="behind">
          <section id="accounts" aria-labelledby="step">
            <div className="step-top">
              <h2 id="step">{step.title}</h2>
              <p className="step-sum" data-down={step.sum < 0 || undefined}>{step.sum === 0 ? "$0" : signed(step.sum)}</p>
            </div>
            {shown.length ? (
              <ul className="accounts">
                {shown.map((a) => (
                  <li key={a.name} data-aside={aside.includes(a.name) || undefined} onPointerEnter={() => setOver(a.name)} onPointerLeave={() => setOver(null)}>
                    <Checkbox aria-label={`Count ${a.name}`} checked={!aside.includes(a.name)} onCheckedChange={(on) => setAside((all) => (on ? all.filter((n) => n !== a.name) : [...all, a.name]))} />
                    <span className="who">{a.name}</span>
                    <span className="what">{a.what}</span>
                    <span className="plan">{a.plan}</span>
                    <span className="much">{signed(a.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="none">No {plan} accounts in this step.</p>}
            <div className="k-row under">
              <p className="k-small">{away.length ? `${away.length} set aside. The bridge and the sentence above leave ${away.length === 1 ? "it" : "them"} out.` : "Untick an account to see the month without it."}</p>
              {aside.length > 0 && <Button size="sm" variant="secondary" onClick={() => setAside([])}>Count them all</Button>}
            </div>
          </section>

          <section className="say" aria-labelledby="say">
            <h2 id="say">What we tell the board</h2>
            <Textarea aria-label={`Explanation of ${step.title.toLowerCase()}`} placeholder={open === "left" ? "Why did six accounts leave, and which of them could we have kept?" : "Why did they shrink, and will they grow back?"} minRows={5} maxRows={9} maxLength={400} value={said[open]} onValueChange={(v) => { setSaid((s) => ({ ...s, [open]: v })); if (!v.trim()) setReady((r) => r.filter((x) => x !== open)); }} />
            <div className="k-row">
              <Button variant="secondary" disabled={!said[open].trim()} onClick={() => setReady((r) => (explained ? r.filter((x) => x !== open) : [...r, open]))}>{explained ? "Open it again" : "Mark as explained"}</Button>
              <Button variant="ghost" onClick={() => setOpen(next.id)}>Next: {next.label.toLowerCase()}<Icon name="arrow" size={18} /></Button>
            </div>
          </section>
        </div>

        <section className="hundred" aria-labelledby="hundred">
          <div className="squares" aria-hidden="true">
            <div className="ten">{Array.from({ length: 100 }, (_, i) => <i key={i} data-is={i >= 100 - lost ? "left" : i >= 100 - lost - cut ? "cut" : "kept"} />)}</div>
            <div className="ten extra">{Array.from({ length: more }, (_, i) => <i key={i} data-is="more" />)}</div>
          </div>
          <div className="hundred-text">
            <h2 id="hundred">Of every $100 our customers paid in November</h2>
            <dl>
              <div><dt><i data-is="kept" />Stayed as it was</dt><dd>${(100 - share(sumOf("left")) - share(sumOf("smaller"))).toFixed(2)}</dd></div>
              <div><dt><i data-is="cut" />Went when accounts shrank</dt><dd>${share(sumOf("smaller")).toFixed(2)}</dd></div>
              <div><dt><i data-is="left" />Went when accounts left</dt><dd>${share(sumOf("left")).toFixed(2)}</dd></div>
              <div><dt><i data-is="more" />Came on top, from accounts that grew</dt><dd>${share(sumOf("grown")).toFixed(2)}</dd></div>
            </dl>
            <p className="k-text">So the same customers paid ${(100 - share(sumOf("left")) - share(sumOf("smaller")) + share(sumOf("grown"))).toFixed(2)} in December. New and returned accounts did the rest.</p>
          </div>
        </section>
        <p className="k-small foot">Fernpost is a sample company, and so are its customers.</p>
      </main>
    </div>
  );
}
