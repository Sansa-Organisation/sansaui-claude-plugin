// Reads files that use SansaUI and prints what to fix. It has no network code and writes nothing.
// Source: https://sansaui.my. MIT license.

// src/check.ts
import { readFileSync, statSync } from "node:fs";

// ../../apps/web/lib/mcp/aliases.ts
var NAMES = {
  article: ["ArticleText", "ArticleLayout"],
  articlecontent: ["ArticleText"],
  blogpost: ["ArticleLayout", "ArticleText"],
  byline: ["ArticleHeader"],
  herosection: ["Hero"],
  itemcard: ["ProductCard"],
  longform: ["ArticleText"],
  markdown: ["ArticleText"],
  post: ["ArticleLayout"],
  product: ["ProductCard"],
  productlist: ["ProductGrid"],
  products: ["ProductGrid"],
  producttile: ["ProductCard"],
  prose: ["ArticleText"],
  action: ["Button"],
  actionsheet: ["BottomSheet"],
  agenttrace: ["AgentRun"],
  alertdialog: ["Dialog", "ConfirmPopover"],
  areachart: ["LineChart"],
  autocomplete: ["Combobox"],
  autosizetextarea: ["Textarea"],
  avatarstack: ["AvatarGroup"],
  backdrop: ["Dialog"],
  banner: ["Alert", "AnnouncementBar"],
  bargraph: ["BarChart"],
  breadcrumbs: ["Breadcrumb"],
  callout: ["Alert"],
  chart: ["LineChart", "BarChart"],
  chat: ["ChatThread"],
  chatbox: ["ChatThread", "Composer"],
  chatinput: ["Composer"],
  chatmessage: ["ChatThread"],
  chatwindow: ["ChatThread"],
  checkboxgroup: ["Checkbox", "ChipGroup"],
  chip: ["Badge", "ChipGroup"],
  chips: ["ChipGroup"],
  choicebox: ["RadioCards"],
  choicecards: ["RadioCards"],
  clipboard: ["CopyButton"],
  code: ["CodeBlock"],
  codeeditor: ["CodeBlock"],
  codeinput: ["OTPField"],
  codesnippet: ["CodeBlock"],
  collapse: ["Accordion"],
  collapsible: ["Accordion", "ExpandableCard"],
  commandbar: ["CommandPalette"],
  commandmenu: ["CommandPalette"],
  commentbox: ["CommentThread"],
  comments: ["CommentThread"],
  confirm: ["ConfirmPopover", "Dialog"],
  confirmdialog: ["Dialog", "ConfirmPopover"],
  confirmmodal: ["Dialog", "ConfirmPopover"],
  cookiebanner: ["CookieConsent"],
  copy: ["CopyButton"],
  counter: ["AnimatedCounter", "CountBadge"],
  cta: ["CallToAction"],
  ctasection: ["CallToAction"],
  currencyinput: ["MoneyInput"],
  datatable: ["Table", "DataGrid"],
  dateinput: ["DatePicker"],
  daterange: ["DateRangePicker"],
  details: ["Accordion"],
  diff: ["DiffView"],
  diffviewer: ["DiffView"],
  disclosure: ["Accordion", "ExpandableCard"],
  dropdown: ["Menu", "Select"],
  dropdownmenu: ["Menu"],
  editable: ["InlineEdit"],
  editor: ["RichTextEditor"],
  error: ["Alert"],
  fab: ["ExpandingButtonGroup"],
  feed: ["ActivityFeed", "Timeline"],
  features: ["FeatureGrid"],
  featuresection: ["FeatureGrid"],
  fileinput: ["FileDropzone"],
  filepicker: ["FileDropzone"],
  filetree: ["TreeView"],
  fileupload: ["FileDropzone"],
  fileuploader: ["FileDropzone"],
  filters: ["FilterBar"],
  footer: ["SiteFooter"],
  formcontrol: ["Field"],
  formfield: ["Field"],
  formlabel: ["Field"],
  formitem: ["Field"],
  ganttchart: ["GanttTimeline"],
  globe: ["LiveGlobe"],
  graph: ["LineChart", "BarChart"],
  header: ["SiteHeader", "PageHeader"],
  heatmap: ["ActivityHeatmap"],
  histogram: ["HistogramSlider", "BarChart"],
  hotkey: ["Kbd"],
  iconbutton: ["Button"],
  infotip: ["Tooltip"],
  inputfield: ["TextField"],
  inputgroup: ["Field"],
  inputotp: ["OTPField"],
  integrations: ["ConnectedTools"],
  json: ["JsonViewer"],
  kanban: ["KanbanBoard"],
  keyboardkey: ["Kbd"],
  kpi: ["Stat"],
  kpicard: ["Stat"],
  label: ["Field"],
  lightbox: ["Dialog"],
  listbox: ["Select"],
  loader: ["Skeleton"],
  loading: ["Skeleton"],
  loadingspinner: ["Skeleton"],
  loginform: ["SignIn"],
  login: ["SignIn"],
  logocloud: ["LogoMarquee"],
  logos: ["LogoMarquee"],
  marquee: ["LogoMarquee"],
  message: ["ChatThread"],
  messagelist: ["ChatThread"],
  messages: ["ChatThread"],
  metric: ["Stat"],
  metriccard: ["Stat"],
  metrics: ["Stat", "StatsBand"],
  modal: ["Dialog"],
  multiselectcombobox: ["MultiSelect"],
  nav: ["SiteHeader", "NavigationMenu", "Sidebar"],
  navbar: ["SiteHeader", "NavigationMenu"],
  navigation: ["NavigationMenu", "Sidebar"],
  navmenu: ["NavigationMenu"],
  notice: ["Alert"],
  notification: ["useToast", "NotificationCenter"],
  notificationbell: ["NotificationCenter"],
  numberinput: ["NumberField"],
  onboarding: ["Checklist", "Tour"],
  otpinput: ["OTPField"],
  overlay: ["Dialog"],
  paginator: ["Pagination"],
  passwordinput: ["PasswordField"],
  phonefield: ["PhoneInput"],
  phonenumberinput: ["PhoneInput"],
  piechart: ["DonutChart"],
  pill: ["Badge"],
  pininput: ["OTPField"],
  pivottable: ["PivotBuilder"],
  placeholder: ["Skeleton"],
  pricing: ["PricingPlans"],
  pricingcard: ["PricingPlans"],
  pricingcards: ["PricingPlans"],
  pricingsection: ["PricingPlans"],
  pricingtable: ["PricingPlans"],
  pricingtier: ["PricingPlans"],
  progress: ["Meter"],
  progressbar: ["Meter"],
  progressring: ["Meter", "Gauge"],
  promptbox: ["Composer"],
  promptinput: ["Composer"],
  qrcode: ["ScanCode"],
  radio: ["RadioGroup"],
  radiobutton: ["RadioGroup"],
  radiocard: ["RadioCards"],
  radiogroupitem: ["RadioGroup"],
  rangeslider: ["Slider", "HistogramSlider"],
  richtext: ["RichTextEditor"],
  ripple: ["Button"],
  sankeydiagram: ["SankeyChart"],
  searchbar: ["SearchField"],
  searchbox: ["SearchField"],
  searchinput: ["SearchField"],
  segmentedbutton: ["ToggleGroup"],
  segmentedcontrol: ["ToggleGroup"],
  sheet: ["Drawer", "BottomSheet"],
  shortcut: ["Kbd"],
  sidenav: ["Sidebar"],
  sidepanel: ["Drawer"],
  signature: ["SignaturePad"],
  signinform: ["SignIn"],
  signup: ["SignIn"],
  sitenav: ["SiteHeader"],
  slideover: ["Drawer"],
  snackbar: ["useToast"],
  snippet: ["CodeBlock"],
  sortablelist: ["ReorderList"],
  sonner: ["useToast"],
  sparkchart: ["Sparkline"],
  spinner: ["Skeleton"],
  splitpane: ["Resizable"],
  splitter: ["Resizable"],
  starrating: ["Rating"],
  statcard: ["Stat"],
  statistic: ["Stat"],
  stats: ["Stat", "StatsBand"],
  statscard: ["Stat"],
  statssection: ["StatsBand"],
  status: ["StatusDot", "Badge"],
  statusbadge: ["Badge"],
  statuspage: ["UptimeStatus"],
  steps: ["Stepper"],
  tab: ["Tabs"],
  tablist: ["Tabs"],
  tabpanel: ["TabsPanel"],
  tabscontent: ["TabsPanel"],
  tabslist: ["Tabs"],
  tabstrigger: ["Tabs"],
  tag: ["Badge"],
  tagsinput: ["TagInput"],
  team: ["TeamShowcase", "TeamDirectory"],
  testimonial: ["Testimonials"],
  textareafield: ["Textarea"],
  textinput: ["TextField", "Input"],
  themetoggle: ["ThemeSwitcher"],
  thread: ["ChatThread", "CommentThread"],
  timeinput: ["TimePicker"],
  toaster: ["useToast"],
  toastprovider: ["useToast"],
  toggle: ["Switch", "ToggleGroup"],
  togglebutton: ["ToggleGroup"],
  toggleswitch: ["Switch"],
  toolbar: ["FloatingToolbar"],
  tree: ["TreeView"],
  typeahead: ["Combobox"],
  typewriter: ["StreamingText"],
  uploader: ["FileDropzone"],
  upload: ["FileDropzone"],
  uptime: ["UptimeStatus"],
  useravatar: ["Avatar"],
  usernav: ["UserMenu"],
  wizard: ["MultiStepForm", "Stepper"]
};
var NONE = {
  aspectratio: "Set aspect-ratio in CSS.",
  box: "Use a <div>.",
  container: "Use a <div> with a max width.",
  divider: "Use a border in var(--sui-border), or <hr>.",
  flex: "Use a <div> with display: flex.",
  form: "Use a <form> with Field around each control.",
  grid: "Use a <div> with display: grid.",
  heading: "Use <h1> to <h3>.",
  hstack: "Use a <div> with display: flex.",
  image: "Use <img>, or your framework's image.",
  icon: 'Icons are imported by name. get_guide with "icons" shows how.',
  list: "Use <ul>, or Table for records.",
  listitem: "Use <li>.",
  paragraph: "Use <p>.",
  section: "Use <section>.",
  separator: "Use a border in var(--sui-border), or <hr>. In a menu it is MenuSeparator.",
  spacer: "Use gap or margin.",
  stack: "Use a <div> with display: flex.",
  text: "Use <p> or <span>.",
  title: "Use <h1> to <h3>.",
  typography: "Use <h1> to <h3> and <p>.",
  video: "Use <video>.",
  vstack: "Use a <div> with display: flex."
};
var PROPS = {
  appearance: ["tone", "variant"],
  body: ["description", "children"],
  cols: ["columns"],
  color: ["tone", "variant"],
  colorscheme: ["tone"],
  content: ["description", "children", "items", "value"],
  currentpage: ["page"],
  currentstep: ["current", "step"],
  data: ["items", "rows", "data", "series"],
  disabled: ["disabled"],
  file: ["filename"],
  filename: ["name"],
  footer: ["actions"],
  header: ["title", "label"],
  heading: ["title", "label"],
  icononly: ["iconOnly"],
  intent: ["tone", "variant"],
  ischecked: ["checked"],
  isdisabled: ["disabled"],
  isinvalid: ["invalid"],
  isloading: ["loading"],
  isopen: ["open"],
  isrequired: ["required"],
  kind: ["tone", "variant"],
  class: ["className"],
  defaultopen: ["defaultOpen"],
  defaultselected: ["defaultValue"],
  density: ["size"],
  errormessage: ["error"],
  errortext: ["error"],
  helper: ["description"],
  helpertext: ["description"],
  helptext: ["description"],
  hint: ["description"],
  ispending: ["loading"],
  isreadonly: ["readOnly"],
  isselected: ["checked", "selected"],
  onpress: ["onClick"],
  ontap: ["onClick"],
  supportingtext: ["description"],
  validationmessage: ["error"],
  label: ["aria-label", "title"],
  links: ["items"],
  name: ["label", "title"],
  onchange: ["onValueChange", "onCheckedChange", "onSelectedChange", "onOpenChange"],
  oncheckedchange: ["onValueChange"],
  onclose: ["onDismiss", "onOpenChange"],
  onselect: ["onValueChange", "onSelectedChange"],
  onsort: ["onSortChange"],
  options: ["items"],
  percent: ["value"],
  progress: ["value"],
  records: ["rows"],
  severity: ["tone"],
  show: ["open"],
  status: ["tone"],
  steps: ["items"],
  subtitle: ["description"],
  summary: ["description"],
  tabs: ["items"],
  text: ["label", "children", "value"],
  title: ["label", "heading", "aria-label"],
  total: ["max", "pageCount"],
  totalpages: ["pageCount"],
  type: ["tone", "variant"],
  variant: ["tone", "appearance"],
  visible: ["open"]
};
var BEFORE = "Put the icon inside, before the words.";
var AFTER = "Put the icon inside, after the words.";
var WIDE = 'Give it style={{ width: "100%" }}.';
var BUSY = 'Set disabled while it works, and say so in its words, like "Saving".';
var LOOK = "The influence decides that, so every part matches. Leave it out.";
var RENDER = "To draw it as another element, use render.";
var HABITS = {
  as: RENDER,
  aschild: RENDER,
  component: RENDER,
  polymorphic: RENDER,
  block: WIDE,
  fluid: WIDE,
  fullwidth: WIDE,
  isblock: WIDE,
  isfullwidth: WIDE,
  busy: BUSY,
  ispending: BUSY,
  isloading: BUSY,
  loading: BUSY,
  loadingtext: BUSY,
  pending: BUSY,
  spinner: BUSY,
  icon: BEFORE,
  iconbefore: BEFORE,
  iconleft: BEFORE,
  lefticon: BEFORE,
  leftsection: BEFORE,
  prefixicon: BEFORE,
  starticon: BEFORE,
  startcontent: BEFORE,
  iconafter: AFTER,
  iconright: AFTER,
  righticon: AFTER,
  rightsection: AFTER,
  endicon: AFTER,
  endcontent: AFTER,
  suffixicon: AFTER,
  bordered: LOOK,
  corner: LOOK,
  disableelevation: LOOK,
  disableripple: LOOK,
  elevation: LOOK,
  radius: LOOK,
  raised: LOOK,
  rounded: LOOK,
  shadow: LOOK,
  shape: LOOK,
  color: "Its color comes from the palette. Leave it out.",
  colorscheme: "Its color comes from the palette. Leave it out.",
  classnames: "Use className.",
  css: "Use className or style.",
  styles: "Use style.",
  sx: "Use className or style.",
  href: "For something that goes to another page, use Link.",
  to: "For something that goes to another page, use Link.",
  tooltip: "Wrap it in Tooltip.",
  onclose: "Use onOpenChange, which is called with false.",
  inputprops: "Give those props to the component itself.",
  slotprops: "Give those props to the component itself."
};
var FIELD_HABITS = Object.fromEntries(
  Object.entries({ label: ["label"], description: ["description", "helper", "helpertext", "helptext", "hint", "supportingtext"], error: ["error", "errormessage", "errortext", "validationmessage"] }).flatMap(([ours, theirs]) => theirs.map((t) => [t, `Wrap it in Field, which takes ${ours === "label" || ours === "description" ? "a" : "an"} ${ours}.`]))
);
var INFLUENCES = {
  ant: "antd",
  antdesign: "antd",
  apple: "cupertino",
  fluentui: "fluent",
  github: "primer",
  google: "material",
  ibm: "carbon",
  ios: "cupertino",
  macos: "cupertino",
  materialui: "material",
  md3: "material",
  microsoft: "fluent",
  mui: "material",
  shadcnui: "shadcn",
  windows: "fluent"
};
var plain = (name) => name.replace(/[-_]/g, "").toLowerCase();

