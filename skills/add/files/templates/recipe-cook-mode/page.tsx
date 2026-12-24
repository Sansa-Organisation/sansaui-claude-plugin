"use client";

import { Button } from "../../button";
import { QuantityStepper } from "../../quantity";
import { ToggleGroup } from "../../segmented";
import { Switch } from "../../switch";
import { useToast } from "../../toast";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../kit/icons";
import { Skip } from "../kit/site";
import "./page.css";

/* Amounts are for four. `round` is the smallest step that makes sense in a kitchen. */
interface Amount { what: string; n?: number; unit?: string; round?: number }
type Ring = "chicken" | "saffron" | "rice" | "berries";
interface Step { name: string; say: string; tip?: string; uses: Amount[]; timer?: { ring: Ring; doing: string; minutes: number } }
const steps: Step[] = [
  { name: "Soak the rice", say: "Rinse the rice until the water runs clear, then leave it in cold salted water.", tip: "Five rinses is normal. The water will never be perfectly clear.", uses: [{ what: "basmati rice", n: 320, unit: "g", round: 10 }, { what: "salt", n: 1, unit: "tbsp", round: 0.5 }], timer: { ring: "rice", doing: "Soaking", minutes: 30 } },
  { name: "Wake the saffron", say: "Grind the saffron with the sugar and pour hot water over it.", tip: "Hot, not boiling. It should smell like honey and hay.", uses: [{ what: "saffron", n: 0.5, unit: "tsp", round: 0.25 }, { what: "sugar, for the saffron", n: 0.5, unit: "tsp", round: 0.25 }, { what: "hot water", n: 4, unit: "tbsp", round: 0.5 }], timer: { ring: "saffron", doing: "Steeping", minutes: 10 } },
  { name: "Brown the chicken", say: "Lay the chicken in the hot pan, skin down, and don't touch it.", tip: "It lets go of the pan by itself when it's ready to turn.", uses: [{ what: "chicken legs", n: 4, round: 1 }, { what: "onions, sliced", n: 2, round: 0.5 }, { what: "oil", n: 2, unit: "tbsp", round: 0.5 }], timer: { ring: "chicken", doing: "Browning", minutes: 6 } },
  { name: "Simmer", say: "Turn the chicken, add the stock and half the saffron, and put the lid on.", tip: "Small bubbles, not big ones.", uses: [{ what: "chicken stock", n: 300, unit: "ml", round: 10 }, { what: "half the saffron water" }], timer: { ring: "chicken", doing: "Simmering", minutes: 45 } },
  { name: "Boil the rice", say: "Drain the rice and boil it hard in plenty of salted water.", tip: "Bite a grain: soft outside, firm in the middle. Then drain it at once.", uses: [{ what: "water", n: 2, unit: "liters", round: 0.5 }, { what: "salt", n: 2, unit: "tbsp", round: 0.5 }], timer: { ring: "rice", doing: "Boiling", minutes: 6 } },
  { name: "Build the crust", say: "Mix the yogurt with a cup of rice, press it into the buttered pot, and pile the rest on top.", tip: "Poke five holes to the bottom with a spoon handle, so the steam gets out.", uses: [{ what: "yogurt", n: 3, unit: "tbsp", round: 0.5 }, { what: "butter", n: 50, unit: "g", round: 5 }] },
  { name: "Steam", say: "Wrap the lid in a towel, close the pot and turn the heat to low.", tip: "Don't look. Listen: a quiet crackle means the crust is forming.", uses: [{ what: "a clean kitchen towel" }], timer: { ring: "rice", doing: "Steaming", minutes: 40 } },
  { name: "Warm the barberries", say: "Melt the butter, then stir in the barberries and sugar until they puff up.", tip: "They burn in seconds. Stay with them.", uses: [{ what: "barberries", n: 40, unit: "g", round: 5 }, { what: "butter", n: 20, unit: "g", round: 5 }, { what: "sugar", n: 1, unit: "tbsp", round: 0.5 }], timer: { ring: "berries", doing: "Warming", minutes: 2 } },
  { name: "Turn it out", say: "Put a plate on the pot, hold your breath and turn it over.", tip: "If the crust sticks, stand the pot in cold water for a minute.", uses: [{ what: "the other half of the saffron water" }, { what: "the barberries, on top" }] },
];
const rings: { id: Ring; name: string; size: number }[] = [{ id: "chicken", name: "Chicken", size: 1 }, { id: "saffron", name: "Saffron", size: 0.74 }, { id: "rice", name: "Rice", size: 1 }, { id: "berries", name: "Barberries", size: 0.74 }];

