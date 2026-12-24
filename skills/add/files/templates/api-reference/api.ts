export const BASE = "https://api.parcelhand.example/v1";

export interface Shipment {
  id: string; reference: string | null; status: "created" | "in_transit" | "delivered" | "canceled"; carrier: string;
  to: { name: string; city: string; country: string }; weight_grams: number; price: { amount: number; currency: string }; created_at: string; delivered_at: string | null;
}
const rows: [string, string, Shipment["status"], string, string, string, string, number, number, string, string | null][] = [
  ["shp_9KQ2M7", "A-2291", "in_transit", "dhl", "Mira Osterholt", "Bremen", "DE", 1840, 890, "2026-12-21T16:04:11Z", null],
  ["shp_9KP8X1", "A-2290", "in_transit", "postnord", "Elias Strand", "Aarhus", "DK", 420, 640, "2026-12-21T14:37:52Z", null],
  ["shp_9KN3D5", "A-2288", "created", "dhl", "Camille Roux", "Lyon", "FR", 3150, 1420, "2026-12-21T11:20:06Z", null],
  ["shp_9KH7T4", "A-2285", "in_transit", "gls", "Jonas Weil", "Kassel", "DE", 960, 710, "2026-12-20T17:48:30Z", null],
  ["shp_9KF1B9", "A-2284", "delivered", "postnord", "Signe Halvorsen", "Odense", "DK", 610, 640, "2026-12-19T09:12:44Z", "2026-12-21T10:31:00Z"],
  ["shp_9KD6R2", "A-2281", "delivered", "gls", "Paul Brenner", "Graz", "AT", 2280, 1180, "2026-12-18T15:55:19Z", "2026-12-21T08:47:00Z"],
  ["shp_9KB4W8", "A-2279", "delivered", "dhl", "Ada Lindgren", "Hamburg", "DE", 780, 710, "2026-12-18T10:02:37Z", "2026-12-20T13:15:00Z"],
  ["shp_9K92J6", "A-2276", "canceled", "gls", "Louis Perrin", "Nantes", "FR", 1330, 1090, "2026-12-17T18:26:58Z", null],
  ["shp_9K75C3", "A-2274", "delivered", "dhl", "Frida Nowak", "Leipzig", "DE", 540, 640, "2026-12-17T08:41:23Z", "2026-12-18T16:02:00Z"],
  ["shp_9K58V7", "A-2270", "delivered", "postnord", "Oskar Dahl", "Aalborg", "DK", 2040, 980, "2026-12-16T13:09:05Z", "2026-12-18T11:20:00Z"],
  ["shp_9K31G2", "A-2268", "in_transit", "gls", "Nadia Keller", "Linz", "AT", 1710, 1180, "2026-12-16T09:33:47Z", null],
  ["shp_9K14Z9", "A-2265", "delivered", "dhl", "Hugo Marchand", "Lille", "FR", 890, 960, "2026-12-15T15:17:32Z", "2026-12-18T09:55:00Z"],
];
export const seed: Shipment[] = rows.map(([id, reference, status, carrier, name, city, country, weight_grams, amount, created_at, delivered_at]) => ({ id, reference, status, carrier, to: { name, city, country }, weight_grams, price: { amount, currency: "EUR" }, created_at, delivered_at }));

export interface Param { name: string; in: "query" | "path" | "body"; type: string; required?: boolean; about: string; options?: [string, string][]; placeholder?: string }
export interface Endpoint {
  id: string; method: "GET" | "POST"; path: string; title: string; about: string; call: string; result: string;
  params: Param[]; start: Record<string, string>; returns: [string, string, string][]; tries: { status: number; when: string; set: Record<string, string>; key?: string }[];
}

const carriers: [string, string][] = [["dhl", "dhl"], ["gls", "gls"], ["postnord", "postnord"]];
const countries: [string, string][] = [["AT", "AT, Austria"], ["DE", "DE, Germany"], ["DK", "DK, Denmark"], ["FR", "FR, France"]];
const any: [string, string] = ["", "Leave out"];
const id: Param = { name: "id", in: "path", type: "string", required: true, about: "The shipment's id. It starts with shp_.", placeholder: "shp_" };