// ../../apps/web/lib/mcp/component-props.ts
import { parse } from "./parser/index.mjs";
var parseTsx = (code) => parse(code, { sourceType: "module", plugins: ["typescript", "jsx"] });

// ../../apps/web/lib/mcp/snippet.ts
var HEAD = /^(?:\s*(?:"use \w+";?|'use \w+';?|import\s[\s\S]*?from\s*["'][^"']+["'];?|import\s*["'][^"']+["'];?|\/\/[^\n]*|\/\*[\s\S]*?\*\/))*/;
function asModule(code) {
  if (/^\s*export\s+default\b|^\s*export\s*\{[^}]*\bdefault\b/m.test(code)) return code;
  const head = code.match(HEAD)[0];
  const body = code.slice(head.length);
  const jsx = body.search(/(?:^|\n)[ \t]*\n<(?:[A-Za-z]|>)|^\s*<(?:[A-Za-z]|>)/);
  const inside2 = /^(?:export\s+)?(?:async\s+)?(?:function|const|let|class)\s+[A-Z]\w*/m;
  if (jsx !== -1 && (!inside2.test(body) || !body.slice(jsx).match(inside2))) {
    const at = jsx + body.slice(jsx).indexOf("<");
    return `${head}${body.slice(0, at)}export default function Preview() { return <>${body.slice(at).replace(/;\s*$/, "")}</>; }`;
  }
  const names = [...body.matchAll(/^(export\s+)?(?:function|const|class)\s+([A-Z][a-z]\w*)/gm)];
  const main = names.filter((m) => m[1]).at(-1) ?? names.at(-1);
  return main ? `${code.trimEnd()}
;export default ${main[2]};` : code;
}

