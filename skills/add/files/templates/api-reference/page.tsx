"use client";

import { Badge } from "../../badge";
import { Button } from "../../button";
import { CodeBlock } from "../../codeblock";
import { CopyButton } from "../../copybutton";
import { Drawer } from "../../drawer";
import { Input } from "../../field";
import { SearchField } from "../../searchfield";
import { ToggleGroup } from "../../segmented";
import { Select } from "../../select";
import { useToast } from "../../toast";
import { useMemo, useRef, useState } from "react";
import { Icon } from "../kit/icons";
import { Skip } from "../kit/site";
import { answer, BASE, type Endpoint, endpoints, type Language, type Param, pathOf, phrase, seed, write } from "./api";
import "./page.css";

const languages: { value: Language; label: string }[] = [{ value: "curl", label: "Shell" }, { value: "node", label: "Node" }, { value: "python", label: "Python" }];
const files: Record<Language, string> = { curl: "Terminal", node: "ship.ts", python: "ship.py" };

function Control({ p, value, bad, onChange }: { p: Param; value: string; bad: boolean; onChange: (v: string) => void }) {
  if (p.options) return <Select aria-label={p.name} value={value} onValueChange={(v) => onChange(v ?? "")} items={p.options.map(([v, label]) => ({ value: v, label }))} />;
  return <Input id={`p-${p.name}`} aria-label={p.name} aria-invalid={bad || undefined} data-invalid={bad ? "" : undefined} value={value} onValueChange={onChange} placeholder={p.placeholder} inputMode={p.type === "integer" ? "numeric" : undefined} spellCheck={false} autoComplete="off" />;
}

function Nav({ current, onPick }: { current: string; onPick: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const found = endpoints.filter((e) => `${e.title} ${e.method} ${e.path} ${e.params.map((p) => p.name).join(" ")}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <nav className="nav" aria-label="Endpoints">
      <SearchField aria-label="Find an endpoint or a parameter" placeholder="Find" shortcut="/" value={query} onValueChange={setQuery} onSearch={() => found[0] && onPick(found[0].id)} />
      <p className="nav-title">Shipments</p>
      <ul>
        {found.map((e) => (
          <li key={e.id}>
            <a href={`#${e.id}`} aria-current={e.id === current ? "page" : undefined} onClick={(ev) => { ev.preventDefault(); onPick(e.id); }}>
              <span>{e.title}</span><span className="method" data-method={e.method}>{e.method}</span>
            </a>
          </li>
        ))}
        {!found.length && <li className="none">Nothing has that name.</li>}
      </ul>
    </nav>
  );
}

/** The address, spelled out from the values: press a part to change it. */
function Address({ e, values, bad, onPart }: { e: Endpoint; values: Record<string, string>; bad?: string; onPart: (name: string) => void }) {
  const query = e.params.filter((p) => p.in === "query");
  const [before, after] = e.path.split("{id}");
  return (
    <div className="address" role="group" aria-label="The request, one part at a time">
      <span className="method big" data-method={e.method}>{e.method}</span>
      <code>
        <span className="host">{BASE.replace("https://", "")}</span>
        <span>{before}</span>
        {after !== undefined && <><button type="button" data-bad={bad === "id" || undefined} onClick={() => onPart("id")}>{values.id || "id"}</button><span>{after}</span></>}
        {query.map((p, i) => (
          <span key={p.name} className="pair">
            <span>{i ? "&" : "?"}</span>
            <button type="button" data-off={!values[p.name] || undefined} data-bad={bad === p.name || undefined} onClick={() => onPart(p.name)}>{p.name}{values[p.name] ? <>=<b>{values[p.name]}</b></> : ""}</button>
          </span>
        ))}
      </code>
    </div>
  );
}