const parts: Record<string, string> = { "0.25": "¼", "0.5": "½", "0.75": "¾" };
/** For this many guests, rounded to what a spoon or a scale can do. */
const scaled = ({ n = 0, round = 1 }: Amount, guests: number) => Math.max(round, Math.round((n * guests) / 4 / round) * round);
function amount({ n, unit, round = 1 }: Amount, guests: number) {
  if (n === undefined) return "";
  const v = scaled({ what: "", n, round }, guests);
  const whole = Math.floor(v), rest = parts[String(v - whole)];
  const number = rest ? `${whole || ""}${rest}` : v.toLocaleString("en-US");
  return `${number}${unit ? ` ${v <= 1 && unit === "liters" ? "liter" : unit}` : ""}`;
}
/** Everything to buy, once each: the salt for soaking and the salt for boiling come out of the same box. */
function shopping(guests: number) {
  const list: Amount[] = [];
  for (const u of steps.flatMap((s) => s.uses)) {
    if (!u.n) continue;
    const had = list.find((x) => x.what === u.what && x.unit === u.unit);
    if (had) had.n! += scaled(u, guests);
    else list.push({ ...u, n: scaled(u, guests) });
  }
  return list;
}
/** The part of a burner's ring that is still to go, clockwise from the top. */
function arc(part: number) {
  const a = Math.min(0.9999, part) * Math.PI * 2;
  return `M60 4A56 56 0 ${a > Math.PI ? 1 : 0} 1 ${(60 + Math.sin(a) * 56).toFixed(2)} ${(60 - Math.cos(a) * 56).toFixed(2)}`;
}
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

interface Timer { doing: string; total: number; left: number; running: boolean }
type Timers = Partial<Record<Ring, Timer>>;