export const endpoints: Endpoint[] = [
  {
    id: "list", method: "GET", path: "/shipments", title: "List shipments", call: "shipments.list", result: "shipments",
    about: "Returns your shipments, newest first. Leave every filter out to get them all, ten at a time.",
    params: [
      { name: "status", in: "query", type: "string", about: "Only shipments in this state.", options: [any, ["created", "created"], ["in_transit", "in_transit"], ["delivered", "delivered"], ["canceled", "canceled"]] },
      { name: "carrier", in: "query", type: "string", about: "Only shipments with this carrier.", options: [any, ...carriers] },
      { name: "country", in: "query", type: "string", about: "Where the parcel goes, as a two-letter code.", options: [any, ...countries] },
      { name: "limit", in: "query", type: "integer", about: "How many to return, from 1 to 100. The default is 10.", placeholder: "10" },
      { name: "after", in: "query", type: "string", about: "The last id you already have. Use next_after from the page before.", placeholder: "shp_" },
    ],
    start: { status: "in_transit", carrier: "", country: "", limit: "2", after: "" },
    returns: [["data", "array", "The shipments on this page."], ["has_more", "boolean", "Whether there is a next page."], ["next_after", "string or null", "Send it as after to get that page."]],
    tries: [{ status: 401, when: "The key is missing or isn't a test key.", set: {}, key: "sk_12345" }, { status: 422, when: "A value is out of range, such as a limit of 500.", set: { limit: "500" } }],
  },
  {
    id: "create", method: "POST", path: "/shipments", title: "Create a shipment", call: "shipments.create", result: "shipment",
    about: "Books a parcel and returns its price at once. The carrier collects the same day when you create it before 15:00.",
    params: [
      { name: "name", in: "body", type: "string", required: true, about: "Who receives it.", placeholder: "Mira Osterholt" },
      { name: "city", in: "body", type: "string", required: true, about: "The city, as written on the label.", placeholder: "Bremen" },
      { name: "country", in: "body", type: "string", required: true, about: "A two-letter code. We deliver in four countries.", options: countries },
      { name: "weight_grams", in: "body", type: "integer", required: true, about: "With packaging, from 1 to 31,500.", placeholder: "1840" },
      { name: "carrier", in: "body", type: "string", about: "Leave it out and we pick the cheapest.", options: [any, ...carriers] },
      { name: "reference", in: "body", type: "string", about: "Your own order number. You can search for it later.", placeholder: "A-2292" },
    ],
    start: { name: "Selma Voss", city: "Kiel", country: "DE", weight_grams: "1250", carrier: "", reference: "A-2292" },
    returns: [["id", "string", "Use it to look the shipment up or cancel it."], ["carrier", "string", "The one you asked for, or the cheapest."], ["price", "object", "The amount in cents, and the currency."]],
    tries: [{ status: 422, when: "The parcel is heavier than a carrier takes.", set: { weight_grams: "40000" } }, { status: 422, when: "A required value is missing.", set: { city: "" } }],
  },
  {
    id: "get", method: "GET", path: "/shipments/{id}", title: "Get one shipment", call: "shipments.get", result: "shipment",
    about: "Returns a single shipment by its id, with its delivery time once it has arrived.",
    params: [id], start: { id: "shp_9KF1B9" },
    returns: [["status", "string", "created, in_transit, delivered or canceled."], ["to", "object", "Name, city and country."], ["delivered_at", "string or null", "When it was signed for, in UTC."]],
    tries: [{ status: 404, when: "No shipment has this id.", set: { id: "shp_000000" } }],
  },
  {
    id: "cancel", method: "POST", path: "/shipments/{id}/cancel", title: "Cancel a shipment", call: "shipments.cancel", result: "shipment",
    about: "Stops a shipment the carrier has not collected yet and returns the full price to your balance.",
    params: [id], start: { id: "shp_9KN3D5" },
    returns: [["status", "string", "Always canceled when this works."], ["price", "object", "What went back to your balance."]],
    tries: [{ status: 409, when: "The carrier already has the parcel.", set: { id: "shp_9KQ2M7" } }],
  },
];

export interface Reply { status: number; body: unknown; next?: string; made?: Shipment[] }
const problem = (status: number, type: string, message: string, param?: string): Reply => ({ status, body: { error: { type, message, ...(param ? { param } : {}) } } });
const whole = (v: string) => /^\d+$/.test(v.trim());