export default function ApiReference() {
  const toast = useToast();
  const [current, setCurrent] = useState("list");
  const [values, setValues] = useState(() => Object.fromEntries(endpoints.map((e) => [e.id, e.start])));
  const [key, setKey] = useState("ph_test_7Hq2wV9nRk4s");
  const [language, setLanguage] = useState<Language>("node");
  const [touched, setTouched] = useState("status");
  const [all, setAll] = useState(seed);
  const [menu, setMenu] = useState(false);
  const form = useRef<HTMLDivElement>(null);
  const e = endpoints.find((x) => x.id === current)!;
  const v = values[current]!;
  const code = useMemo(() => write(language, e, v, key), [language, e, v, key]);
  const reply = useMemo(() => answer(e, v, key, all), [e, v, key, all]);
  const bad = (reply.body as { error?: { param?: string } }).error?.param;
  const marked = code.split("\n").flatMap((line, i) => (new RegExp(`\\b${touched === "key" ? "ph_|Bearer" : touched}\\b`).test(line) || (touched === "key" && line.includes(key) && key) ? [i + 1] : []));
  const set = (patch: Record<string, string>) => {
    setValues((all) => ({ ...all, [current]: { ...all[current]!, ...patch } }));
    setTouched(Object.keys(patch)[0] ?? touched);
  };
  const pick = (id: string) => {
    setCurrent(id);
    setTouched(endpoints.find((x) => x.id === id)!.params[0]!.name);
    setMenu(false);
    window.scrollTo({ top: 0 });
  };
  const focus = (name: string) => {
    const row = form.current?.querySelector<HTMLElement>(`[data-param="${name}"]`);
    row?.scrollIntoView({ block: "nearest" });
    row?.querySelector<HTMLElement>("input, button, [role=combobox]")?.focus();
    setTouched(name);
  };
  const send = () => {
    if (!reply.made) return;
    setAll(reply.made);
    toast.add({ title: current === "create" ? `Created ${(reply.body as { id: string }).id}` : `Canceled ${v.id}`, description: "It is in the sample data now. List shipments shows it.", type: "success", actionProps: { children: "Show the list", onClick: () => { setValues((x) => ({ ...x, list: { status: "", carrier: "", country: "", limit: "2", after: "" } })); pick("list"); } } });
  };

  return (
    <div className="shell">
      <Skip />
      <header className="top">
        <span className="brand"><Icon name="box" size={20} />Parcelhand <span>API</span></span>
        <label className="key">
          <span>Your test key</span>
          <Input value={key} onValueChange={(k) => { setKey(k.trim()); setTouched("key"); }} spellCheck={false} autoComplete="off" />
        </label>
        <Drawer open={menu} onOpenChange={setMenu} side="start" title="Endpoints" trigger={<Button variant="secondary" className="open-nav"><Icon name="menu" size={16} />Endpoints</Button>}><Nav current={current} onPick={pick} /></Drawer>
      </header>

      <div className="side"><Nav current={current} onPick={pick} /></div>

      <main id="main">
        <div className="intro">
          <h1>{e.title}</h1>
          <p>{e.about}</p>
          <Address e={e} values={v} bad={bad} onPart={focus} />
        </div>

        <div className="columns">
          <div className="words">
            <section aria-labelledby="send">
              <h2 id="send">What you send</h2>
              <div className="params" ref={form}>
                {e.params.map((p) => (
                  <div key={p.name} className="param" data-param={p.name}>
                    <div>
                      <p className="param-name"><code>{p.name}</code><span>{p.type}{p.required ? ", required" : ""}</span></p>
                      <p className="param-about">{p.about}</p>
                    </div>
                    <Control p={p} value={v[p.name] ?? ""} bad={bad === p.name} onChange={(x) => set({ [p.name]: x })} />
                  </div>
                ))}
              </div>
            </section>

            <section aria-labelledby="back">
              <h2 id="back">What comes back</h2>
              <dl className="returns">
                {e.returns.map(([name, type, about]) => <div key={name}><dt><code>{name}</code></dt><dd><span>{type}</span>{about}</dd></div>)}
              </dl>
            </section>

            <section aria-labelledby="wrong">
              <h2 id="wrong">When it goes wrong</h2>
              <ul className="errors">
                {e.tries.map((t) => (
                  <li key={t.when}>
                    <code>{t.status}</code><span>{t.when}</span>
                    <Button size="sm" variant="secondary" onClick={() => { set(t.set); if (t.key) { setKey(t.key); setTouched("key"); } }}>See it</Button>
                  </li>
                ))}
              </ul>
              <p className="k-small">Every error has a type for your code and a message for a person. <button type="button" className="reset" onClick={() => { setValues((x) => ({ ...x, [current]: e.start })); setKey("ph_test_7Hq2wV9nRk4s"); }}>Put the example back</button></p>
            </section>
          </div>

          <div className="code">
            <section aria-labelledby="request" className="pane">
              <div className="pane-head">
                <h2 id="request">Request</h2>
                <ToggleGroup aria-label="Language" value={[language]} onValueChange={([x]) => x && setLanguage(x as Language)} items={languages} />
              </div>
              <CodeBlock code={code} language={language === "curl" ? "shell" : "ts"} filename={files[language]} highlight={marked} />
            </section>
            <section aria-labelledby="response" className="pane">
              <div className="pane-head">
                <h2 id="response">Response</h2>
                <span aria-live="polite"><Badge tone={reply.status < 300 ? "success" : "danger"}>{reply.status} {phrase[reply.status]}</Badge></span>
              </div>
              <CodeBlock code={JSON.stringify(reply.body, null, 2)} language="json" filename="JSON" maxHeight={460} />
              <div className="after">
                {e.method === "POST" && <><Button disabled={!reply.made} onClick={send}>Send it</Button><span className="k-small">{reply.made ? "This is the answer you would get. Sending changes the sample data." : "Fix the error to send it."}</span></>}
                {e.id === "list" && (reply.next || v.after) && (
                  <>
                    {reply.next && <Button variant="secondary" size="sm" onClick={() => set({ after: reply.next! })}>Next page</Button>}
                    {v.after && <Button variant="ghost" size="sm" onClick={() => set({ after: "" })}>First page</Button>}
                  </>
                )}
                <CopyButton value={`${e.method} ${BASE}${pathOf(e, v)}`} label="Copy the address" showLabel variant="ghost" size="sm" />
              </div>
            </section>
          </div>
        </div>
        <p className="k-small sample">Parcelhand is a sample. The answers come from twelve made-up shipments held in this page.</p>
      </main>
    </div>
  );
}