/** What is in each pan, seen from above. */
function Pan({ ring }: { ring: Ring }) {
  if (ring === "chicken") return <g><path d="M86 86l25 25" stroke="#3a4049" strokeWidth="9" strokeLinecap="round" /><circle cx="60" cy="60" r="38" fill="#2c3138" /><circle cx="60" cy="60" r="33" fill="#d8961f" /><path d="M42 50c4-10 18-11 21-3 2 6-4 9-9 11-6 3-14 0-12-8zM66 68c4-9 17-9 20-1 2 6-4 9-9 11-6 2-13-2-11-10zM44 76c2-8 13-10 17-3 3 6-2 9-7 10s-11-1-10-7z" fill="#9a4f16" stroke="#6e360d" strokeWidth="1.5" /><path d="M70 44c5-3 9 0 10 4M36 66c0 5 3 7 6 8" fill="none" stroke="#f6d27a" strokeWidth="2.5" strokeLinecap="round" /></g>;
  if (ring === "rice") return <g><path d="M16 60h12M92 60h12" stroke="#8a929b" strokeWidth="9" strokeLinecap="round" /><circle cx="60" cy="60" r="38" fill="#a7aeb6" /><circle cx="60" cy="60" r="33" fill="#f7f0dd" /><g stroke="#cdbf98" strokeWidth="2.4" strokeLinecap="round">{Array.from({ length: 30 }, (_, i) => { const a = i * 2.4, r = 5 + Math.sqrt(i) * 4.6; const x = 60 + Math.cos(a) * r, y = 60 + Math.sin(a) * r; return <path key={i} d={`M${x} ${y}l${Math.cos(i * 1.7) * 4} ${Math.sin(i * 1.7) * 4}`} />; })}</g></g>;
  if (ring === "saffron") return <g><circle cx="60" cy="60" r="30" fill="#efe9df" /><circle cx="60" cy="60" r="24" fill="#d9560f" /><g stroke="#8f1f06" strokeWidth="2" strokeLinecap="round" fill="none"><path d="M48 52l9 4M66 48l4 9M54 70l10-3M72 66l3 6M50 62l5 2" /></g></g>;
  return <g><path d="M82 82l28 28" stroke="#3a4049" strokeWidth="8" strokeLinecap="round" /><circle cx="60" cy="60" r="31" fill="#2c3138" /><circle cx="60" cy="60" r="26" fill="#e8b64c" /><g fill="#a3142b">{[[50, 50], [62, 46], [72, 54], [48, 62], [59, 58], [70, 66], [56, 70], [64, 75], [44, 55], [66, 60]].map(([x, y]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="4.2" ry="3" />)}</g></g>;
}

export default function RecipeCookMode() {
  const toast = useToast();
  const [mode, setMode] = useState("cook");
  const [guests, setGuests] = useState(6);
  const [at, setAt] = useState(4);
  const [timers, setTimers] = useState<Timers>({
    chicken: { doing: "Simmering", total: 45 * 60, left: 31 * 60 + 20, running: true },
    saffron: { doing: "Steeping", total: 10 * 60, left: 0, running: false },
  });
  const [awake, setAwake] = useState(false);
  const lock = useRef<WakeLockSentinel | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[at]!;
  const running = Object.values(timers).filter((t) => t.running).length;

  useEffect(() => {
    if (!running) return;
    const tick = window.setInterval(() => {
      setTimers((all) => Object.fromEntries(Object.entries(all).map(([k, t]) => [k, t.running ? { ...t, left: Math.max(0, t.left - 1), running: t.left > 1 } : t])));
    }, 1000);
    return () => clearInterval(tick);
  }, [running]);

  // Say it once when a timer runs out.
  const before = useRef(timers);
  useEffect(() => {
    for (const r of rings) {
      const was = before.current[r.id], now = timers[r.id];
      if (was?.running && now && now.left === 0) toast.add({ title: `${r.name} is done`, description: `${now.doing} for ${now.total / 60} minutes.`, priority: "high", timeout: 0 });
    }
    before.current = timers;
  }, [timers, toast]);

  useEffect(() => () => void lock.current?.release(), []);
  const keepAwake = async (on: boolean) => {
    setAwake(on);
    try {
      if (on) lock.current = await navigator.wakeLock.request("screen");
      else await lock.current?.release();
    } catch {
      setAwake(false);
      toast.add({ title: "This browser can't keep the screen on", type: "warning" });
    }
  };

  const go = (n: number) => { setAt(Math.min(steps.length - 1, Math.max(0, n))); heading.current?.focus({ preventScroll: true }); };
  const set = (ring: Ring, t?: Timer) => setTimers((all) => { const { [ring]: _, ...rest } = all; return t ? { ...rest, [ring]: t } : rest; });
  const begin = (t: NonNullable<Step["timer"]>) => set(t.ring, { doing: t.doing, total: t.minutes * 60, left: t.minutes * 60, running: true });
  const mine = step.timer && timers[step.timer.ring]?.doing === step.timer.doing ? timers[step.timer.ring] : undefined;

  return (
    <div className="kitchen">
      <Skip />
      <header className="top">
        <h1>Saffron chicken and crusted rice</h1>
        <div className="guests">
          <span aria-hidden="true">Guests</span>
          <QuantityStepper label="guest" value={guests} min={1} max={12} onValueChange={setGuests} announce={(n) => `Amounts for ${n}`} />
        </div>
        <label className="awake"><Switch checked={awake} onCheckedChange={keepAwake} />Keep screen on</label>
        <ToggleGroup aria-label="View" value={[mode]} onValueChange={([v]) => setMode(v!)} items={[{ value: "read", label: "Read" }, { value: "cook", label: "Cook" }]} />
      </header>

      {mode === "read" ? (
        <main id="main" className="read">
          <section aria-labelledby="shop">
            <h2 id="shop">For {guests} {guests === 1 ? "guest" : "guests"}</h2>
            <ul className="amounts">{shopping(guests).map((u) => <li key={`${u.what}-${u.unit}`}><b>{amount(u, 4)}</b><span>{u.what}</span></li>)}</ul>
          </section>
          <section aria-labelledby="how">
            <h2 id="how">Two hours, half of it waiting</h2>
            <ol className="whole">{steps.map((s, i) => <li key={s.name}><h3>{i + 1}. {s.name}</h3><p>{s.say} {s.tip}</p></li>)}</ol>
            <Button size="lg" onClick={() => { setMode("cook"); setAt(0); }}>Start cooking</Button>
          </section>
        </main>
      ) : (
        <main id="main" className="cook">
          <section className="now" aria-labelledby="step">
            <p className="place">Step {at + 1} of {steps.length}</p>
            <h2 id="step" ref={heading} tabIndex={-1}>{step.say}</h2>
            <ul className="amounts" aria-label="For this step">{step.uses.map((u) => <li key={u.what}>{u.n ? <b>{amount(u, guests)}</b> : null}<span>{u.what}</span></li>)}</ul>
            <p className="tip">{step.tip}{step.timer?.ring === "chicken" && guests > 5 ? " For this many, use two pans." : ""}</p>
            <div className="acts">
              <Button size="lg" variant="secondary" disabled={!at} onClick={() => go(at - 1)}><Icon name="back" size={22} />Back</Button>
              {step.timer && !mine ? (
                <Button size="lg" onClick={() => begin(step.timer!)}><Icon name="clock" size={22} />Start {step.timer.minutes} minutes</Button>
              ) : at < steps.length - 1 ? (
                <Button size="lg" onClick={() => go(at + 1)}>Next step<Icon name="arrow" size={22} /></Button>
              ) : (
                <Button size="lg" onClick={() => toast.add({ title: "Enjoy it while it's hot", description: "Leftover crust fries well the next morning.", type: "success" })}><Icon name="fork" size={22} />Dinner's ready</Button>
              )}
              {step.timer && !mine && at < steps.length - 1 && <Button size="lg" variant="ghost" onClick={() => go(at + 1)}>Skip</Button>}
            </div>
          </section>

          <section className="hob" aria-labelledby="hob">
            <h2 id="hob" className="sr">Timers on the stove</h2>
            <ul>
              {rings.map((r) => {
                const t = timers[r.id];
                const next = steps.findIndex((s, i) => i >= at && s.timer?.ring === r.id);
                const due = !mine && step.timer?.ring === r.id ? step.timer : undefined;
                const state = due && (!t || t.left === 0) ? "due" : !t ? "idle" : t.left === 0 ? "done" : t.running ? "on" : "paused";
                return (
                  <li key={r.id} data-state={state}>
                    <button type="button" className="burner" disabled={!t && !due} onClick={() => state === "due" ? begin(due!) : t && (t.left === 0 ? set(r.id) : set(r.id, { ...t, running: !t.running }))} aria-label={state === "due" ? `Start ${due!.minutes} minutes for the ${r.name.toLowerCase()}` : !t ? `${r.name}, no timer` : t.left === 0 ? `${r.name} is done, clear the timer` : `${t.running ? "Pause" : "Go on with"} ${r.name.toLowerCase()}, ${clock(t.left)} left`}>
                      <svg viewBox="0 0 120 120" aria-hidden="true">
                        <circle className="coil" cx="60" cy="60" r="56" /><circle className="coil" cx="60" cy="60" r="47" />
                        <g style={{ transform: `scale(${r.size})`, transformOrigin: "60px 60px" }}><Pan ring={r.id} /></g>
                        {t && t.left > 0 && <path className="left" d={arc(t.left / t.total)} />}
                      </svg>
                    </button>
                    <div className="read-out">
                      <p>{r.name}{state === "due" ? "" : t ? `, ${t.left ? t.doing.toLowerCase() : "done"}` : ""}</p>
                      {state === "due" ? <p className="wait">Press for {due!.minutes} minutes</p> : t ? <p className="time k-num">{t.left ? clock(t.left) : "Ready"}</p> : <p className="wait">{next < 0 ? "Finished" : `From step ${next + 1}`}</p>}
                      {t && state !== "due" && <span className="more">{state === "paused" && <span>Paused</span>}<button type="button" onClick={() => set(r.id, { ...t, left: t.left + 60, total: Math.max(t.total, t.left + 60), running: true })} aria-label={`+1 min for the ${r.name.toLowerCase()}`}>+1 min</button></span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <nav className="steps" aria-label="Steps">
            <ol>
              {steps.map((s, i) => (
                <li key={s.name}><button type="button" aria-current={i === at ? "step" : undefined} data-done={i < at || undefined} onClick={() => go(i)}><span className="n">{i < at ? <Icon name="check" size={16} weight={2.6} /> : i + 1}</span>{s.name}</button></li>
              ))}
            </ol>
          </nav>
        </main>
      )}
    </div>
  );
}