// ../cli/src/clashes.ts
var ELEMENT = /^(?:a|button|input|select|textarea|label|fieldset|legend|table|thead|tbody|tr|th|td|caption|ul|ol|li|dl|dt|dd|p|h[1-6]|code|pre|kbd|dialog|svg|img|hr|small|strong)(?::[\w-]+(?:\([^)]*\))?)*$/;
var inside = (selector) => {
  const [last = "", before = ""] = selector.split(/\s+/).reverse();
  return !!before && !/^[>+~]$/.test(before) && !/[>+~]$/.test(before) && ELEMENT.test(last);
};
function clashes(css, within = false) {
  const code = css.replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, (m) => m.replace(/[^\n]/g, " "));
  const out = [];
  const read2 = (from, to) => {
    let start = from;
    for (let i = from; i < to; i++) {
      if (code[i] === ";" || code[i] === "}") start = i + 1;
      if (code[i] !== "{") continue;
      let depth = 1;
      let end = i + 1;
      for (; end < to && depth; end++) depth += code[end] === "{" ? 1 : code[end] === "}" ? -1 : 0;
      const head = code.slice(start, i);
      const selector = head.trim().replace(/\s+/g, " ");
      if (/^@(?:media|supports)\b/.test(selector)) read2(i + 1, end - 1);
      else if (selector && !selector.startsWith("@")) {
        const line = code.slice(0, start + head.search(/\S/)).split("\n").length;
        const parts = selector.split(",").map((s) => s.trim());
        const body = code.slice(i + 1, end - 1);
        if (parts.includes("*") && /(?:^|[;{\s])(?:padding|margin)[\w-]*\s*:/.test(body)) out.push({ line, selector, kind: "reset" });
        else if (parts.includes("#root") && /(?:^|[;{\s])(?:max-)?width\s*:/.test(body)) out.push({ line, selector, kind: "page" });
        else if (body.trim() && parts.some((s) => ELEMENT.test(s) || within && inside(s))) out.push({ line, selector, kind: "element" });
      }
      i = end - 1;
      start = end;
    }
  };
  read2(0, code.length);
  return out;
}

// ../../apps/web/lib/mcp/check.ts
var BY_NAME = { tsx: "react", jsx: "react", ts: "react", js: "react", mts: "react", mjs: "react", cts: "react", cjs: "react", html: "html", htm: "html", css: "css", scss: "css", less: "css", pcss: "css" };
function languageOf(code, file) {
  const end = file?.match(/\.(\w+)$/)?.[1]?.toLowerCase();
  if (end) return BY_NAME[end];
  const start = code.replace(/^\uFEFF?(?:\s+|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->)*/, "");
  if (/^<(?:!doctype|html|head|body)\b/i.test(start)) return "html";
  const script = /^\s*(?:import|export|const|let|var|function|class|return|interface|type)\s|=>|className=|\/>/m.test(code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*@import[^;]*;/gm, ""));
  if (!script && /^(?:@[\w-]+\b|[^{}<>;=]+(?:>[^{}<>;=]+)*\{)/.test(start) && /[\w-]+\s*:\s*[^;{}]+[;}]|^@import/.test(start)) return "css";
  return !script && /^<[a-z][\s\S]*\s(?:class|onclick|for)=/i.test(start) && !/[=>\s]\{/.test(start) ? "html" : "react";
}
function accepted(code) {
  const out = /* @__PURE__ */ new Set();
  const lines = code.split("\n");
  lines.forEach((text, i) => {
    if (!/(?:\/\/|\/\*|<!--)\s*sansaui-accept\b/.test(text)) return;
    const alone = !text.replace(/\{?\/\*.*?\*\/\}?|<!--.*?-->|\/\/.*$/g, "").trim();
    let at = i;
    if (alone) do
      at++;
    while (at < lines.length && !lines[at].trim());
    out.add(at + 1);
  });
  return out;
}
var HUES = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
var TAILWIND_COLOR = new RegExp(`(?<![\\w-])(?:bg|text|border(?:-[xytrblse])?|ring|ring-offset|fill|stroke|from|to|via|divide|outline|decoration|shadow|accent|caret|placeholder)-(?:(?:${HUES})-\\d{2,3}|white|black)(?:\\/\\d+)?(?![\\w-])`, "g");
var COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\([^)]*\)/gi;
var NAMED = /^(?:white|black|red|green|blue|gray|grey|orange|yellow|purple|pink|brown|navy|teal|silver|maroon)$/i;
var COLOR_KEY = /^(?:color|background|backgroundColor|border(?:Top|Right|Bottom|Left|Block|Inline)?(?:Color)?|outline(?:Color)?|boxShadow|textShadow|fill|stroke|caretColor|accentColor|backgroundImage)$/;
var SPACE_KEY = /^(?:padding|margin)(?:Top|Right|Bottom|Left|Block|Inline|BlockStart|BlockEnd|InlineStart|InlineEnd)?$|^(?:gap|rowGap|columnGap)$/;
var COLOR_ADVICE = "Use a color variable like var(--sui-fg), var(--sui-surface) or var(--sui-accent), so it follows the palette in light and dark";
var NATIVE = { button: "Button", select: "Select", textarea: "Textarea", dialog: "Dialog", table: "Table", progress: "Meter", meter: "Meter", details: "Accordion" };
var INPUT = { checkbox: "Checkbox", radio: "RadioGroup", range: "Slider", file: "Dropzone", number: "NumberField", date: "DatePicker", time: "TimePicker", password: "PasswordField", search: "SearchField", color: "ColorPicker" };
var PRESSED = /* @__PURE__ */ new Set(["Button", "Link", "a", "button"]);
var ROUTERS = /^(?:next\/link|react-router(?:-dom)?|@remix-run\/react|@tanstack\/react-router|wouter)$/;
var EMOJI = new RegExp("^(?:\\p{Emoji_Presentation}|\\p{Extended_Pictographic}\\uFE0F)", "u");
var NOWHERE = "Give the real address. If the page doesn't exist yet, say so instead";
var NESTED = "People using a keyboard or a screen reader can't tell them apart. Put them side by side";
var LABELLED = /* @__PURE__ */ new Set(["Input", "Select", "Textarea", "Combobox", "NumberField", "PasswordField", "SearchField", "DatePicker", "TimePicker", "MultiSelect", "TagInput", "Slider", "Switch"]);
var WRAPS_LABEL = /* @__PURE__ */ new Set(["Field", "label", "SettingRow"]);
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
function nearest(word, list, most = Infinity) {
  let best;
  let at = Math.min(most, word.length < 5 ? 1 : Math.max(2, Math.floor(word.length / 3))) + 1;
  for (const w of list) {
    const d = distance(word.toLowerCase(), w.toLowerCase());
    if (d < at) [best, at] = [w, d];
  }
  return best;
}
var each = (n, f) => {
  for (const [k, v] of Object.entries(n)) {
    if (k === "loc" || k === "extra" || /Comments$/.test(k) || !v || typeof v !== "object") continue;
    for (const x of Array.isArray(v) ? v : [v]) if (x && typeof x.type === "string") f(x);
  }
};
function hasMarkup(n) {
  if (/^JSX/.test(n.type)) return true;
  let found = false;
  each(n, (x) => found ||= hasMarkup(x));
  return found;
}
var called = (kind) => kind === "a" ? "an <a>" : /^[a-z]/.test(kind) ? `a <${kind}>` : `a ${kind}`;
var nowhere = (href) => /^\s*(?:#|javascript:.*)?\s*$/.test(href);
var emoji = (icon) => `${icon} is used as an icon. It looks different on every device and ignores the colors. Use an icon from your icon set.`;
function isTitleCase(s) {
  const all = s.trim().split(/\s+/).filter((w) => /^[a-z]/i.test(w));
  const big = all.filter((w) => !/^(?:a|an|and|as|at|by|for|from|in|of|on|or|the|to|with)$/.test(w));
  return big.length > 1 && big.every((w) => /^[A-Z][a-z']+[.!?:]?$/.test(w));
}
function tags(code) {
  const out = [];
  let open = [];
  let from = 0;
  for (const m of code.matchAll(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>|<(\/?)([a-z][\w-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?|\s|\/)*)>/gi)) {
    for (const t of open) t.text += code.slice(from, m.index);
    from = m.index + m[0].length;
    const name = m[3]?.toLowerCase();
    if (!name) continue;
    if (m[2]) {
      const at = open.findLastIndex((t) => t.name === name);
      if (at !== -1) open = open.slice(0, at);
      continue;
    }
    const attrs = new Map([...m[4].matchAll(/([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)].map((a) => [a[1].toLowerCase(), a[2] ?? a[3] ?? a[4] ?? ""]));
    const tag = { name, attrs, at: m.index, inside: open, text: "" };
    out.push(tag);
    if (!/^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/.test(name) && !/\/$/.test(m[4])) open = [...open, tag];
  }
  return out;
}
function createCheck({ homes, also = {}, components, attributes, vars, classes }) {
  const known = new Set(vars);
  const cssClasses = new Set(classes);
  const byFile = /* @__PURE__ */ new Map();
  for (const [name, file] of Object.entries(homes)) for (const f of [file, ...also[name] ?? []]) byFile.set(f, [...byFile.get(f) ?? [], name]);
  const spelled = new Map(Object.keys(homes).filter((n) => /^[A-Z]/.test(n) && components[n]).map((n) => [plain(n), n]));
  const place = (n) => `${n} from "@/components/sansaui/${homes[n]}"`;
  const meant = (guess) => {
    const key = plain(guess), same = spelled.get(key), ours = same ? [same] : NAMES[key]?.filter((n) => homes[n]);
    if (ours?.length) return `Use ${ours.map(place).join(", or ")}.`;
    return NONE[key] && `SansaUI has no ${guess}. ${NONE[key]}`;
  };
  const shared = new Set(attributes);
  const accepts = (spec, prop) => {
    if (spec.props[prop]) return true;
    if (!spec.open) return false;
    if (prop.includes("-") || prop.includes(":")) return true;
    if (prop === "color" && !spec.takes?.includes("fill")) return false;
    return !!spec.takes?.includes(prop) || !!spec.element && shared.has(prop) && !spec.lacks?.includes(prop);
  };
  const instead = (name, spec, prop) => {
    const key = plain(prop), takes = Object.keys(spec.props);
    const field = LABELLED.has(name) && FIELD_HABITS[key];
    if (field) return field;
    const same = PROPS[key]?.find((x) => x !== prop && accepts(spec, x)) ?? nearest(prop, takes) ?? (spec.open ? nearest(prop, [...spec.takes ?? [], ...spec.element ? attributes : []].filter((x) => accepts(spec, x)), 1) : void 0);
    if (same) return `Did you mean ${same}?`;
    const value = takes.find((k) => spec.props[k].values?.includes(prop));
    if (value) return `Write ${value}="${prop}".`;
    const habit = HABITS[key];
    if (habit && (!/inside/.test(habit) || accepts(spec, "children")) && (!/render/.test(habit) || accepts(spec, "render"))) return habit;
    if (!takes.length) return "";
    return `It takes ${takes.slice(0, 14).join(", ")}${takes.length > 14 ? " and more" : ""}${spec.element ? ", and what its element takes" : ""}.`;
  };
  const styled = new Map(Object.keys(components).map((n) => [`sui-${n.toLowerCase()}`, n]));
  function inText(text, line, add) {
    for (const m of text.matchAll(TAILWIND_COLOR)) add({ level: "should", line: line(m.index), message: `${m[0]} is Tailwind's own color. Use one of ours, like bg-surface, text-fg-muted, border-border or bg-accent.` });
    for (const m of text.matchAll(/var\(\s*(--sui-[\w-]+)/g)) {
      if (known.has(m[1])) continue;
      if (m[1].endsWith("-") && vars.some((v) => v.startsWith(m[1]))) continue;
      const near = nearest(m[1], vars.filter((v) => v.split("-").length < 6));
      add({ level: "must", line: line(m.index), message: `There is no variable ${m[1]}.${near ? ` Did you mean ${near}?` : ' get_guide with "tokens" lists them.'}` });
    }
    for (const m of text.matchAll(/(?<![\w-])-?(?:p|m|gap|space)(?:[xytrblse]|-[xy])?-\[(\d+(?:\.\d+)?)px\]/g)) if (Number(m[1]) > 2 && Number(m[1]) % 4) add({ level: "consider", line: line(m.index), message: `${m[0]} is off the 4px steps. Use 4, 8, 12, 16, 24 or 32.` });
  }
  function beats(code, from, add) {
    const found = clashes(code, true).filter((c) => c.kind !== "page" && !/\bsui-/.test(c.selector));
    if (!found.length) return;
    const names = found.slice(0, 4).map((c) => `${c.selector} (line ${from + c.line - 1})`).join(", ");
    add({ level: "consider", line: from + found[0].line - 1, message: `${names}${found.length > 4 ? ` and ${found.length - 4} more` : ""}: ${found.length === 1 ? "this rule reaches" : "these rules reach"} the elements inside SansaUI's components too, and ${found.length === 1 ? "wins" : "win"} over their own styles. Give your element a class, write .page > p instead of .page p, or put a reset in @layer base.` });
  }
  function css(code, line, add) {
    const moving = [...code.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)/g)].filter((m) => /\b(?:transform|translate|rotate|scale|left|right|top|bottom|offset-distance|background-position)\s*:/.test(m[2])).map((m) => m[1]);
    const uses = !/prefers-reduced-motion/.test(code) && [...code.matchAll(/(?<![\w-])animation(?:-name)?\s*:\s*([^;{}]+)/g)].find((m) => m[1].split(/[\s,]+/).some((w) => moving.includes(w)));
    if (uses) add({ level: "consider", line: line(uses.index), message: "This moves, also for people who asked their computer for less motion. Turn it off inside @media (prefers-reduced-motion: reduce), unless another stylesheet does." });
    for (const m of code.matchAll(/([\w-]+)\s*:\s*([^;{}"]+)/g)) {
      const [, key, value] = m;
      if (key.startsWith("--")) continue;
      const camel = key.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      const raw = COLOR_KEY.test(camel) ? value.match(COLOR)?.[0] ?? value.split(/\s+/).find((v) => NAMED.test(v)) : void 0;
      if (raw) add({ level: "should", line: line(m.index), message: `${key} uses ${raw}. ${COLOR_ADVICE}.` });
      if (SPACE_KEY.test(camel)) {
        for (const [, n] of value.matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)px/g)) if (Number(n) > 2 && Number(n) % 4) add({ level: "consider", line: line(m.index), message: `${key}: ${n}px is off the 4px steps. Use 4, 8, 12, 16, 24 or 32.` });
      }
      if (key === "outline" && /^(?:none|0)\b/.test(value) && !/:focus-visible|focus-ring|box-shadow/.test(code)) add({ level: "must", line: line(m.index), message: "This removes the focus outline, so people using a keyboard can't see where they are. Keep it, or draw one with var(--sui-focus)." });
    }
  }
  function html(code, line, add) {
    for (const m of code.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
      css(m[1], (i) => line(m.index + m[0].indexOf(m[1]) + i), add);
      beats(m[1], line(m.index + m[0].indexOf(m[1])), add);
    }
    for (const m of code.matchAll(/\sstyle="([^"]*)"/gi)) css(m[1], () => line(m.index), add);
    const shell = /<script[^>]*\stype=["']?module\b[^>]*\ssrc=/i.test(code) && !/class="[^"]*\bsui-/.test(code);
    if (/<body/i.test(code) && !shell && !/<body[^>]*class="[^"]*\bsui-app\b/i.test(code)) add({ level: "must", line: line(code.search(/<body/i)), message: 'Put class="sui-app" on <body>. The colors and fonts are set there.' });
    for (const m of code.matchAll(/<img\b[^>]*>/gi)) if (!/\salt=/.test(m[0])) add({ level: "must", line: line(m.index), message: 'This image has no alt text. Say what it shows, or use alt="" if it is only decoration.' });
    const seen = /* @__PURE__ */ new Set();
    const all = tags(code);
    const labels = new Set(all.filter((t) => t.name === "label").map((t) => t.attrs.get("for")));
    for (const t of all) {
      const at = line(t.at);
      const own = (t.attrs.get("class") ?? "").split(/\s+/);
      for (const c of own) {
        if (c.startsWith("sui-") && !cssClasses.has(c) && !seen.has(c)) {
          seen.add(c);
          const near = nearest(c, classes);
          add({ level: "must", line: at, message: `The CSS-only version has no class ${c}.${near ? ` Did you mean ${near}?` : ""} get_component with format "html" gives the markup.` });
        }
        const spec = components[styled.get(c) ?? ""];
        for (const [k, v] of spec ? t.attrs : []) {
          const values = k.startsWith("data-") ? spec.props[k.slice(5)]?.values : void 0;
          if (values && !values.includes(v)) add({ level: "must", line: at, message: `${c} has no ${k} "${v}". It takes ${values.map((x) => `"${x}"`).join(", ")}.` });
        }
      }
      const type = t.attrs.get("type") ?? "text";
      if (t.name === "input" && !/^(?:hidden|submit|reset|button|image)$/.test(type) || t.name === "select" || t.name === "textarea") {
        const named = ["aria-label", "aria-labelledby", "title"].some((k) => t.attrs.get(k)) || t.inside.some((x) => x.name === "label") || labels.has(t.attrs.get("id") ?? "\0");
        if (!named) add({ level: "must", line: at, message: `This <${t.name}> has no label. ${t.attrs.has("placeholder") ? "A placeholder is an example, and is gone as soon as someone types. " : ""}Give it an id, and a <label for> with that id.` });
      }
      const link = t.name === "a" ? t.attrs.get("href") : void 0;
      if (link !== void 0 && nowhere(link)) add({ level: "consider", line: at, message: `This link goes nowhere. ${NOWHERE}.` });
      const around = (t.name === "a" || t.name === "button") && t.inside.findLast((x) => x.name === "a" || x.name === "button");
      if (around) add({ level: "must", line: at, message: `A <${t.name}> inside ${around.name === "a" ? "an <a>" : "a <button>"}. ${NESTED}.` });
      const icon = /^(?:button|h[1-6])$/.test(t.name) || own.some((c) => /icon/.test(c)) ? t.text.trim().match(EMOJI)?.[0] : void 0;
      if (icon) add({ level: "should", line: at, message: emoji(icon) });
    }
    for (const m of code.matchAll(/<(div|span|li|tr|td)\b[^>]*\sonclick=/gi)) add({ level: "must", line: line(m.index), message: `A <${m[1]}> with onclick can't be reached by keyboard. Use <button class="sui-button">.` });
  }
  function react(code, add) {
    const source = asModule(code);
    let tree;
    try {
      tree = parseTsx(source);
    } catch (e) {
      try {
        tree = parseTsx(code);
      } catch {
        const at = e.loc?.line ?? 1;
        add({ level: "must", line: at, message: `This doesn't parse: ${e.message.replace(/\s*\(\d+:\d+\)$/, "")}` });
        return;
      }
    }
    const ours = /* @__PURE__ */ new Map();
    const influences = /* @__PURE__ */ new Map();
    const links = /* @__PURE__ */ new Set();
    const styles = hasMarkup(tree.program) || /\bCSSProperties\b|\b(?:const|let|var)\s+\w*styles?\b/i.test(source);
    for (const n of tree.program.body) {
      if (n.type !== "ImportDeclaration") continue;
      const line = n.loc.start.line;
      const from = n.source.value;
      if (ROUTERS.test(from)) {
        for (const s of n.specifiers) if (/^(?:Nav)?Link$/.test(s.imported?.name ?? s.local.name)) links.add(s.local.name);
      }
      const file = from.match(/(?:^|\/)sansaui\/((?:blocks\/)?[\w-]+)$/)?.[1];
      if (/^@sansaui\/react/.test(from)) add({ level: "must", line, message: "@sansaui/react isn't on npm. The CLI copies the source in: import each component from @/components/sansaui/<name>." });
      if (file && !byFile.has(file)) {
        const names = n.specifiers.map((s) => s.imported?.name).filter(Boolean);
        const own2 = names.find((x) => homes[x]);
        const known2 = [...new Set((names.length ? names : [file]).map(meant).filter(Boolean))];
        const near = nearest(file, byFile.keys());
        add({ level: "must", line, message: `There is no component file "${file}".${own2 ? ` ${own2} comes from "@/components/sansaui/${homes[own2]}".` : known2.length ? ` ${known2.join(" ")}` : meant(file) ? ` ${meant(file)}` : near ? ` Did you mean ${near}?` : " Use search_components to find one."}` });
      }
      if (!file && !/^@sansaui\/react/.test(from)) continue;
      for (const s of n.specifiers) {
        const name = s.type === "ImportSpecifier" ? s.imported.name ?? s.imported.value : void 0;
        if (!name) continue;
        const list = file ? byFile.get(file) : void 0;
        if (homes[name] && !(file && also[name]?.includes(file))) ours.set(s.local.name, name);
        if (list && !list.includes(name)) {
          const known2 = homes[name] ? void 0 : meant(name), near = nearest(name, list);
          add({ level: "must", line, message: homes[name] ? `${name} comes from "@/components/sansaui/${homes[name]}", not "${from}".` : `"${from}" doesn't export ${name}.${known2 ? ` ${known2}` : near ? ` Did you mean ${near}?` : ` It exports ${list.filter((x) => components[x]).join(", ")}.`}` });
        }
      }
    }
    const text = (n) => {
      if (n?.type === "StringLiteral" || n?.type === "JSXText") return n.value;
      if (n?.type === "JSXExpressionContainer") return text(n.expression);
      if (n?.type === "TemplateLiteral" && !n.expressions.length) return n.quasis[0].value.cooked;
    };
    const tagName = (n) => n.type === "JSXIdentifier" ? n.name : n.type === "JSXMemberExpression" ? `${tagName(n.object)}.${n.property.name}` : "";
    const said = (n) => n.type === "JSXText" ? !!n.value.trim() : n.type === "JSXExpressionContainer" ? n.expression.type !== "JSXEmptyExpression" && !/^JSX/.test(n.expression.type) : n.type === "JSXElement" ? n.children.some(said) || !!n.openingElement.attributes.some((a) => ["label", "title", "children"].includes(a.name?.name)) : (n.children ?? []).some(said);
    const titled = (s, line) => s && isTitleCase(s) && add({ level: "consider", line, message: `"${s.trim()}" is in title case. Use sentence case, unless it is a name.` });
    const kind = (n) => {
      const local = tagName(n.openingElement.name);
      return ours.get(local) ?? (links.has(local) ? "Link" : local);
    };
    const attr = (n, name) => n.openingElement.attributes.find((a) => a.name?.name === name);
    function inner(n, is) {
      let found;
      for (const c of n.children ?? []) markup(c, (x) => found ??= is(x) ? x : inner(x, is));
      return found;
    }
    function markup(n, f) {
      if (n.type === "JSXElement") f(n);
      else each(n, (x) => markup(x, f));
    }
    function rivals(row) {
      const main = row.children.filter((x) => {
        const v = x.type === "JSXElement" && kind(x) === "Button" ? attr(x, "variant") : null;
        return v !== null && (!v || text(v.value) === "primary") && !attr(x, "size") && !attr(x, "disabled") && !x.openingElement.attributes.some((a) => a.type === "JSXSpreadAttribute");
      });
      if (main.length > 1) add({ level: "should", line: main[1].openingElement.loc.start.line, message: `${main.length} main buttons in one row: ${main.slice(0, 4).map((x) => `"${x.children.map(text).join("").trim() || text(attr(x, "aria-label")?.value) || "…"}"`).join(", ")}. Keep one, and make the rest variant="secondary" or "ghost".` });
    }
    function element(n, inside2) {
      const line = n.openingElement.loc.start.line;
      const local = tagName(n.openingElement.name);
      const attrs = /* @__PURE__ */ new Map();
      let spread = false;
      for (const a of n.openingElement.attributes) {
        if (a.type === "JSXSpreadAttribute") spread = true;
        else attrs.set(a.name.type === "JSXNamespacedName" ? `${a.name.namespace.name}:${a.name.name.name}` : a.name.name, a);
      }
      const at = (name2) => attrs.get(name2)?.loc.start.line ?? line;
      const what = kind(n);
      const href = text(attrs.get("href")?.value) ?? (links.has(local) ? text(attrs.get("to")?.value) : void 0);
      if (href !== void 0 && nowhere(href) && !handedOver.has(n)) add({ level: "consider", line: attrs.get("href")?.loc.start.line ?? line, message: `This link goes nowhere. ${NOWHERE}.` });
      if (PRESSED.has(what)) {
        const second = inner(n, (x) => PRESSED.has(kind(x)));
        if (second) add({ level: "must", line: second.openingElement.loc.start.line, message: `${called(kind(second))} inside ${called(what)}. ${NESTED}.`.replace(/^a/, "A") });
      }
      const icon = text(attrs.get("icon")?.value) ?? (n.children.length && (/^(?:Button|button|h[1-6])$/.test(what) || n.children.length === 1 && /^(?:span|i|div)$/.test(local)) ? text(n.children[0]) : void 0);
      const found = icon?.trim().match(EMOJI)?.[0];
      if (found && (/^(?:Button|button|h[1-6])$/.test(what) || attrs.has("icon") || !icon.replace(/[\p{Extended_Pictographic}\uFE0F\u200D\s]/gu, ""))) add({ level: "should", line, message: emoji(found) });
      if (/^h1$/.test(local)) intro(n);
      const labelled = spread || attrs.has("aria-label") || attrs.has("aria-labelledby") || attrs.has("title");
      if (/^[a-z]/.test(local)) {
        const type = text(attrs.get("type")?.value) ?? "text";
        if (["input", "select", "textarea"].includes(local) && !/^(?:hidden|submit|reset|button|image)$/.test(type) && !labelled && !["id", "hidden", "aria-hidden"].some((k) => attrs.has(k)) && !inside2.some((t) => WRAPS_LABEL.has(ours.get(t) ?? t))) add({ level: "must", line, message: `This <${local}> has no label.${attrs.has("placeholder") ? " A placeholder is an example, and is gone as soon as someone types." : ""} Put a <label> around it.` });
        const better = local === "input" ? type === "hidden" ? void 0 : INPUT[type] ?? "Input" : NATIVE[local];
        const prose = local === "table" && inside2.some((t) => (ours.get(t) ?? t) === "ArticleText");
        const file = better && !prose && homes[better];
        if (file) add({ level: "should", line, message: `<${local}${local === "input" && type !== "text" ? ` type="${type}"` : ""}> won't follow the influence. Use ${better} from "@/components/sansaui/${file}".` });
        if (local === "img" && !attrs.has("alt") && !spread) add({ level: "must", line, message: 'This image has no alt text. Say what it shows, or use alt="" if it is only decoration.' });
        if (["div", "span", "li", "tr", "td", "p", "section"].includes(local) && attrs.has("onClick") && !(attrs.has("role") && attrs.has("tabIndex")) && !spread) add({ level: "must", line, message: `A <${local}> with onClick can't be reached by keyboard. Use Button, or Link when it goes somewhere.` });
        if (/^h[1-6]$/.test(local) && n.children.length === 1) titled(text(n.children[0]), line);
        for (const k of ["fill", "stroke"]) {
          const raw = text(attrs.get(k)?.value)?.match(COLOR)?.[0];
          if (raw) drawn.push({ level: "should", line: at(k), message: `${k} uses ${raw}. ${COLOR_ADVICE}.` });
        }
        return;
      }
      const name = ours.get(local);
      const spec = name ? components[name] : void 0;
      if (!name || !spec) return;
      const takes = Object.keys(spec.props);
      for (const [prop, a] of attrs) {
        if (prop === "key" || prop === "ref" || prop.startsWith("data-")) continue;
        const p = spec.props[prop];
        if (!accepts(spec, prop)) add({ level: "must", line: at(prop), message: `${name} has no ${prop} prop${prop.includes("-") ? ", so it is dropped without a warning" : ""}. ${instead(name, spec, prop)}`.trim() });
        const v = text(a.value);
        if (p?.values && v !== void 0 && !p.values.includes(v)) add({ level: "must", line: at(prop), message: `${name} has no ${prop} "${v}". ${prop === "influence" && INFLUENCES[plain(v)] ? `Use "${INFLUENCES[plain(v)]}", which is ours for it.` : `It takes ${p.values.map((x) => `"${x}"`).join(", ")}.`}` });
        if (["title", "label", "header", "confirmLabel", "cancelLabel"].includes(prop)) titled(v, at(prop));
      }
      if (!spread) {
        const missing = takes.filter((k) => spec.props[k].required && !attrs.has(k) && !(k === "children" && n.children.length));
        const called2 = missing.map((k) => [k, [...attrs.keys()].find((a) => !spec.props[a] && PROPS[plain(a)]?.includes(k))]).filter(([, a]) => a);
        if (missing.length) add({ level: "must", line, message: `${name} needs ${missing.join(", ")}.${called2.map(([k, a]) => ` ${k} is what you called ${a}.`).join("")}` });
      }
      if (name === "Button") {
        const icon2 = attrs.has("iconOnly") || n.children.length > 0 && !n.children.some(said);
        if (icon2 && !labelled) add({ level: "must", line, message: "This button shows only an icon. Give it an aria-label that says what it does." });
        const words = n.children.map(text).filter((t) => t?.trim());
        if (words.length === 1) titled(words[0], line);
      }
      const example = text(attrs.get("placeholder")?.value);
      if (["TextField", "Textarea"].includes(name) && example && !labelled && !["label", "id"].some((k) => attrs.has(k)) && !inside2.some((t) => WRAPS_LABEL.has(ours.get(t) ?? t))) add({ level: "must", line, message: `This ${name} has only a placeholder, which is gone as soon as someone types. Give it a label.` });
      else if (["Input", "TextField", "Textarea"].includes(name) && example && text(attrs.get("aria-label")?.value) && !attrs.has("label") && text(attrs.get("type")?.value) !== "search" && !/\b(?:search|find|filter)/i.test(`${example} ${text(attrs.get("aria-label")?.value)}`) && !inside2.some((t) => WRAPS_LABEL.has(ours.get(t) ?? t) || /^t[dr]$/.test(t))) add({ level: "consider", line, message: `Once someone types, nothing on screen says what this ${name} is for. A placeholder is an example, not a label. ${name === "Input" ? 'Wrap it in <Field label="...">' : "Give it a label"}, unless there is a label next to it.` });
      if (name !== "Textarea" && LABELLED.has(name) && !labelled && !["label", "id"].some((k) => attrs.has(k)) && !inside2.some((t) => WRAPS_LABEL.has(ours.get(t) ?? t)) && !n.children.some(said)) add({ level: "must", line, message: `This ${name} has no label. ${homes.Field && name !== "Switch" ? 'Wrap it in <Field label="...">, or give' : "Give"} it an aria-label${"aria-label" in spec.props || spec.open ? "" : " on the field around it"}.` });
      if (name === "Card" && attrs.has("href") && attrs.has("action")) add({ level: "must", line, message: "A Card with href is one link, so its action is not drawn. Leave out href and link the title or a button, or leave out the action." });
      if (name === "SansaUI") {
        const v = text(attrs.get("influence")?.value);
        if (v) influences.set(v, line);
      }
    }
    function intro(h1) {
      const next = beside.get(h1);
      const words = next && tagName(next.openingElement.name) === "p" && next.children.every((c) => text(c) !== void 0) ? next.children.map(text).join(" ").trim().split(/\s+/).length : 0;
      if (words > 25) add({ level: "consider", line: next.openingElement.loc.start.line, message: `The text under the main heading is ${words} words long. Say what the product does and for whom in one or two lines, about 15 to 20 words. An article can take more.` });
    }
    const quiet = /* @__PURE__ */ new Set();
    const drawn = [];
    const handedOver = /* @__PURE__ */ new Set();
    const own = /* @__PURE__ */ new Set();
    const beside = /* @__PURE__ */ new Map();
    const lineOf = (n) => (i) => n.loc.start.line + (source.slice(n.start, n.start + i).match(/\n/g)?.length ?? 0);
    const visit = (n, inside2) => {
      let around = inside2;
      if (n.type === "JSXElement" || n.type === "JSXFragment") {
        const shown = n.children.filter((c) => c.type !== "JSXText" || c.value.trim());
        shown.forEach((c, i) => c.type === "JSXElement" && shown[i + 1]?.type === "JSXElement" && beside.set(c, shown[i + 1]));
        rivals(n);
      }
      if (n.type === "JSXAttribute" && n.name.name === "renderLink" && n.value?.expression?.type === "JSXElement") handedOver.add(n.value.expression);
      if (n.type === "JSXAttribute" && n.name.name === "render") around = [...inside2, "label"];
      if (n.type === "JSXElement") {
        element(n, inside2);
        const reach = attr(n, "tabIndex")?.value, style = attr(n, "style")?.value?.expression;
        if (reach && /^["{]?-1["}]?$/.test(source.slice(reach.start, reach.end))) for (const p of style?.properties ?? []) quiet.add(p);
        around = [...inside2, tagName(n.openingElement.name)];
      }
      if (n.type === "CallExpression") {
        const c = n.callee;
        const called2 = c.type === "Identifier" ? c.name : c.type === "MemberExpression" && c.object.name === "window" ? c.property.name : "";
        if (["alert", "confirm", "prompt"].includes(called2)) add({ level: "should", line: n.loc.start.line, message: `${called2}() opens the browser's own box. Use ${called2 === "confirm" ? "ConfirmPopover, or Dialog for a bigger decision" : called2 === "alert" ? "a toast (useToast) or Alert" : "Dialog with a Field"}.` });
      }
      if (n.type === "ObjectProperty" && n.key.name === "href" && text(n.value) !== void 0 && nowhere(text(n.value))) add({ level: "consider", line: n.loc.start.line, message: `This link goes nowhere. ${NOWHERE}.` });
      if (n.type === "ObjectProperty" && n.key.name === "icon" && EMOJI.test(text(n.value)?.trim() ?? "")) add({ level: "should", line: n.loc.start.line, message: emoji(text(n.value).trim().match(EMOJI)[0]) });
      const list = n.type === "ObjectProperty" ? n.key.name ?? n.key.value : n.type === "VariableDeclarator" ? n.id.name : void 0;
      if (/colou?rs$/i.test(String(list ?? "")) && (n.value ?? n.init)?.type === "ArrayExpression") {
        for (const o of (n.value ?? n.init).elements) {
          const keys = o?.type === "ObjectExpression" ? o.properties : [];
          if (keys.some((p) => p.key?.name === "name")) {
            for (const p of keys) if (p.key?.name === "color") own.add(p);
          }
        }
      }
      if (n.type === "ObjectProperty" && styles && !own.has(n)) {
        const key = n.key.name ?? n.key.value;
        const value = text(n.value);
        const raw = COLOR_KEY.test(key) && value !== void 0 ? value.match(COLOR)?.[0] ?? (NAMED.test(value) ? value : void 0) : void 0;
        if (raw) add({ level: "should", line: n.loc.start.line, message: `${key} uses ${raw}. ${COLOR_ADVICE}.` });
        if (SPACE_KEY.test(key)) {
          const px = n.value.type === "NumericLiteral" ? [n.value.value] : [...(value ?? "").matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
          const off = px.filter((v) => v > 2 && v % 4);
          if (off.length) add({ level: "consider", line: n.loc.start.line, message: `${key} of ${off.join(" and ")}px is off the 4px steps. Use 4, 8, 12, 16, 24 or 32.` });
        }
        if (key === "outline" && !quiet.has(n) && (value === "none" || n.value.value === 0)) add({ level: "must", line: n.loc.start.line, message: "This removes the focus outline, so people using a keyboard can't see where they are. Leave it out." });
      }
      if (n.type === "StringLiteral" || n.type === "TemplateElement") {
        const s = n.type === "StringLiteral" ? n.value : n.value.raw;
        inText(s, lineOf(n), add);
        for (const m of s.matchAll(/(?<![\w-])[a-z-]+-\[(#[0-9a-f]{3,8}|(?:rgb|hsl|oklch)a?\([^\]]*\))\]/gi)) add({ level: "should", line: lineOf(n)(m.index), message: `${m[0]} is a raw color. Use one of ours, like bg-surface, text-fg-muted or bg-accent.` });
      }
      each(n, (x) => visit(x, around));
    };
    visit(tree.program, []);
    if (drawn.length > 5) add({ level: "consider", line: Math.min(...drawn.map((f) => f.line)), message: `${drawn.length} shapes in this file have fixed colors. That is fine in a picture of something real, like a product. An icon or a chart should use color variables like var(--sui-fg) or var(--sui-accent).` });
    else drawn.forEach(add);
    if (influences.size > 1) add({ level: "should", line: [...influences.values()][1], message: `This uses ${[...influences.keys()].join(" and ")}. Keep one influence per product, set once.` });
  }
  return (code, language = languageOf(code) ?? "react") => {
    const found = [];
    const seen = /* @__PURE__ */ new Set();
    const fine = accepted(code);
    const add = (f) => {
      if (fine.has(f.line)) return;
      const key = `${f.line} ${f.message}`;
      if (!seen.has(key)) seen.add(key), found.push(f);
    };
    const line = (i) => (code.slice(0, i).match(/\n/g)?.length ?? 0) + 1;
    if (language === "react") react(code, add);
    else {
      inText(code, line, add);
      if (language === "css") {
        css(code, line, add);
        beats(code, 1, add);
      } else html(code, line, add);
    }
    const rank = { must: 0, should: 1, consider: 2 };
    return found.sort((a, b) => rank[a.level] - rank[b.level] || a.line - b.line);
  };
}

// ../../apps/web/lib/mcp/preview-report.ts
var HEADING = { must: "Must fix", should: "Should fix", consider: "Consider" };
var MOST = 30;
function inWords(list) {
  const shown = list.slice(0, MOST);
  const groups = ["must", "should", "consider"].flatMap((level) => {
    const these = shown.filter((f) => f.level === level);
    return these.length ? [`### ${HEADING[level]}

${these.map((f) => `- ${f.line ? `Line ${f.line}: ` : ""}${f.message}`).join("\n")}`] : [];
  });
  return [...groups, list.length > MOST ? `${list.length - MOST} more. Fix these first, then check again.` : ""].filter(Boolean).join("\n\n");
}

// src/check.ts
var read = (name) => JSON.parse(readFileSync(new URL(`./data/${name}.json`, import.meta.url), "utf8"));
var files = process.argv.slice(2);
if (!files.length || files.includes("--help")) {
  console.log("Usage: node check.mjs <file...>\nReads .tsx, .jsx, .ts, .js, .html and .css files that use SansaUI and lists what to fix. Nothing leaves this computer.");
  process.exit(files.length ? 0 : 2);
}
var check = createCheck({ homes: read("homes"), vars: read("vars"), ...read("checks") });
var failed = false;
for (const file of files) {
  let said;
  try {
    if (statSync(file).isDirectory()) throw new Error("This is a folder. Name the files in it.");
    const code = readFileSync(file, "utf8");
    const language = languageOf(code, file);
    if (!language) throw new Error("Only .tsx, .jsx, .ts, .js, .html and .css files can be checked.");
    const found = check(code, language);
    said = found.length ? inWords(found) : "No problems found in the code. This doesn't show how the page looks.";
  } catch (error) {
    failed = true;
    said = error.code === "ENOENT" ? "There is no such file." : error.message;
  }
  console.log(`## ${file}

${said}
`);
}
process.exitCode = failed ? 2 : 0;