/** Answers as the service would, from the shipments the page holds. */
export function answer(e: Endpoint, v: Record<string, string>, key: string, all: Shipment[]): Reply {
  if (!/^ph_test_\w{8,}$/.test(key)) return problem(401, "invalid_key", key ? "This isn't a Parcelhand test key. Test keys start with ph_test_." : "Send your key in the Authorization header.");
  if (e.id === "list") {
    const limit = v.limit ? Number(v.limit) : 10;
    if (v.limit && (!whole(v.limit) || limit < 1 || limit > 100)) return problem(422, "out_of_range", "limit must be a whole number from 1 to 100.", "limit");
    let found = all.filter((s) => (!v.status || s.status === v.status) && (!v.carrier || s.carrier === v.carrier) && (!v.country || s.to.country === v.country));
    if (v.after) {
      const from = all.findIndex((s) => s.id === v.after);
      if (from < 0) return problem(422, "unknown_cursor", `No shipment has the id ${v.after}.`, "after");
      const older = new Set(all.slice(from + 1));
      found = found.filter((s) => older.has(s));
    }
    const data = found.slice(0, limit), more = found.length > limit;
    return { status: 200, body: { data, has_more: more, next_after: more ? data.at(-1)!.id : null }, next: more ? data.at(-1)!.id : undefined };
  }
  if (e.id === "create") {
    for (const p of e.params) if (p.required && !v[p.name]?.trim()) return problem(422, "missing_value", `${p.name} is required.`, p.name);
    const grams = Number(v.weight_grams);
    if (!whole(v.weight_grams!) || grams < 1 || grams > 31500) return problem(422, "out_of_range", "weight_grams must be a whole number from 1 to 31500.", "weight_grams");
    const base: Record<string, number> = { DE: 540, DK: 560, AT: 860, FR: 790 };
    const extra: Record<string, number> = { gls: 0, dhl: 60, postnord: v.country === "DK" ? -40 : 90 };
    const carrier = v.carrier || Object.keys(extra).sort((a, b) => extra[a]! - extra[b]!)[0]!;
    const made: Shipment = {
      id: `shp_9KR${(all.length * 41 + 5).toString(36).toUpperCase().padStart(3, "0")}`, reference: v.reference || null, status: "created", carrier, to: { name: v.name!, city: v.city!, country: v.country! }, weight_grams: grams,
      price: { amount: base[v.country!]! + extra[carrier]! + Math.ceil(grams / 500) * 50, currency: "EUR" }, created_at: "2026-12-22T09:14:03Z", delivered_at: null,
    };
    return { status: 201, body: made, made: [made, ...all] };
  }
  const one = all.find((s) => s.id === v.id);
  if (!one) return problem(404, "not_found", v.id ? `No shipment has the id ${v.id}.` : "Put a shipment id in the address.", "id");
  if (e.id === "get") return { status: 200, body: one };
  if (one.status !== "created") return problem(409, one.status === "canceled" ? "already_canceled" : "already_collected", one.status === "canceled" ? "This shipment was canceled before." : "The carrier already has this parcel, so it can't be canceled.");
  const gone: Shipment = { ...one, status: "canceled" };
  return { status: 200, body: gone, made: all.map((s) => (s === one ? gone : s)) };
}

export const phrase: Record<number, string> = { 200: "OK", 201: "Created", 401: "Unauthorized", 404: "Not found", 409: "Conflict", 422: "Can't be processed" };

/* ---------- the same request in three languages ---------- */

export type Language = "curl" | "node" | "python";
const isNumber = (p: Param, v: string) => p.type === "integer" && whole(v);
const shell = (s: string) => s.replace(/'/g, `'\\''`);

export function bodyOf(e: Endpoint, v: Record<string, string>) {
  if (e.id !== "create") return null;
  const value = (n: string) => { const p = e.params.find((x) => x.name === n)!; return isNumber(p, v[n]!) ? Number(v[n]) : v[n]; };
  const out: Record<string, unknown> = { to: { name: v.name, city: v.city, country: v.country }, weight_grams: value("weight_grams") };
  if (v.carrier) out.carrier = v.carrier;
  if (v.reference) out.reference = v.reference;
  return out;
}
export const pathOf = (e: Endpoint, v: Record<string, string>) => e.path.replace("{id}", encodeURIComponent(v.id || "{id}").replace(/%7Bid%7D/i, "{id}"));

const js = (value: unknown, pad = ""): string => (value && typeof value === "object" ? `{\n${Object.entries(value).map(([k, x]) => `${pad}  ${k}: ${js(x, `${pad}  `)},\n`).join("")}${pad}}` : JSON.stringify(value));
const py = (value: unknown, pad = ""): string => (value && typeof value === "object" ? `{\n${Object.entries(value).map(([k, x]) => `${pad}    "${k}": ${py(x, `${pad}    `)},\n`).join("")}${pad}}` : JSON.stringify(value));

export function write(language: Language, e: Endpoint, v: Record<string, string>, key: string): string {
  const query = e.params.filter((p) => p.in === "query" && v[p.name]);
  const body = bodyOf(e, v);
  if (language === "curl") {
    const search = query.map((p) => `${p.name}=${encodeURIComponent(v[p.name]!)}`).join("&");
    return [
      `curl ${e.method === "POST" ? "-X POST " : ""}"${BASE}${pathOf(e, v)}${search ? `?${search}` : ""}"`,
      `  -H "Authorization: Bearer ${key}"`,
      ...(body ? [`  -H "Content-Type: application/json"`, `  -d '${shell(JSON.stringify(body, null, 2)).split("\n").join("\n  ")}'`] : []),
    ].join(" \\\n");
  }
  const args = Object.fromEntries(query.map((p) => [p.name, isNumber(p, v[p.name]!) ? Number(v[p.name]) : v[p.name]]));
  const idArg = e.params.some((p) => p.in === "path") ? JSON.stringify(v.id) : "";
  if (language === "node") {
    const inside = idArg || (body ? js(body) : query.length ? js(args) : "");
    return `import { Parcelhand } from "@parcelhand/node";\n\nconst parcelhand = new Parcelhand("${key}");\n\nconst ${e.result} = await parcelhand.${e.call}(${inside});`;
  }
  const kw = Object.entries(body ?? args);
  const inside = idArg || (kw.length ? `\n${kw.map(([k, x]) => `    ${k}=${py(x, "    ")},\n`).join("")}` : "");
  return `from parcelhand import Parcelhand\n\nparcelhand = Parcelhand("${key}")\n\n${e.result} = parcelhand.${e.call}(${inside})`;
}
