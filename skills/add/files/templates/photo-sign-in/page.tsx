"use client";

import { Button } from "../../button";
import { Checkbox } from "../../checkbox";
import { TextField } from "../../field";
import { OTPField } from "../../otpfield";
import { useToast } from "../../toast";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "../kit/icons";
import { Glass } from "./glass";
import "./page.css";

type Step = "email" | "join" | "card" | "code" | "in";
const CODE = "412062";
const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
const isCard = (s: string) => /^LA-?\d{4}$/i.test(s.trim());

export default function PhotoSignIn() {
  const toast = useToast();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [credit, setCredit] = useState(false);
  const [card, setCard] = useState("");
  const [code, setCode] = useState("");
  const [tried, setTried] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const timer = useRef(0);

  // How much of the way in is done: a typed address clears a little, each digit a little more.
  const typed = isEmail(email) ? 0.24 : Math.min(0.14, email.length * 0.012);
  const clear = { email: typed, join: (name.trim() ? 0.08 : 0) + typed * 0.7 + (credit ? 0.07 : 0), card: isCard(card) ? 0.26 : Math.min(0.12, card.length * 0.02), code: 0.36 + code.length * 0.075, in: 1 }[step];

  const go = (to: Step) => { setStep(to); setTried(false); setWrong(false); setCode(""); if (to === "code") setWait(30); if (to === "email") setCard(""); };
  useEffect(() => { if (first.current) first.current = false; else heading.current?.focus(); }, [step]);
  useEffect(() => {
    if (step !== "code" || wait <= 0) return;
    const t = setTimeout(() => setWait((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [step, wait]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const submit = (ok: boolean) => (e: FormEvent) => { e.preventDefault(); setTried(true); if (ok) go("code"); };
  const check = (value: string) => {
    if (busy) return;
    setBusy(true);
    timer.current = window.setTimeout(() => {
      setBusy(false);
      if (value === CODE) go("in"); else { setWrong(true); setCode(""); }
    }, 700);
  };
  const title = { email: "Sign in to the archive", join: "Ask for a reader's card", card: "Use your reader's card", code: "Enter the six digits", in: name.trim() ? `Come in, ${name.trim().split(" ")[0]}` : "Come in" }[step];
  const forms: Record<Step, ReactNode> = {
    email: (
      <form onSubmit={submit(isEmail(email))} noValidate>
        <p>We'll email you a code. There is no password to remember.</p>
        <TextField size="lg" label="Email" type="email" autoComplete="email" placeholder="name@example.com" value={email} onValueChange={(v) => setEmail(v)} invalid={tried && !isEmail(email)} error="Enter an address like name@example.com." />
        <Button size="lg" type="submit">Send the code</Button>
        <div className="other">
          <p>New here? <button type="button" onClick={() => go("join")}>Ask for a reader's card</button></p>
          <p>Lost that inbox? <button type="button" onClick={() => go("card")}>Use your card number</button></p>
        </div>
      </form>
    ),
    join: (
      <form onSubmit={submit(!!name.trim() && isEmail(email) && credit)} noValidate>
        <p>Free for everyone. It lets you see all 38,000 photographs at full size.</p>
        <TextField size="lg" label="Name" autoComplete="name" value={name} onValueChange={(v) => setName(v)} invalid={tried && !name.trim()} error="Tell us what to print on the card." />
        <TextField size="lg" label="Email" type="email" autoComplete="email" value={email} onValueChange={(v) => setEmail(v)} invalid={tried && !isEmail(email)} error="Enter an address like name@example.com." />
        <div>
          <Checkbox checked={credit} onCheckedChange={(c) => setCredit(c)}>I'll name the photographer when I use a picture</Checkbox>
          {tried && !credit && <p className="bad" role="alert">It's our one rule. Tick it to go on.</p>}
        </div>
        <Button size="lg" type="submit">Continue</Button>
        <div className="other"><p>Have a card? <button type="button" onClick={() => go("email")}>Sign in</button></p></div>
      </form>
    ),
    card: (
      <form onSubmit={submit(isCard(card))} noValidate>
        <p>The number is on the front, below your name. We'll text a code to the phone we have for you.</p>
        <TextField size="lg" label="Card number" placeholder="LA-0000" autoComplete="off" value={card} onValueChange={(v) => setCard(v)} invalid={tried && !isCard(card)} error="It is the letters LA and four digits." />
        <Button size="lg" type="submit">Text me the code</Button>
        <div className="other"><p>Lost the card too? Call the reading room, 555 0162.</p><p><button type="button" onClick={() => go("email")}>Back to email</button></p></div>
      </form>
    ),
    code: (
      <form onSubmit={(e) => { e.preventDefault(); check(code); }} noValidate>
        <p>{card && isCard(card) ? "They are on their way to the phone ending in 48." : <>They are on their way to <strong>{email}</strong>.</>} This is a sample, so nothing was sent: the code is {CODE}.</p>
        <OTPField size="lg" label="Code" length={6} value={code} onValueChange={(v) => { setCode(v); if (v) setWrong(false); }} onComplete={check} disabled={busy} invalid={wrong} error="That isn't the code. Check the last message we sent." />
        <Button size="lg" type="submit" disabled={busy || code.length < 6} focusableWhenDisabled>{busy ? "Checking" : "Let me in"}</Button>
        <div className="other">
          <p aria-live="off">{wait > 0 ? `You can ask for a new code in ${wait} seconds.` : <button type="button" onClick={() => { setWait(30); setCode(""); toast.add({ title: "A new code is on its way", description: `Still ${CODE}, in this sample.` }); }}>Send a new code</button>}</p>
          <p><button type="button" onClick={() => go("email")}>Start again</button></p>
        </div>
      </form>
    ),
    in: (
      <div className="arrived">
        <p>You're looking at frame 0412, the ferry quay at Lysnes in August 1962. The boat is eleven minutes late. We don't know who is waiting.</p>
        <Button size="lg" onClick={() => toast.add({ title: "The archive would open here", description: "This is a sample page." })}>Open the archive</Button>
        <Button size="lg" variant="ghost" onClick={() => { setEmail(""); setName(""); setCard(""); setCredit(false); go("email"); }}>Sign out</Button>
      </div>
    ),
  };

  return (
    <div className="entry">
      <section aria-label="Tonight's photograph"><figure>
        <Glass clear={clear} label={step === "in" ? "Photograph: a figure with a suitcase waits on a wooden quay at dusk while a small white ferry crosses the fjord." : "A photograph behind ribbed glass. It gets clearer as you sign in."} />
        <figcaption><Icon name="image" size={18} />{step === "in" ? "Frame 0412. Photographer unknown." : "Frame 0412, behind glass"}</figcaption>
      </figure></section>
      <div className="side">
        <header><span className="mark">Lysnes Archive</span></header>
        <main id="main">
          <h1 ref={heading} tabIndex={-1}>{title}</h1>
          {forms[step]}
        </main>
        <footer><p>38,000 photographs of one small harbor, 1891 to 1988. A sample archive; the place and the picture are made up.</p></footer>
      </div>
    </div>
  );
}
