// Copies SansaUI's free files into a project. It has no network code and starts no other program.
// Source: https://sansaui.my. MIT license.

// src/add.ts
import { existsSync as existsSync7, readFileSync as readFileSync8 } from "node:fs";
import { join as join8, resolve } from "node:path";
import { parseArgs } from "node:util";

// ../cli/src/config.ts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
var CONFIG_FILE = "sansaui.json";
var INFLUENCES = ["sansa", "cupertino", "material", "fluent", "carbon", "antd", "primer", "shadcn"];
function readConfig(cwd) {
  const path = join(cwd, CONFIG_FILE);
  if (!existsSync(path)) return null;
  const raw = JSON.parse(readFileSync(path, "utf8"));
  if (!raw.componentsDir || !raw.influence) throw new Error(`${CONFIG_FILE} is missing componentsDir or influence. Run setup again.`);
  return { style: "css", ...raw };
}
function writeConfig(cwd, config) {
  const ordered = { $schema: "https://sansaui.my/schema/sansaui.json", ...config.platform ? { platform: config.platform } : {}, influence: config.influence, ...config.palette ? { palette: config.palette } : {}, ...config.fonts && Object.keys(config.fonts).length ? { fonts: config.fonts } : {}, ...config.platform ? {} : { style: config.style }, componentsDir: config.componentsDir };
  if (config.css) ordered.css = config.css;
  if (config.allStyles) ordered.allStyles = true;
  if (config.registry) ordered.registry = config.registry;
  writeFileSync(join(cwd, CONFIG_FILE), JSON.stringify(ordered, null, 2) + "\n");
}

// ../cli/src/css.ts
import { existsSync as existsSync2, mkdirSync, readFileSync as readFileSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { dirname, join as join2, relative } from "node:path";
var ENTRY = "styles/sansaui.css";
var LAYERS = "styles/layers.css";
var layersCss = "/* Your own rules for plain elements go in @layer base, where they can't change SansaUI's components. */\n@layer base, sui;\n";
var TAILWIND_ORDER = "@layer theme, base, sui, components, utilities;";
function entryCss(config, allInfluences = false) {
  const lines = [
    "/* SansaUI. Written by SansaUI's setup, which rewrites this file when you change the influence or style. */",
    `@import "./layers.css";`,
    config.style === "tailwind" ? `@import "./tailwind.css";` : `@import "./tokens.css";`,
    allInfluences ? `@import "./influences.css";` : `@import "./influence-${config.influence}.css";`,
    ...config.palette ? [`@import "./palette.css";`] : [],
    ...config.fonts ? [`@import "./fonts.css";`] : [],
    `@import "./components.css";`
  ];
  return lines.join("\n") + "\n";
}
function writeEntry(cwd, config, allInfluences = false) {
  const path = join2(cwd, config.componentsDir, ENTRY);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync2(join2(cwd, config.componentsDir, LAYERS), layersCss);
  writeFileSync2(path, entryCss(config, allInfluences));
  return path;
}
function usesAllInfluences(cwd, config) {
  const path = join2(cwd, config.componentsDir, ENTRY);
  return existsSync2(path) && readFileSync2(path, "utf8").includes(`"./influences.css"`);
}
function importLine(cwd, globalCss, componentsDir) {
  let rel = relative(dirname(join2(cwd, globalCss)), join2(cwd, componentsDir, ENTRY)).split("\\").join("/");
  if (!rel.startsWith(".")) rel = `./${rel}`;
  return `@import "${rel}";`;
}
function addImport(cwd, globalCss, componentsDir) {
  const path = join2(cwd, globalCss);
  const line = importLine(cwd, globalCss, componentsDir);
  const source = existsSync2(path) ? readFileSync2(path, "utf8") : "";
  if (source.includes(line) || source.includes(ENTRY)) return false;
  const lines = source.split("\n");
  let at = 0;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t.startsWith("@import") || t.startsWith("@charset") || t.startsWith("@use")) at = i + 1;
    else if (/^@layer [^{]*;$/.test(t)) at = i + 1;
    else if (t && !t.startsWith("/*") && !t.startsWith("*") && !t.startsWith("//")) break;
  }
  lines.splice(at, 0, line);
  writeFileSync2(path, lines.join("\n"));
  return true;
}
var hasTailwind = (css) => /@import\s+["']tailwindcss/.test(css);
function addTailwind(cwd, globalCss) {
  const path = join2(cwd, globalCss);
  const source = existsSync2(path) ? readFileSync2(path, "utf8") : "";
  if (hasTailwind(source)) return false;
  mkdirSync(dirname(path), { recursive: true });
  const charset = source.match(/^\s*@charset[^;]*;\s*/)?.[0] ?? "";
  writeFileSync2(path, `${charset}@import "tailwindcss";
${source.slice(charset.length)}`);
  return true;
}
function addTailwindOrder(cwd, globalCss) {
  const path = join2(cwd, globalCss);
  const source = existsSync2(path) ? readFileSync2(path, "utf8") : "";
  if (!hasTailwind(source) || /@layer[^;{]*\bsui\b[^;{]*;/.test(source)) return false;
  const charset = source.match(/^\s*@charset[^;]*;\s*/)?.[0] ?? "";
  writeFileSync2(path, `${charset}${TAILWIND_ORDER}
${source.slice(charset.length)}`);
  return true;
}

// ../cli/src/project.ts
import { existsSync as existsSync3, readFileSync as readFileSync3, writeFileSync as writeFileSync3 } from "node:fs";
import { join as join3 } from "node:path";
var VITE_TARGET = 'build: { cssTarget: ["chrome123", "edge123", "firefox120", "safari17.5"] }';
var NEXT_TARGET = '"browserslist": ["chrome 123", "edge 123", "firefox 120", "safari 17.5"]';
var VITE_CONFIG = ["vite.config.ts", "vite.config.mts", "vite.config.js", "vite.config.mjs"];
function readPackageJson(cwd) {
  const path = join3(cwd, "package.json");
  if (!existsSync3(path)) return null;
  return JSON.parse(readFileSync3(path, "utf8"));
}
var GLOBAL_CSS = [
  "app/globals.css",
  "src/app/globals.css",
  "styles/globals.css",
  "src/styles/globals.css",
  "app/app.css",
  "src/index.css",
  "src/styles.css",
  "src/global.css",
  "src/styles/global.css",
  "app/root.css",
  "src/App.css",
  "index.css"
];
function detectPackageManager(cwd, pkg, userAgent = process.env.npm_config_user_agent ?? "") {
  return statedPackageManager(cwd, pkg) ?? ["pnpm", "yarn", "bun"].find((pm) => userAgent.startsWith(pm)) ?? "npm";
}
function statedPackageManager(cwd, pkg) {
  const field = pkg?.packageManager?.split("@")[0];
  if (field === "pnpm" || field === "yarn" || field === "bun" || field === "npm") return field;
  for (let dir = cwd, i = 0; i < 4; i++, dir = join3(dir, "..")) {
    if (existsSync3(join3(dir, "pnpm-lock.yaml"))) return "pnpm";
    if (existsSync3(join3(dir, "bun.lockb")) || existsSync3(join3(dir, "bun.lock"))) return "bun";
    if (existsSync3(join3(dir, "yarn.lock"))) return "yarn";
    if (existsSync3(join3(dir, "package-lock.json"))) return "npm";
  }
}
var POSTCSS_CONFIG = ["postcss.config.mjs", "postcss.config.js", "postcss.config.cjs", "postcss.config.ts", "postcss.config.mts", ".postcssrc", ".postcssrc.json", ".postcssrc.js", ".postcssrc.cjs", ".postcssrc.mjs", ".postcssrc.yml", ".postcssrc.yaml"];
var TAILWIND_PACKAGES = ["tailwindcss@^4", "@tailwindcss/postcss@^4"];
function postcssConfig(cwd) {
  const file = POSTCSS_CONFIG.find((f) => existsSync3(join3(cwd, f)));
  return file ?? (readPackageJson(cwd) && "postcss" in readPackageJson(cwd) ? "package.json" : null);
}
function missingBuildTarget(cwd, framework, pkg) {
  if (framework === "next") {
    const set = pkg.browserslist !== void 0 || [".browserslistrc", "browserslist"].some((f) => existsSync3(join3(cwd, f)));
    return set ? null : { file: "package.json", line: NEXT_TARGET };
  }
  const file = VITE_CONFIG.find((f) => existsSync3(join3(cwd, f)));
  return file && !readFileSync3(join3(cwd, file), "utf8").includes("cssTarget") ? { file, line: VITE_TARGET } : null;
}
function writeBuildTarget(cwd, target) {
  const path = join3(cwd, target.file);
  const source = readFileSync3(path, "utf8");
  if (target.file === "package.json") {
    const indent = source.match(/^([ \t]+)"/m)?.[1] ?? "  ";
    const pkg = JSON.parse(source);
    writeFileSync3(path, JSON.stringify({ ...pkg, ...JSON.parse(`{${target.line}}`) }, null, indent) + "\n");
    return true;
  }
  const m = source.match(/export default defineConfig\(\{\s*\n([ \t]*)plugins: \[[^\]\n]*\],?[ \t]*\n\}\);?\s*$/);
  if (!m) return false;
  const quote = /from '/.test(source) ? target.line.replaceAll('"', "'") : target.line;
  writeFileSync3(path, source.replace(/(plugins: \[[^\]\n]*\]),?[ \t]*\n(\}\);?\s*)$/, `$1,
${m[1]}${quote},
$2`));
  return true;
}
function detectProject(cwd) {
  const pkg = readPackageJson(cwd);
  if (!pkg) throw new Error(`No package.json in ${cwd}. Name the project's folder with --project.`);
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const has = (name) => name in deps;
  const any = (...files) => files.some((f) => existsSync3(join3(cwd, f)));
  let framework = "unknown";
  if (has("next")) framework = "next";
  else if (has("@tanstack/react-start")) framework = "tanstack-start";
  else if (has("@react-router/dev") || has("@remix-run/react")) framework = "react-router";
  else if (has("astro")) framework = "astro";
  else if (has("gatsby")) framework = "gatsby";
  else if (has("vite") || any("vite.config.ts", "vite.config.js", "vite.config.mjs")) framework = "vite";
  let tailwind = false;
  const tw = deps.tailwindcss ?? deps["@tailwindcss/vite"] ?? deps["@tailwindcss/postcss"];
  if (tw) {
    const major = Number(tw.replace(/^[^\d]*/, "").split(".")[0]);
    tailwind = has("@tailwindcss/vite") || has("@tailwindcss/postcss") || major >= 4 || tw === "latest" ? "v4" : "v3";
  }
  const globalCss = GLOBAL_CSS.find((f) => existsSync3(join3(cwd, f))) ?? null;
  return {
    cwd,
    framework,
    typescript: any("tsconfig.json") || has("typescript"),
    tailwind,
    packageManager: detectPackageManager(cwd, pkg),
    packageManagerGuessed: !statedPackageManager(cwd, pkg),
    srcDir: existsSync3(join3(cwd, "src")),
    globalCss,
    buildTarget: missingBuildTarget(cwd, framework, pkg),
    hasReact: has("react"),
    installed: new Set(Object.keys(deps)),
    aliasAt: ["tsconfig.json", "tsconfig.app.json", "jsconfig.json"].some((f) => existsSync3(join3(cwd, f)) && readFileSync3(join3(cwd, f), "utf8").includes('"@/*"'))
  };
}
function defaultComponentsDir(project) {
  return project.srcDir ? "src/components/sansaui" : "components/sansaui";
}
function installCommand(pm, packages2, dev = false) {
  const verb = pm === "npm" ? "install" : "add";
  const flag = dev ? pm === "npm" ? "--save-dev" : "-D" : [];
  return [pm, [verb, ...[].concat(flag), ...packages2]];
}

// ../cli/src/native/app.ts
function isPhone(cwd) {
  const config = readConfig(cwd);
  if (config) return config.platform === "native";
  const pkg = readPackageJson(cwd), deps = { ...pkg?.dependencies, ...pkg?.devDependencies };
  return "expo" in deps || "react-native" in deps && !("next" in deps) && !("vite" in deps);
}

// ../cli/src/palette.ts
import { mkdirSync as mkdirSync2, writeFileSync as writeFileSync4 } from "node:fs";
import { dirname as dirname2, join as join4 } from "node:path";

// ../tokens/src/color.ts
var oklch = (l, c, h, alpha) => alpha === void 0 ? { l, c, h } : { l, c, h, alpha };
function toLinearSrgb({ l, c, h }) {
  const hr = h * Math.PI / 180;
  const a = c * Math.cos(hr);
  const b = c * Math.sin(hr);
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;
  const L = l_ ** 3, M = m_ ** 3, S = s_ ** 3;
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S
  ];
}
var EPSILON = 1e-5;
function inSrgbGamut(color2) {
  return toLinearSrgb(color2).every((v) => v >= -EPSILON && v <= 1 + EPSILON);
}
function toGamut(color2) {
  if (inSrgbGamut(color2)) return color2;
  let low = 0, high = color2.c;
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (inSrgbGamut({ ...color2, c: mid })) low = mid;
    else high = mid;
  }
  return { ...color2, c: low };
}
function luminance(color2) {
  const [r, g2, b] = toLinearSrgb(color2).map((v) => Math.min(1, Math.max(0, v)));
  return 0.2126 * r + 0.7152 * g2 + 0.0722 * b;
}
function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
var encode = (v) => {
  const x = Math.min(1, Math.max(0, v));
  return x <= 31308e-7 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
};
function toHex(color2) {
  const hex = toLinearSrgb(color2).map((v) => Math.round(encode(v) * 255).toString(16).padStart(2, "0")).join("");
  const alpha = color2.alpha === void 0 || color2.alpha >= 1 ? "" : Math.round(color2.alpha * 255).toString(16).padStart(2, "0");
  return `#${hex}${alpha}`;
}
var round = (v, digits) => Number(v.toFixed(digits));
function toCss(color2) {
  const l = `${round(color2.l * 100, 2)}%`;
  const c = round(color2.c, 4);
  const h = c === 0 ? 0 : round(color2.h, 2);
  const alpha = color2.alpha === void 0 || color2.alpha >= 1 ? "" : ` / ${round(color2.alpha, 3)}`;
  return `oklch(${l} ${c} ${h}${alpha})`;
}

// ../tokens/src/personalities/shared.ts
var baseText = {
  "display-lg": { size: 3.5, lineHeight: 1.04, tracking: -0.035, weight: 600, family: "display" },
  "display-md": { size: 2.5, lineHeight: 1.08, tracking: -0.03, weight: 600, family: "display" },
  "display-sm": { size: 1.875, lineHeight: 1.15, tracking: -0.022, weight: 600, family: "display" },
  title: { size: 1.25, lineHeight: 1.35, tracking: -0.014, weight: 600, family: "sans" },
  heading: { size: 1.0625, lineHeight: 1.4, tracking: -0.01, weight: 600, family: "sans" },
  body: { size: 0.9375, lineHeight: 1.55, tracking: -6e-3, weight: 400, family: "sans" },
  "body-sm": { size: 0.8125, lineHeight: 1.5, tracking: 0, weight: 400, family: "sans" },
  label: { size: 0.875, lineHeight: 1.3, tracking: -4e-3, weight: 500, family: "sans" },
  caption: { size: 0.75, lineHeight: 1.4, tracking: 4e-3, weight: 450, family: "sans" },
  code: { size: 0.8125, lineHeight: 1.6, tracking: 0, weight: 400, family: "mono" }
};
var systemSans = `ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
var systemSerif = `ui-serif, Georgia, "Times New Roman", serif`;
var systemMono = `ui-monospace, "SF Mono", Menlo, Consolas, monospace`;

// ../tokens/src/personalities/editorial.ts
var editorial = {
  id: "editorial",
  name: "Editorial",
  description: "Paper and ink: serif headlines, hairline rules, flat surfaces and calm, unhurried motion.",
  useFor: "Content-heavy products, research and writing tools, reports, marketing sites, premium brands.",
  defaultAccent: "ink",
  neutral: {
    light: { hue: 90, chroma: 0.01 },
    dark: { hue: 265, chroma: 8e-3 }
  },
  surfaces: {
    light: { bg: 1, bgSubtle: 2, surface: 1, surfaceRaised: 0, surfaceSunken: 2, control: 2, controlHover: 3, controlActive: 4 },
    dark: { bg: 1, bgSubtle: 2, surface: 1, surfaceRaised: 2, surfaceSunken: 0, control: 2, controlHover: 3, controlActive: 4 }
  },
  fonts: {
    sans: `"Instrument Sans Variable", "Instrument Sans", ${systemSans}`,
    display: `"Instrument Serif", ${systemSerif}`,
    mono: `"IBM Plex Mono", ${systemMono}`
  },
  text: {
    ...baseText,
    // The serif display face is set lighter, larger and a touch looser than a sans would be.
    "display-lg": { size: 3.75, lineHeight: 1.02, tracking: -0.02, weight: 400, family: "display" },
    "display-md": { size: 2.75, lineHeight: 1.06, tracking: -0.015, weight: 400, family: "display" },
    "display-sm": { size: 2, lineHeight: 1.12, tracking: -0.01, weight: 400, family: "display" },
    title: { ...baseText.title, weight: 550 },
    heading: { ...baseText.heading, weight: 550 },
    caption: { ...baseText.caption, tracking: 0.01 }
  },
  radius: { xs: 2, sm: 3, md: 4, lg: 6, xl: 8, "2xl": 12 },
  radiusRoles: { control: "md", panel: "lg", surface: "xl" },
  controlHeight: { sm: 30, md: 36, lg: 42 },
  shadowInk: { light: oklch(0.25, 0.01, 90), dark: oklch(0.05, 5e-3, 265) },
  shadows: {
    control: [{ x: 0, y: 0, blur: 0, spread: 1, tone: "edge", alpha: { light: 0.14, dark: 0.1 } }],
    resting: [{ x: 0, y: 0, blur: 0, spread: 1, tone: "edge", alpha: { light: 0.1, dark: 0.1 } }],
    raised: [
      { x: 0, y: 0, blur: 0, spread: 1, tone: "edge", alpha: { light: 0.12, dark: 0.1 } },
      { x: 0, y: 2, blur: 6, spread: -2, tone: "ink", alpha: { light: 0.06, dark: 0.4 } }
    ],
    floating: [
      { x: 0, y: 0, blur: 0, spread: 1, tone: "edge", alpha: { light: 0.12, dark: 0.1 } },
      { x: 0, y: 12, blur: 28, spread: -10, tone: "ink", alpha: { light: 0.14, dark: 0.6 } }
    ],
    overlay: [
      { x: 0, y: 0, blur: 0, spread: 1, tone: "edge", alpha: { light: 0.12, dark: 0.1 } },
      { x: 0, y: 24, blur: 56, spread: -16, tone: "ink", alpha: { light: 0.2, dark: 0.7 } }
    ],
    inset: [{ x: 0, y: 0, blur: 0, spread: 1, inset: true, tone: "edge", alpha: { light: 0.13, dark: 0.12 } }]
  },
  springs: {
    // Critically damped or slower: things arrive and stop, they never wobble.
    press: { stiffness: 600, damping: 49, mass: 1 },
    snappy: { stiffness: 460, damping: 43, mass: 1 },
    smooth: { stiffness: 220, damping: 30, mass: 1 },
    morph: { stiffness: 320, damping: 36, mass: 1 },
    bouncy: { stiffness: 300, damping: 28, mass: 1 }
  },
  durations: { instant: 110, fast: 170, base: 250, slow: 400, slower: 600 },
  easings: {
    standard: [0.25, 0.1, 0.25, 1],
    enter: [0.22, 1, 0.36, 1],
    exit: [0.55, 0, 1, 0.45],
    emphasized: [0.65, 0, 0.35, 1]
  }
};

// ../tokens/src/personalities/grove.ts
var grove = {
  id: "grove",
  name: "Grove",
  description: "Forest ink and warm paper: serif headlines, hairline rules, copper highlights and calm motion.",
  useFor: "Marketing sites, research and AI products that want warmth and depth instead of the usual grey.",
  defaultAccent: "copper",
  neutral: {
    light: {
      hue: 95,
      chroma: 0.022,
      lightness: [0.985, 0.962, 0.942, 0.922, 0.902, 0.88, 0.85, 0.805, 0.735, 0.64, 0.51, 0.45, 0.27],
      steps: { 0: { c: 8e-3 }, 10: { h: 160, c: 0.03 }, 11: { h: 160, c: 0.034 }, 12: { h: 163, c: 0.04 } }
    },
    dark: {
      hue: 160,
      chroma: 0.034,
      lightness: [0.17, 0.2, 0.232, 0.25, 0.28, 0.305, 0.33, 0.375, 0.45, 0.56, 0.702, 0.786, 0.924],
      steps: { 0: { c: 0.018 }, 1: { c: 0.02 }, 10: { c: 0.024 }, 11: { c: 0.018 }, 12: { h: 95, c: 0.016 } }
    }
  },
  surfaces: {
    light: { bg: 1, bgSubtle: 2, surface: 1, surfaceRaised: 0, surfaceSunken: 2, control: 2, controlHover: 3, controlActive: 4 },
    dark: { bg: 1, bgSubtle: 2, surface: 1, surfaceRaised: 2, surfaceSunken: 0, control: 2, controlHover: 3, controlActive: 4 }
  },
  fonts: {
    // Geist stands in where Switzer's host is blocked, as it is for a page made in a chat.
    sans: `"Switzer", "Switzer-Variable", "Geist", "Geist Variable", ${systemSans}`,
    display: `"Newsreader", "Newsreader Variable", "Iowan Old Style", ${systemSerif}`,
    mono: `"IBM Plex Mono", ${systemMono}`
  },
  text: {
    ...baseText,
    // Newsreader is set at a book-like medium weight, drawn slightly tight, with its optical sizes doing the rest.
    "display-lg": { size: 3.75, lineHeight: 1.02, tracking: -0.015, weight: 500, family: "display" },
    "display-md": { size: 2.75, lineHeight: 1.1, tracking: -0.012, weight: 500, family: "display" },
    "display-sm": { size: 2, lineHeight: 1.15, tracking: -8e-3, weight: 500, family: "display" },
    title: { ...baseText.title, weight: 550 },
    heading: { ...baseText.heading, weight: 550 },
    caption: { ...baseText.caption, tracking: 0.01 }
  },
  // Soft, generous corners: controls 12, panels 16, surfaces 22, page sections 30.
  radius: { xs: 6, sm: 9, md: 12, lg: 16, xl: 22, "2xl": 30 },
  radiusRoles: { control: "md", panel: "lg", surface: "xl" },
  controlHeight: { sm: 30, md: 36, lg: 42 },
  shadowInk: { light: oklch(0.27, 0.03, 160), dark: oklch(0.08, 0.02, 160) },
  shadows: {
    control: [{ x: 0, y: 0, blur: 0, spread: 1, tone: "edge", alpha: { light: 0.14, dark: 0.1 } }],
    resting: [{ x: 0, y: 0, blur: 0, spread: 1, tone: "edge", alpha: { light: 0.1, dark: 0.1 } }],
    raised: [
      { x: 0, y: 0, blur: 0, spread: 1, tone: "edge", alpha: { light: 0.08, dark: 0.08 } },
      { x: 0, y: 1, blur: 2, spread: 0, tone: "ink", alpha: { light: 0.04, dark: 0.3 } },
      { x: 0, y: 10, blur: 30, spread: -12, tone: "ink", alpha: { light: 0.1, dark: 0.45 } }
    ],
    floating: [
      { x: 0, y: 0, blur: 0, spread: 1, tone: "edge", alpha: { light: 0.08, dark: 0.1 } },
      { x: 0, y: 16, blur: 40, spread: -12, tone: "ink", alpha: { light: 0.16, dark: 0.6 } }
    ],
    overlay: [
      { x: 0, y: 0, blur: 0, spread: 1, tone: "edge", alpha: { light: 0.12, dark: 0.1 } },
      { x: 0, y: 24, blur: 56, spread: -16, tone: "ink", alpha: { light: 0.2, dark: 0.7 } }
    ],
    inset: [{ x: 0, y: 0, blur: 0, spread: 1, inset: true, tone: "edge", alpha: { light: 0.13, dark: 0.12 } }]
  },
  springs: {
    // Critically damped or slower: things arrive and stop, they never wobble.
    press: { stiffness: 600, damping: 49, mass: 1 },
    snappy: { stiffness: 460, damping: 43, mass: 1 },
    smooth: { stiffness: 220, damping: 30, mass: 1 },
    morph: { stiffness: 320, damping: 36, mass: 1 },
    bouncy: { stiffness: 300, damping: 28, mass: 1 }
  },
  durations: { instant: 110, fast: 170, base: 250, slow: 400, slower: 600 },
  easings: {
    standard: [0.25, 0.1, 0.25, 1],
    enter: [0.22, 1, 0.36, 1],
    exit: [0.55, 0, 1, 0.45],
    emphasized: [0.65, 0, 0.35, 1]
  }
};

// ../tokens/src/personalities/tactile.ts
var tactile = {
  id: "tactile",
  name: "Tactile",
  description: "Warm, softly lit surfaces with real depth and springy, physical motion.",
  useFor: "Product apps, AI assistants, consumer tools, dashboards that should feel friendly and crafted.",
  defaultAccent: "iris",
  neutral: {
    light: { hue: 75, chroma: 8e-3 },
    dark: { hue: 60, chroma: 6e-3 }
  },
  surfaces: {
    light: { bg: 2, bgSubtle: 3, surface: 1, surfaceRaised: 0, surfaceSunken: 3, control: 3, controlHover: 4, controlActive: 5 },
    dark: { bg: 1, bgSubtle: 2, surface: 2, surfaceRaised: 3, surfaceSunken: 0, control: 3, controlHover: 4, controlActive: 5 }
  },
  fonts: {
    sans: `"Figtree Variable", "Figtree", ${systemSans}`,
    display: `"Figtree Variable", "Figtree", ${systemSans}`,
    mono: `"JetBrains Mono Variable", "JetBrains Mono", ${systemMono}`
  },
  text: {
    ...baseText,
    "display-lg": { ...baseText["display-lg"], weight: 650 },
    "display-md": { ...baseText["display-md"], weight: 650 }
  },
  radius: { xs: 6, sm: 8, md: 11, lg: 15, xl: 21, "2xl": 28 },
  radiusRoles: { control: "md", panel: "lg", surface: "xl" },
  controlHeight: { sm: 32, md: 38, lg: 44 },
  shadowInk: { light: oklch(0.3, 0.025, 60), dark: oklch(0.08, 0.01, 60) },
  shadows: {
    // Buttons and toggles: a lit top edge, a hairline, and a tight contact shadow.
    control: [
      { x: 0, y: 1, blur: 0, spread: 0, inset: true, tone: "light", alpha: { light: 0.6, dark: 0.07 } },
      { x: 0, y: 0, blur: 0, spread: 1, tone: "ink", alpha: { light: 0.08, dark: 0.55 } },
      { x: 0, y: 1, blur: 2, spread: 0, tone: "ink", alpha: { light: 0.08, dark: 0.4 } }
    ],
    resting: [
      { x: 0, y: 0, blur: 0, spread: 1, tone: "ink", alpha: { light: 0.055, dark: 0.5 } },
      { x: 0, y: 1, blur: 2, spread: 0, tone: "ink", alpha: { light: 0.045, dark: 0.3 } }
    ],
    raised: [
      { x: 0, y: 1, blur: 0, spread: 0, inset: true, tone: "light", alpha: { light: 0.7, dark: 0.05 } },
      { x: 0, y: 0, blur: 0, spread: 1, tone: "ink", alpha: { light: 0.06, dark: 0.55 } },
      { x: 0, y: 2, blur: 4, spread: -1, tone: "ink", alpha: { light: 0.06, dark: 0.35 } },
      { x: 0, y: 8, blur: 20, spread: -6, tone: "ink", alpha: { light: 0.1, dark: 0.5 } }
    ],
    floating: [
      { x: 0, y: 1, blur: 0, spread: 0, inset: true, tone: "light", alpha: { light: 0.7, dark: 0.06 } },
      { x: 0, y: 0, blur: 0, spread: 1, tone: "ink", alpha: { light: 0.07, dark: 0.6 } },
      { x: 0, y: 4, blur: 8, spread: -2, tone: "ink", alpha: { light: 0.07, dark: 0.4 } },
      { x: 0, y: 18, blur: 40, spread: -10, tone: "ink", alpha: { light: 0.16, dark: 0.65 } }
    ],
    overlay: [
      { x: 0, y: 1, blur: 0, spread: 0, inset: true, tone: "light", alpha: { light: 0.7, dark: 0.06 } },
      { x: 0, y: 0, blur: 0, spread: 1, tone: "ink", alpha: { light: 0.07, dark: 0.6 } },
      { x: 0, y: 8, blur: 16, spread: -4, tone: "ink", alpha: { light: 0.08, dark: 0.45 } },
      { x: 0, y: 32, blur: 72, spread: -16, tone: "ink", alpha: { light: 0.24, dark: 0.75 } }
    ],
    // Fields and wells: pressed into the surface.
    inset: [
      { x: 0, y: 1, blur: 2, spread: 0, inset: true, tone: "ink", alpha: { light: 0.07, dark: 0.35 } },
      { x: 0, y: 0, blur: 0, spread: 1, inset: true, tone: "ink", alpha: { light: 0.06, dark: 0.45 } }
    ]
  },
  springs: {
    // A press dips and lands with a hint of give (damping ratio about 0.7).
    press: { stiffness: 720, damping: 38, mass: 1 },
    snappy: { stiffness: 520, damping: 42, mass: 1 },
    smooth: { stiffness: 300, damping: 35, mass: 1 },
    morph: { stiffness: 400, damping: 38, mass: 1 },
    bouncy: { stiffness: 420, damping: 22, mass: 1 }
  },
  durations: { instant: 90, fast: 140, base: 210, slow: 340, slower: 520 },
  easings: {
    standard: [0.2, 0, 0, 1],
    enter: [0.16, 1, 0.3, 1],
    exit: [0.4, 0, 1, 1],
    emphasized: [0.3, 0, 0, 1.15]
  }
};

// ../tokens/src/personalities/index.ts
var defaultPersonality = grove;

// ../tokens/src/scales.ts
var neutralLightness = {
  light: [1, 0.993, 0.978, 0.958, 0.938, 0.915, 0.885, 0.845, 0.775, 0.66, 0.53, 0.47, 0.22],
  dark: [0.125, 0.155, 0.185, 0.215, 0.245, 0.275, 0.31, 0.36, 0.44, 0.52, 0.64, 0.78, 0.955]
};
var neutralChroma = [0, 0.5, 0.7, 0.85, 0.95, 1, 1, 1, 0.95, 0.85, 0.8, 0.7, 0.55];
function neutralScale(def, theme) {
  const lightness = def.lightness ?? neutralLightness[theme];
  return lightness.map((l, i) => {
    const o = def.steps?.[i];
    return toGamut(oklch(o?.l ?? l, o?.c ?? def.chroma * (neutralChroma[i] ?? 1), o?.h ?? def.hue));
  });
}
var hueSteps = {
  light: {
    l: [1, 0.99, 0.975, 0.95, 0.925, 0.895, 0.86, 0.81, 0.74],
    c: [0, 0.03, 0.07, 0.16, 0.26, 0.36, 0.46, 0.6, 0.78]
  },
  dark: {
    l: [0.13, 0.17, 0.2, 0.25, 0.29, 0.33, 0.375, 0.43, 0.5],
    c: [0.04, 0.08, 0.12, 0.25, 0.35, 0.42, 0.5, 0.62, 0.8]
  }
};
function hueScale(def, theme) {
  const { l, c } = hueSteps[theme];
  const solid = def.solid[theme];
  const hover = hoverLightness(def, theme);
  const steps = [
    ...l.map((lightness, i) => [lightness, c[i] ?? 0]),
    [solid, 1],
    [hover, 1],
    theme === "light" ? [0.47, 0.85] : [0.8, 0.7],
    theme === "light" ? [0.29, 0.45] : [0.945, 0.25]
  ];
  return steps.map(([lightness, share]) => toGamut(oklch(lightness, def.chroma * share, def.hue)));
}
function hoverLightness(def, theme) {
  const solid = def.solid[theme];
  if (solid > 0.7 || theme === "light") return solid - (solid > 0.7 ? 0.04 : 0.045);
  const white2 = oklch(1, 0, 0);
  const at = (l) => toGamut(oklch(l, def.chroma, def.hue));
  let low = solid, high = solid + 0.05;
  if (contrast(white2, at(high)) >= 4.6) return high;
  for (let i = 0; i < 20; i++) {
    const mid = (low + high) / 2;
    if (contrast(white2, at(mid)) >= 4.6) low = mid;
    else high = mid;
  }
  return low - solid >= 0.02 ? low : solid - 0.035;
}
var step = (scale, s) => {
  const color2 = scale[s];
  if (!color2) throw new Error(`Scale has no step ${s}`);
  return color2;
};
var accents = {
  iris: { label: "Iris", hue: 278, chroma: 0.2, solid: { light: 0.52, dark: 0.54 } },
  blue: { label: "Blue", hue: 252, chroma: 0.19, solid: { light: 0.53, dark: 0.55 } },
  teal: { label: "Teal", hue: 188, chroma: 0.12, solid: { light: 0.5, dark: 0.52 } },
  green: { label: "Green", hue: 150, chroma: 0.15, solid: { light: 0.5, dark: 0.52 } },
  amber: { label: "Amber", hue: 75, chroma: 0.16, solid: { light: 0.56, dark: 0.56 } },
  ember: { label: "Ember", hue: 42, chroma: 0.19, solid: { light: 0.54, dark: 0.55 } },
  copper: { label: "Copper", hue: 53, chroma: 0.1, solid: { light: 0.52, dark: 0.56 } },
  rose: { label: "Rose", hue: 10, chroma: 0.2, solid: { light: 0.53, dark: 0.55 } },
  plum: { label: "Plum", hue: 322, chroma: 0.17, solid: { light: 0.5, dark: 0.53 } },
  ink: { label: "Ink", hue: 270, chroma: 0.012, solid: { light: 0.24, dark: 0.55 } }
};
var statuses = {
  success: { hue: 152, chroma: 0.15, solid: { light: 0.5, dark: 0.52 } },
  warning: { hue: 72, chroma: 0.16, solid: { light: 0.79, dark: 0.79 } },
  danger: { hue: 24, chroma: 0.2, solid: { light: 0.53, dark: 0.55 } },
  info: { hue: 245, chroma: 0.16, solid: { light: 0.52, dark: 0.55 } }
};
var aiRoles = {
  reasoning: { hue: 300, chroma: 0.12, solid: { light: 0.52, dark: 0.56 } },
  tool: { hue: 205, chroma: 0.1, solid: { light: 0.52, dark: 0.56 } }
};
var dataHues = [
  { hue: 258, chroma: 0.17, l: { light: 0.56, dark: 0.64 } },
  // blue
  { hue: 175, chroma: 0.12, l: { light: 0.6, dark: 0.68 } },
  // teal
  { hue: 295, chroma: 0.14, l: { light: 0.54, dark: 0.6 } },
  // violet
  { hue: 55, chroma: 0.16, l: { light: 0.64, dark: 0.68 } },
  // orange
  { hue: 330, chroma: 0.16, l: { light: 0.56, dark: 0.68 } },
  // magenta
  { hue: 135, chroma: 0.14, l: { light: 0.6, dark: 0.6 } },
  // green
  { hue: 225, chroma: 0.12, l: { light: 0.62, dark: 0.64 } },
  // cyan
  { hue: 20, chroma: 0.16, l: { light: 0.58, dark: 0.56 } }
  // red
];
function dataColors(theme) {
  return dataHues.map((d) => toGamut(oklch(d.l[theme], d.chroma, d.hue)));
}

// ../tokens/src/semantic.ts
var surfaceStep = (ctx, role) => step(ctx.gray, ctx.surfaces[role]);
function onSolid(solid, hover) {
  const white2 = oklch(1, 0, 0);
  const score = (text) => Math.min(contrast(text, solid), contrast(text, hover));
  if (score(white2) >= 4.5) return white2;
  const dark = toGamut(oklch(0.2, Math.min(solid.c, 0.035), solid.h));
  return score(white2) >= score(dark) ? white2 : dark;
}
var personalityTokens = [
  { name: "canvas", group: "surface", scope: "personality", description: "The app background behind everything.", resolve: (c) => surfaceStep(c, "bg") },
  { name: "canvas-subtle", group: "surface", scope: "personality", description: "A quieter background band: sidebars, table headers, page sections.", resolve: (c) => surfaceStep(c, "bgSubtle") },
  { name: "surface", group: "surface", scope: "personality", description: "Cards and panels that sit on the canvas.", resolve: (c) => surfaceStep(c, "surface") },
  { name: "surface-raised", group: "surface", scope: "personality", description: "Floating layers: menus, popovers, dialogs, toasts. Pair with a floating or overlay shadow.", resolve: (c) => surfaceStep(c, "surfaceRaised") },
  { name: "surface-sunken", group: "surface", scope: "personality", description: "Wells pressed into a surface: code blocks, inputs on cards, tracks.", resolve: (c) => surfaceStep(c, "surfaceSunken") },
  { name: "control", group: "surface", scope: "personality", description: "Resting fill of secondary buttons, chips, segmented tracks and toggles.", resolve: (c) => surfaceStep(c, "control") },
  { name: "control-hover", group: "surface", scope: "personality", description: "Hover fill for controls and list rows.", resolve: (c) => surfaceStep(c, "controlHover") },
  { name: "control-active", group: "surface", scope: "personality", description: "Pressed or selected fill for controls and list rows.", resolve: (c) => surfaceStep(c, "controlActive") },
  { name: "scrim", group: "surface", scope: "personality", description: "The dimming layer behind modal dialogs and sheets.", resolve: (c) => c.theme === "light" ? { ...step(c.gray, 12), alpha: 0.32 } : oklch(0, 0, 0, 0.62) },
  { name: "fg", group: "text", scope: "personality", description: "Primary text and icons. Clears 7:1 on every surface.", resolve: (c) => step(c.gray, 12) },
  { name: "fg-muted", group: "text", scope: "personality", description: "Secondary text: descriptions, metadata, inactive tabs. Clears 4.5:1 on every surface.", resolve: (c) => step(c.gray, 11) },
  { name: "fg-subtle", group: "text", scope: "personality", description: "Placeholders, line numbers and hints only. Clears 4.5:1 on every surface and on controls; use `fg-muted` for text a person must read.", resolve: (c) => step(c.gray, 10) },
  { name: "fg-disabled", group: "text", scope: "personality", description: "Disabled labels and icons. Exempt from contrast rules, so pair with a disabled state.", resolve: (c) => step(c.gray, 9) },
  { name: "fg-inverse", group: "text", scope: "personality", description: "Text on an `fg` colored fill, such as a tooltip or an inverted badge.", resolve: (c) => step(c.gray, c.theme === "light" ? 0 : 1) },
  { name: "border-subtle", group: "border", scope: "personality", description: "Dividers inside a surface: list separators, table rows.", resolve: (c) => step(c.gray, 5) },
  { name: "border", group: "border", scope: "personality", description: "Default edges of cards, inputs and panels.", resolve: (c) => step(c.gray, 6) },
  { name: "border-strong", group: "border", scope: "personality", description: "Edges that must stand out: hovered inputs, selected cards, unchecked checkboxes.", resolve: (c) => step(c.gray, 8) }
];
var referenceSurface = { light: oklch(0.958, 0, 0), dark: oklch(0.24, 0, 0) };
var bandFill = (accent) => toGamut(oklch(0.3, Math.min(accent.c * 0.62, 0.105), accent.h));
var accentTokens = [
  { name: "accent", group: "accent", scope: "accent", description: "Solid brand fill: the primary button, the one most important action on a view.", resolve: (c) => step(c.scale, 9) },
  { name: "accent-hover", group: "accent", scope: "accent", description: "Hover state of `accent` fills.", resolve: (c) => step(c.scale, 10) },
  { name: "accent-fg", group: "accent", scope: "accent", description: "Text and icons on `accent` and `accent-hover`. Clears 4.5:1.", resolve: (c) => onSolid(step(c.scale, 9), step(c.scale, 10)) },
  { name: "accent-subtle", group: "accent", scope: "accent", description: "A tinted background: selected rows, active nav items, soft badges.", resolve: (c) => step(c.scale, 3) },
  { name: "accent-subtle-hover", group: "accent", scope: "accent", description: "Hover state of `accent-subtle`.", resolve: (c) => step(c.scale, 4) },
  { name: "accent-border", group: "accent", scope: "accent", description: "Edges in the accent hue: selected cards, highlighted inputs.", resolve: (c) => step(c.scale, 7) },
  { name: "accent-text", group: "accent", scope: "accent", description: "Accent colored text and links. Clears 4.5:1 on every surface and on `accent-subtle`.", resolve: (c) => step(c.scale, 11) },
  {
    name: "accent-control",
    group: "accent",
    scope: "accent",
    description: "Fill of checked checkboxes, switches, radios and slider ranges. Clears 3:1 against any surface, even when the accent is a light color.",
    resolve: (c) => contrast(step(c.scale, 9), referenceSurface[c.theme]) >= 3 ? step(c.scale, 9) : step(c.scale, 11)
  },
  {
    name: "accent-control-fg",
    group: "accent",
    scope: "accent",
    description: "The check, dot or glyph drawn on `accent-control`.",
    resolve: (c) => {
      const fill = contrast(step(c.scale, 9), referenceSurface[c.theme]) >= 3 ? step(c.scale, 9) : step(c.scale, 11);
      return onSolid(fill, fill);
    }
  },
  { name: "band", group: "accent", scope: "accent", description: "A deep fill for a full-width section of a website, the same in light and dark. Text on it is `band-fg`.", resolve: (c) => bandFill(step(c.scale, 9)) },
  { name: "band-fg", group: "accent", scope: "accent", description: "Text and icons on `band`. Clears 7:1.", resolve: (c) => toGamut(oklch(0.97, Math.min(step(c.scale, 9).c * 0.1, 0.012), step(c.scale, 9).h)) },
  { name: "band-fg-muted", group: "accent", scope: "accent", description: "Secondary text on `band`. Clears 4.5:1.", resolve: (c) => toGamut(oklch(0.84, Math.min(step(c.scale, 9).c * 0.3, 0.04), step(c.scale, 9).h)) },
  { name: "focus", group: "accent", scope: "accent", description: "Keyboard focus outline. Clears 3:1 on every surface. Use with `outline`, never only a color change.", resolve: (c) => step(c.scale, 11) },
  { name: "selection", group: "accent", scope: "accent", description: "Text selection highlight (`::selection`).", resolve: (c) => step(c.scale, 5) },
  { name: "ai-user", group: "ai", scope: "accent", description: "Background of the person's own messages in a conversation.", resolve: (c) => step(c.scale, 3) }
];
var hueRoleTokens = (prefix2, label, group, solidRoles) => [
  ...solidRoles ? [
    { name: prefix2, group, scope: "global", description: `Solid ${label} fill: buttons, strong badges, bars.`, resolve: (c) => step(c.scale, 9) },
    { name: `${prefix2}-fg`, group, scope: "global", description: `Text on the solid ${label} fill.`, resolve: (c) => onSolid(step(c.scale, 9), step(c.scale, 10)) }
  ] : [],
  { name: `${prefix2}-subtle`, group, scope: "global", description: `Soft ${label} background: banners, inline messages, soft badges.`, resolve: (c) => step(c.scale, 3) },
  { name: `${prefix2}-border`, group, scope: "global", description: `${label[0]?.toUpperCase()}${label.slice(1)} edges on subtle fills.`, resolve: (c) => step(c.scale, 6) },
  { name: `${prefix2}-text`, group, scope: "global", description: `${label[0]?.toUpperCase()}${label.slice(1)} text and icons on surfaces and on the subtle fill.`, resolve: (c) => step(c.scale, 11) }
];
var statusLabels = { success: "success", warning: "warning", danger: "danger (errors, destructive actions)", info: "info" };
var globalHueTokens = [
  ...Object.keys(statuses).map((key) => ({ def: statuses[key], tokens: hueRoleTokens(key, statusLabels[key], "status", true) })),
  { def: aiRoles.reasoning, tokens: hueRoleTokens("ai-reasoning", "model reasoning (thinking traces)", "ai", false) },
  { def: aiRoles.tool, tokens: hueRoleTokens("ai-tool", "tool call (the model acting)", "ai", false) }
];
var dataTokens = dataColors("light").map((_, i) => ({
  name: `data-${i + 1}`,
  group: "data",
  scope: "global",
  description: `Chart series ${i + 1}. Use in order; each clears 3:1 on the canvas.`
}));
var rampTokens = [
  ...[1, 2, 3, 4, 5].map((n) => ({ name: `seq-${n}`, group: "data", scope: "global", description: `Sequential step ${n} of 5 (blue), for heatmaps and magnitudes; higher is stronger.` })),
  ...[1, 2, 3, 4].map((n) => ({ name: `div-below-${n}`, group: "data", scope: "global", description: `Diverging step ${n} of 4 below the midpoint (gold); higher is further below.` })),
  ...[1, 2, 3, 4].map((n) => ({ name: `div-above-${n}`, group: "data", scope: "global", description: `Diverging step ${n} of 4 above the midpoint (blue); higher is further above.` }))
];
var semanticColors = [
  ...personalityTokens,
  ...accentTokens,
  ...globalHueTokens.flatMap((g2) => g2.tokens),
  ...dataTokens,
  ...rampTokens
].map(({ name, group, scope, description }) => ({ name, group, scope, description }));
function resolvePersonalityColors(p, theme) {
  const gray = neutralScale(p.neutral[theme], theme);
  const ctx = { theme, gray, surfaces: p.surfaces[theme] };
  return { gray, colors: Object.fromEntries(personalityTokens.map((t) => [t.name, t.resolve(ctx)])) };
}
function resolveAccentDef(def, theme) {
  const scale = hueScale(def, theme);
  return { scale, colors: Object.fromEntries(accentTokens.map((t) => [t.name, t.resolve({ theme, scale })])) };
}
var contrastRules = [
  { fg: "fg", on: ["canvas", "canvas-subtle", "surface", "surface-raised", "surface-sunken", "control", "control-hover", "control-active"], min: 7 },
  { fg: "fg-muted", on: ["canvas", "canvas-subtle", "surface", "surface-raised", "surface-sunken", "control", "control-hover"], min: 4.5 },
  { fg: "fg-subtle", on: ["canvas", "canvas-subtle", "surface", "surface-raised", "surface-sunken", "control"], min: 4.5 },
  { fg: "fg-inverse", on: ["fg"], min: 7 },
  { fg: "accent-fg", on: ["accent", "accent-hover"], min: 4.5 },
  { fg: "band-fg", on: ["band"], min: 7 },
  { fg: "band-fg-muted", on: ["band"], min: 4.5 },
  { fg: "accent-text", on: ["canvas", "canvas-subtle", "surface", "surface-raised", "accent-subtle"], min: 4.5 },
  { fg: "accent-control", on: ["canvas", "canvas-subtle", "surface", "surface-raised", "control"], min: 3 },
  { fg: "accent-control-fg", on: ["accent-control"], min: 3 },
  { fg: "focus", on: ["canvas", "canvas-subtle", "surface", "surface-raised", "control"], min: 3 },
  { fg: "fg", on: ["ai-user", "accent-subtle"], min: 7 },
  ...["success", "warning", "danger", "info"].flatMap((s) => [
    { fg: `${s}-fg`, on: [s], min: 4.5 },
    { fg: `${s}-text`, on: ["canvas", "surface", "surface-raised", `${s}-subtle`], min: 4.5 }
  ]),
  ...["ai-reasoning", "ai-tool"].map((r) => ({ fg: `${r}-text`, on: ["canvas", "surface", `${r}-subtle`], min: 4.5 })),
  ...dataTokens.map((d) => ({ fg: d.name, on: ["canvas", "surface"], min: 3 }))
];

// ../tokens/src/vars.ts
var prefix = "--sui-";
var accentIds = Object.keys(accents);

// ../tokens/src/palettes.ts
var tintChroma = { none: 4e-3, soft: 0.014, rich: 0.03 };
function hexToOklch(hex) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`"${hex}" isn't a hex color like #569C68.`);
  let h = m[1];
  if (h.length === 3) h = h.split("").map((ch) => ch + ch).join("");
  const lin = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const [r, g2, b] = lin;
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363434296 * g2 + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g2 + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g2 + 0.6299787005 * b);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675776 * s_;
  const C = Math.hypot(A, B);
  const H = C < 1e-4 ? 0 : (Math.atan2(B, A) * 180 / Math.PI + 360) % 360;
  return oklch(L, C, H);
}
var white = oklch(1, 0, 0);
function whiteSafe(hue, chroma, want) {
  let l = Math.min(want, 0.62);
  while (l > 0.3 && contrast(white, toGamut(oklch(l, chroma, hue))) < 4.6) l -= 5e-3;
  return Math.round(l * 1e3) / 1e3;
}
function buildPalette(source) {
  const brand = hexToOklch(source.accent);
  const chroma = Math.max(brand.c, 0.03);
  const accentDef = {
    hue: brand.h,
    chroma,
    solid: { light: whiteSafe(brand.h, chroma, Math.min(brand.l, 0.56)), dark: whiteSafe(brand.h, chroma, Math.max(Math.min(brand.l, 0.6), 0.5)) }
  };
  const ground = source.ground ?? { hue: brand.h, chroma: tintChroma.soft };
  const neutral = source.neutral ?? {
    light: { hue: ground.hue, chroma: Math.min(ground.chroma * 0.55, 0.018) },
    dark: { hue: ground.hue, chroma: ground.chroma }
  };
  return { ...source, accentDef, neutral };
}
function generatePalette(brand, options = {}) {
  const color2 = hexToOklch(brand);
  const name = options.name?.trim() || `Brand ${toHex(color2).toUpperCase()}`;
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "brand";
  return buildPalette({
    id,
    name,
    mood: `Made from ${brand.startsWith("#") ? brand : `#${brand}`}.`,
    accent: brand.startsWith("#") ? brand : `#${brand}`,
    ground: { hue: options.groundHue ?? color2.h, chroma: tintChroma[options.tint ?? "soft"] }
  });
}
function resolvePalette(palette, theme) {
  const p = { ...defaultPersonality, neutral: palette.neutral };
  const neutral = resolvePersonalityColors(p, theme);
  const accent = resolveAccentDef(palette.accentDef, theme);
  return { gray: neutral.gray, accentScale: accent.scale, colors: { ...neutral.colors, ...accent.colors } };
}
var pair = (light, dark) => {
  const l = toCss(light), d = toCss(dark);
  return l === d ? l : `light-dark(${l}, ${d})`;
};
function paletteVars(palette) {
  const light = resolvePalette(palette, "light"), dark = resolvePalette(palette, "dark");
  return [
    ["palette", palette.id],
    ...light.gray.map((c, i) => [`gray-${i}`, pair(c, dark.gray[i])]),
    ...light.accentScale.slice(1).map((c, i) => [`accent-${i + 1}`, pair(c, dark.accentScale[i + 1])]),
    ...Object.keys(light.colors).map((name) => [name, pair(light.colors[name], dark.colors[name])])
  ];
}
function paletteCss(palette, mode = "app") {
  const selector = mode === "app" ? `:root, [data-personality], [data-accent], [data-palette="${palette.id}"]` : `[data-palette="${palette.id}"]`;
  const body = paletteVars(palette).map(([n, v]) => `  ${prefix}${n}: ${v};`).join("\n");
  const head = mode === "app" ? `/* SansaUI palette: ${palette.name}. ${palette.mood} Light and dark come from the same palette. */
` : "";
  return `${head}${selector} {
${body}
}
`;
}
var g = (hue, chroma) => ({ hue, chroma });
var paletteSources = [
  { id: "grove", name: "Grove", mood: "Forest ink, warm paper and a copper glow.", accent: "#B4683A", neutral: defaultPersonality.neutral },
  { id: "koda-sage", name: "Koda Sage", mood: "Calm greys with one sage green for the next step.", accent: "#569C68", ground: g(270, 5e-3) },
  { id: "midnight-iris", name: "Midnight Iris", mood: "Violet light over a deep blue night.", accent: "#6E56CF", ground: g(280, 0.022) },
  { id: "harbor", name: "Harbor", mood: "Steady navy and slate, like a quiet port at dawn.", accent: "#2F6FB3", ground: g(240, 0.02) },
  { id: "ember-night", name: "Ember Night", mood: "Charcoal warmed by a glowing orange.", accent: "#D9572B", ground: g(40, 0.014) },
  { id: "tidepool", name: "Tidepool", mood: "Cool teal over wet stone.", accent: "#0E8C8C", ground: g(200, 0.02) },
  { id: "sandstone", name: "Sandstone", mood: "Sun-baked ochre on warm clay.", accent: "#B5651D", ground: g(70, 0.02) },
  { id: "graphite", name: "Graphite", mood: "Pure greys with a crisp electric blue.", accent: "#3B82F6", ground: g(260, 4e-3) },
  { id: "orchard", name: "Orchard", mood: "Apple red against leafy shade.", accent: "#C0392B", ground: g(120, 0.016) },
  { id: "lagoon", name: "Lagoon", mood: "Turquoise water, shaded and calm.", accent: "#12858F", ground: g(195, 0.026) },
  { id: "aurora", name: "Aurora", mood: "Northern green over an arctic night.", accent: "#2BB673", ground: g(235, 0.03) },
  { id: "saffron", name: "Saffron", mood: "Golden spice on warm linen.", accent: "#D4901A", ground: g(80, 0.018) },
  { id: "plum-velvet", name: "Plum Velvet", mood: "Rich plum, soft and luxurious.", accent: "#8E3B76", ground: g(330, 0.024) },
  { id: "nordic-frost", name: "Nordic Frost", mood: "Icy blue on pale, clean greys.", accent: "#4C7BD9", ground: g(230, 0.012) },
  { id: "terracotta", name: "Terracotta", mood: "Fired clay and Mediterranean dusk.", accent: "#C4603D", ground: g(50, 0.02) },
  { id: "matcha", name: "Matcha", mood: "Whisked green tea on bamboo.", accent: "#6B8E23", ground: g(115, 0.02) },
  { id: "rosewater", name: "Rosewater", mood: "Soft pink with a confident edge.", accent: "#D04F7A", ground: g(10, 0.014) },
  { id: "cobalt", name: "Cobalt", mood: "Saturated blue, bold and direct.", accent: "#1F4FD1", ground: g(265, 0.024) },
  { id: "moss", name: "Moss", mood: "Damp forest floor and lichen.", accent: "#5B7F3A", ground: g(135, 0.03) },
  { id: "dune", name: "Dune", mood: "Desert tan under a pale sky.", accent: "#A47148", ground: g(75, 0.024) },
  { id: "obsidian", name: "Obsidian", mood: "Volcanic black with a violet spark.", accent: "#8B5CF6", ground: g(285, 8e-3) },
  { id: "coral-reef", name: "Coral Reef", mood: "Living coral on sandy greys.", accent: "#E5624E", ground: g(25, 0.012) },
  { id: "lavender-fields", name: "Lavender Fields", mood: "Dusty lilac, gentle and airy.", accent: "#7C6BC4", ground: g(300, 0.02) },
  { id: "pine", name: "Pine", mood: "Evergreen needles in cold air.", accent: "#2E7D5B", ground: g(165, 0.03) },
  { id: "glacier", name: "Glacier", mood: "Clear blue ice and white light.", accent: "#2A9DC4", ground: g(215, 0.02) },
  { id: "paprika", name: "Paprika", mood: "Smoky red with a little heat.", accent: "#C8442E", ground: g(30, 0.02) },
  { id: "indigo-ink", name: "Indigo Ink", mood: "Fountain-pen blue on writing paper.", accent: "#3F3DBA", ground: g(275, 0.03) },
  { id: "cedar", name: "Cedar", mood: "Red-brown wood and woodsmoke.", accent: "#9C5B2E", ground: g(55, 0.03) },
  { id: "jade", name: "Jade", mood: "Polished green stone, cool to the touch.", accent: "#00A170", ground: g(160, 0.015) },
  { id: "cranberry", name: "Cranberry", mood: "Deep winter red.", accent: "#A3214B", ground: g(0, 0.02) },
  { id: "slate", name: "Slate", mood: "Blue-grey stone, serious and quiet.", accent: "#4F6D8F", ground: g(245, 0.016) },
  { id: "marigold", name: "Marigold", mood: "Bright orange-gold on cream.", accent: "#E09A12", ground: g(85, 0.016) },
  { id: "seaglass", name: "Seaglass", mood: "Frosted green-blue worn smooth by waves.", accent: "#3E9C8F", ground: g(180, 0.02) },
  { id: "blackberry", name: "Blackberry", mood: "Dark purple, ripe and inky.", accent: "#5D3A8C", ground: g(300, 0.034) },
  { id: "copperleaf", name: "Copperleaf", mood: "Autumn copper over deep forest.", accent: "#B5562F", ground: g(40, 0.03) },
  { id: "ultraviolet", name: "Ultraviolet", mood: "Electric violet, made for night.", accent: "#7B2FF7", ground: g(290, 0.02) },
  { id: "olive-grove", name: "Olive Grove", mood: "Silver-green leaves and dry earth.", accent: "#7A8B2E", ground: g(110, 0.024) },
  { id: "cherry-blossom", name: "Cherry Blossom", mood: "Spring pink, bright and brief.", accent: "#D6457A", ground: g(350, 0.014) },
  { id: "deep-sea", name: "Deep Sea", mood: "Blue fading into the abyss.", accent: "#1B6FA8", ground: g(235, 0.04) },
  { id: "canyon", name: "Canyon", mood: "Rust-red rock walls at sunset.", accent: "#C1502E", ground: g(45, 0.034) },
  { id: "evergreen", name: "Evergreen", mood: "Forest green that stays all year.", accent: "#23744B", ground: g(150, 0.034) },
  { id: "lilac-dusk", name: "Lilac Dusk", mood: "Muted purple at the end of the day.", accent: "#9A6FB0", ground: g(310, 0.024) },
  { id: "tangerine", name: "Tangerine", mood: "Juicy orange on clean white.", accent: "#F07A1A", ground: g(55, 0.01) },
  { id: "steel-blue", name: "Steel Blue", mood: "Industrial blue, precise and cool.", accent: "#3D6E9E", ground: g(250, 0.01) },
  { id: "spruce", name: "Spruce", mood: "Blue-green conifer in shadow.", accent: "#2C6E6A", ground: g(185, 0.034) },
  { id: "mulberry", name: "Mulberry", mood: "Berry wine, warm and deep.", accent: "#8A2E5C", ground: g(345, 0.03) },
  { id: "sunlit-clay", name: "Sunlit Clay", mood: "Warm amber clay in afternoon light.", accent: "#C9773A", ground: g(65, 0.018) },
  { id: "electric-teal", name: "Electric Teal", mood: "Neon teal on near-black.", accent: "#00B3A6", ground: g(190, 0.01) },
  { id: "charcoal-lime", name: "Charcoal Lime", mood: "Sharp lime on dark charcoal.", accent: "#65A30D", ground: g(120, 6e-3) },
  { id: "ruby", name: "Ruby", mood: "Gem red, rich and polished.", accent: "#C2185B", ground: g(355, 0.02) }
];
var palettes = paletteSources.map(buildPalette);
var defaultPalette = palettes[0];
var findPalette = (id) => palettes.find((p) => p.id === id);

// ../cli/src/palette.ts
var PALETTE_FILE = "styles/palette.css";
var TINTS = ["none", "soft", "rich"];
var HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
var isHex = (value) => HEX.test(value.trim());
var normalHex = (value) => {
  const v = value.trim().replace(/^#/, "").toUpperCase();
  return `#${v.length === 3 ? v.split("").map((c) => c + c).join("") : v}`;
};
function paletteFor(choice) {
  if (typeof choice === "string") {
    const found = findPalette(choice);
    if (!found) throw new Error(`Unknown palette "${choice}". https://sansaui.my/palettes shows all ${palettes.length}.`);
    return found;
  }
  if (!isHex(choice.brand)) throw new Error(`"${choice.brand}" isn't a hex color like #569C68.`);
  if (choice.tint && !TINTS.includes(choice.tint)) throw new Error(`--tint is ${TINTS.join(", ")}, not "${choice.tint}".`);
  return generatePalette(normalHex(choice.brand), { name: choice.name, tint: choice.tint });
}
function writePalette(cwd, config, palette) {
  const path = join4(cwd, config.componentsDir, PALETTE_FILE);
  mkdirSync2(dirname2(path), { recursive: true });
  writeFileSync4(path, `/* Written by SansaUI's setup. Run it again to change palettes; edits here are replaced. */
${paletteCss(palette)}`);
  return path;
}

// ../cli/src/print.ts
var color = process.stdout.isTTY && !process.env.NO_COLOR;
var paint = (code) => (s) => color ? `\x1B[${code}m${s}\x1B[0m` : s;
var bold = paint(1);
var dim = paint(2);
var red = paint(31);
var green = paint(32);
var yellow = paint(33);
var say = (line = "") => process.stdout.write(`${line}
`);

// ../cli/src/registry.ts
function dependencyName(dep) {
  const last = dep.split(/[/\\]/).pop() ?? dep;
  return last.replace(/\.json$/, "").replace(/[?#].*$/, "");
}
async function resolveTree(registry2, names) {
  const order = [];
  const seen = /* @__PURE__ */ new Set();
  const visit = async (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    const item = await registry2.getItem(name);
    for (const dep of item.registryDependencies ?? []) await visit(dependencyName(dep));
    order.push(item);
  };
  for (const name of names) await visit(dependencyName(name));
  return order;
}
function collectDependencies(items, field = "dependencies") {
  const byPackage = /* @__PURE__ */ new Map();
  for (const item of items) {
    for (const spec of item[field] ?? []) {
      const at = spec.lastIndexOf("@");
      const pkg = at > 0 ? spec.slice(0, at) : spec;
      if (!byPackage.has(pkg)) byPackage.set(pkg, spec);
    }
  }
  return [...byPackage.values()].sort();
}

// ../cli/src/setup.ts
import { existsSync as existsSync6, readFileSync as readFileSync7, writeFileSync as writeFileSync7 } from "node:fs";
import { join as join7 } from "node:path";

// ../cli/src/files.ts
import { existsSync as existsSync4, mkdirSync as mkdirSync3, readFileSync as readFileSync4, writeFileSync as writeFileSync5 } from "node:fs";
import { dirname as dirname3, isAbsolute, join as join5, normalize, relative as relative2 } from "node:path";
function targetPath(file, cwd, componentsDir) {
  const rel = normalize(file.path).replace(/^([/\\])+/, "");
  const dir = join5(cwd, componentsDir);
  const full = join5(dir, rel);
  const inside2 = relative2(dir, full);
  if (!inside2 || inside2.startsWith("..") || isAbsolute(inside2) || relative2(cwd, full).startsWith("..")) {
    throw new Error(`Refusing to write ${file.path}: it is outside the components folder.`);
  }
  return full;
}
async function writeItems(items, options) {
  const results = [];
  for (const item of items) {
    for (const file of item.files) {
      if (typeof file.content !== "string") throw new Error(`${item.name}: ${file.path} has no content.`);
      const full = targetPath(file, options.cwd, options.componentsDir);
      const shown = relative2(options.cwd, full);
      let status = "created";
      if (existsSync4(full)) {
        if (readFileSync4(full, "utf8") === file.content) {
          results.push({ item: item.name, path: shown, status: "unchanged" });
          continue;
        }
        const replace = options.overwrite || (options.confirmOverwrite ? await options.confirmOverwrite(shown) : false);
        if (!replace) {
          results.push({ item: item.name, path: shown, status: "skipped" });
          continue;
        }
        status = "updated";
      }
      mkdirSync3(dirname3(full), { recursive: true });
      writeFileSync5(full, file.content);
      results.push({ item: item.name, path: shown, status });
    }
  }
  return results;
}

// ../cli/src/fonts.ts
import { readFileSync as readFileSync6 } from "node:fs";

// ../cli/src/styles.ts
import { createHash } from "node:crypto";
import { existsSync as existsSync5, mkdirSync as mkdirSync4, readdirSync, readFileSync as readFileSync5, statSync, writeFileSync as writeFileSync6 } from "node:fs";
import { dirname as dirname4, join as join6, relative as relative3 } from "node:path";

// ../cli/src/cut.ts
var MARK = /^\/\* sui:([\w-]+) \*\/$/;
var VAR = /--sui-[\w-]+/g;
function sections(css) {
  const lines = css.split("\n");
  const first = lines.findIndex((l) => MARK.test(l));
  const last = lines.lastIndexOf("}");
  if (first < 0 || last < first) return null;
  const parts = /* @__PURE__ */ new Map();
  let name = "";
  let from = first;
  const close = (to) => name && parts.set(name, lines.slice(from, to).join("\n"));
  for (let i = first; i < last; i++) {
    const m = lines[i].match(MARK);
    if (!m) continue;
    close(i);
    name = m[1];
    from = i;
  }
  close(last);
  return { head: lines.slice(0, first).join("\n"), parts, tail: lines.slice(last).join("\n") };
}
var owner = (name, parts) => {
  let best;
  for (const p of parts) if ((name === p || name.startsWith(`${p}-`)) && p.length > (best?.length ?? 0)) best = p;
  return best;
};
var BY_CLASS = /^\/\* by class(?:; together: (.*))? \*\/$/;
function rulesOf(text) {
  const out = [];
  let rule = [];
  let depth = 0;
  for (const line of text.split("\n")) {
    rule.push(line);
    depth += (line.match(/\{/g) ?? []).length - (line.match(/\}/g) ?? []).length;
    if (depth > 0) continue;
    out.push(rule.join("\n"));
    rule = [];
  }
  return out;
}
var bare = (selector) => {
  let s = selector;
  for (let was = ""; s !== was; ) [was, s] = [s, s.replace(/\([^()]*\)/g, "")];
  return s;
};
var canMatch = (rule, part, has) => [...rule.matchAll(/(?:^|[{}])\s*([^{}]+?)\s*(?=\{)/g)].some(([, head]) => !head.startsWith("@") && bare(head).split(",").some((s) => [...s.matchAll(/\.(sui-[\w-]+)/g)].every(([, c]) => owner(c.slice(4), [part]) !== part || has(c))));
function classesIn(part, text, used) {
  const note = text.split("\n")[1]?.match(BY_CLASS);
  if (!note) return null;
  const starts = [...used.classes].filter((c) => c.endsWith("-"));
  const all = new Set([...text.matchAll(/\.(sui-[\w-]+)/g)].map((m) => m[1]).filter((c) => owner(c.slice(4), [part])));
  const found = new Set([...all].filter((c) => used.classes.has(c) || starts.some((s) => c.startsWith(s))));
  for (const group of note[1]?.split(", ").map((g2) => g2.split(" ")) ?? []) if (group.some((c) => found.has(c))) for (const c of group) found.add(c);
  return found;
}
function cutPart(part, text, classes, less) {
  const [mark, , ...rest] = text.split("\n");
  const listed = [...classes].filter((c) => !less?.has(c)).sort();
  const rules = rulesOf(rest.join("\n")).filter((r) => !r.includes("{") || canMatch(r, part, (c) => classes.has(c)) && !(less && canMatch(r, part, (c) => less.has(c))));
  return [mark, `/* by class: ${listed.join(" ")} */`, ...rules].join("\n");
}
var HELPER = /^export const (\w+) = \(part: string\) => `sui-[\w-]+-\$\{.*$/gm;
function usedIn(sources, names) {
  const parts = /* @__PURE__ */ new Set();
  const vars = /* @__PURE__ */ new Set();
  const classes = /* @__PURE__ */ new Set();
  const seen = /* @__PURE__ */ new Set();
  const texts = [...sources];
  for (const text of texts) {
    const source = text.replace(HELPER, (line, name) => texts.some((t) => new RegExp(`import \\{[^}]*\\b${name}\\b[^}]*\\} from "[^"]*-shared`).test(t)) ? line : "");
    for (const [word] of source.replace(/\[class[\^*|]?=["']?sui-["']?\]/g, "").matchAll(/(?:--)?\bsui-(?:[\w-]*\w(?![\w-])|[\w-]*-?(?=\$\{|["'`]))/g)) {
      if (seen.has(word)) continue;
      seen.add(word);
      if (word === "sui-") for (const name of names) parts.add(name);
      if (word.startsWith("--")) vars.add(word);
      else {
        classes.add(word);
        const part = owner(word.slice(4), names);
        if (part) parts.add(part);
      }
    }
  }
  return { parts, vars, classes };
}
function cutComponents(css, keep, used) {
  const s = sections(css);
  if (!s) return css;
  return [s.head, ...[...s.parts].filter(([name]) => keep(name)).map(([name, text]) => {
    const classes = used && classesIn(name, text, used);
    return classes ? cutPart(name, text, classes) : text;
  }), s.tail].join("\n");
}
function cutInfluence(css, keep) {
  return css.split("\n").filter((line) => {
    const name = line.match(/^\s*(--sui-[\w-]+):.*;$/)?.[1];
    return !name || keep(name);
  }).join("\n");
}
function neededVars(influence, used, names, kept) {
  const byClass = new Set([...kept.matchAll(/^\/\* sui:([\w-]+) \*\/\n\/\* by class: /gm)].map((m) => m[1]));
  const refs = /* @__PURE__ */ new Map();
  for (const line of influence.split("\n")) {
    const m = line.match(/^\s*(--sui-[\w-]+):(.*);$/);
    if (!m) continue;
    const to = refs.get(m[1]) ?? /* @__PURE__ */ new Set();
    for (const [v] of m[2].matchAll(VAR)) to.add(v);
    refs.set(m[1], to);
  }
  const needed = /* @__PURE__ */ new Set();
  const queue = [...kept.match(VAR) ?? []];
  for (const name of refs.keys()) {
    const part = owner(name.slice(6), names);
    if (!part || used.parts.has(part) && !byClass.has(part) || used.vars.has(name) || [...used.vars].some((v) => v.endsWith("-") && name.startsWith(v))) queue.push(name);
  }
  while (queue.length) {
    const name = queue.pop();
    if (needed.has(name)) continue;
    needed.add(name);
    for (const v of refs.get(name) ?? []) queue.push(v);
  }
  return needed;
}

// ../cli/src/styles.ts
var CUT = /^styles\/(?:components|influences|influence-[\w-]+)\.css$/;
var isCut = (file) => CUT.test(file.path);
var CODE = /\.(?:[cm]?[jt]sx?|mdx?|html|vue|svelte|astro|css|scss|less)$/;
var SKIP = /* @__PURE__ */ new Set(["node_modules", "dist", "build", "out", "coverage", "public", "vendor"]);
var withoutStyles = (items) => items.map((i) => ({ ...i, files: i.files.filter((f) => !isCut(f)) }));
function styleItems(cwd, config, all) {
  const folder = join6(cwd, config.componentsDir, "styles");
  const there = existsSync5(folder) ? readdirSync(folder).flatMap((f) => f.match(/^(influence-[\w-]+|influences)\.css$/)?.[1] ?? []) : [];
  return ["styles", .../* @__PURE__ */ new Set([all ? "influences" : `influence-${config.influence}`, ...there])];
}
function* projectFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join6(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP.has(entry.name) && !entry.name.startsWith(".")) yield* projectFiles(path);
    } else if (entry.isFile() && CODE.test(entry.name) && statSync(path).size < 2e6) yield path;
  }
}
var plain = (css) => css.replace(/[\s;"']/g, "").replace(/(^|[^\d])0\./g, "$1.").toLowerCase();
var sum = (css) => createHash("sha256").update(plain(css)).digest("hex").slice(0, 12);
var NOTE = /^\/\* SansaUI: only the styles this project uses[\s\S]*?\bsum ([0-9a-f]{12})[\s\S]*?\*\/\r?\n/;
var stamped = (css) => `/* SansaUI: only the styles this project uses, brought up to date whenever a component is added (sum ${sum(css)}). Once you edit it, new styles go at its end and nothing of yours is replaced. */
${css}`;
function stateOf(text, full) {
  const m = text.match(NOTE);
  if (m) return sum(text.slice(m[0].length)) === m[1] ? "ours" : "edited";
  return plain(text) === plain(full) ? "full" : "edited";
}
async function writeStyles(items, options) {
  const files = items.flatMap((item) => item.files.filter(isCut).map((file) => ({ item: item.name, file, path: targetPath(file, options.cwd, options.componentsDir), full: file.content ?? "" })));
  const components = files.find((f) => f.file.path === "styles/components.css");
  const all = components ? sections(components.full) : null;
  const names = [...all?.parts.keys() ?? []];
  const paths = new Set(files.map((f) => f.path));
  const styles = join6(options.cwd, options.componentsDir, "styles");
  const except = (path) => paths.has(path) || dirname4(path) === styles && CUT.test(`styles/${relative3(styles, path)}`);
  const folder = join6(options.cwd, options.componentsDir);
  const code = new Set([...projectFiles(options.cwd), ...existsSync5(folder) ? projectFiles(folder) : []].filter((path) => !except(path)));
  const used = usedIn((function* () {
    for (const path of code) yield readFileSync5(path, "utf8");
  })(), names);
  const keepPart = (part) => options.all || !all || used.parts.has(part);
  const kept = components ? cutComponents(components.full, keepPart, options.all ? void 0 : used) : "";
  const results = [];
  for (const f of files) {
    const isInfluence = f !== components;
    const vars = isInfluence && all && !options.all ? neededVars(f.full, used, names, kept) : null;
    const cut = isInfluence ? vars ? cutInfluence(f.full, (v) => vars.has(v)) : f.full : kept;
    let text = options.all || !all ? f.full : stamped(cut);
    const base = { item: f.item, path: relative3(options.cwd, f.path), full: f.full.length };
    const now = existsSync5(f.path) ? readFileSync5(f.path, "utf8") : null;
    let status = now === null ? "created" : "updated";
    let added = false;
    if (now !== null && now !== text) {
      const state = stateOf(now, f.full);
      if (state === "edited" && !options.overwrite && !await options.confirmOverwrite?.(base.path)) {
        const missing = isInfluence ? lacking(f.full, now, vars) : lackingParts(f.full, now, keepPart, options.all ? void 0 : used);
        if (!missing) {
          results.push({ ...base, status: "skipped", bytes: now.length });
          continue;
        }
        text = `${now.trimEnd()}

/* Added by SansaUI */
${missing}`;
        added = true;
      }
    }
    if (now === text) status = "unchanged";
    else {
      mkdirSync4(dirname4(f.path), { recursive: true });
      writeFileSync6(f.path, text);
    }
    results.push({ ...base, status, ...added ? { added } : {}, bytes: text.length });
  }
  return results;
}
function lackingParts(full, now, keep, used) {
  const all = sections(full);
  if (!all) return "";
  const missing = [];
  for (const [name, text] of all.parts) {
    if (!keep(name)) continue;
    const classes = used ? classesIn(name, text, used) : null;
    const marks = [...now.matchAll(new RegExp(`/\\* sui:${name} \\*/(?:\\s*/\\* by class: ([^*]*?)\\s*\\*/)?`, "g"))];
    const there = new Set([...now.matchAll(new RegExp(`\\.(sui-${name}(?:-[\\w-]*\\w)?)(?![\\w-])`, "g"))].map((m) => m[1]));
    if (!marks.length && !there.size) missing.push(classes ? cutPart(name, text, classes) : text);
    else if (classes && marks.every((m) => m[1] !== void 0)) {
      const given = marks.length ? new Set(marks.flatMap((m) => m[1].split(/\s+/))) : there;
      if ([...classes].some((c) => !given.has(c))) missing.push(cutPart(name, text, classes, given));
    }
  }
  return missing.length ? `@layer sui.components {
${missing.join("\n")}
}
` : "";
}
function lacking(full, now, vars) {
  const set = new Set([...now.matchAll(/^\s*(--sui-[\w-]+)\s*:/gm)].map((m) => m[1]));
  const wanted = (v) => (!vars || vars.has(v)) && !set.has(v);
  const names = [...full.matchAll(/^\s*(--sui-[\w-]+):/gm)].map((m) => m[1]);
  if (!names.some(wanted)) return "";
  const out = [];
  let layer = "";
  let block = null;
  for (const line of full.split("\n")) {
    if (/^@layer [\w.]+ \{$/.test(line)) layer = line;
    else if (/^[^@}\s].*\{$/.test(line)) block = [line];
    else if (line === "}" && block) {
      if (block.length > 1) out.push(layer, ...block, "}", "}");
      block = null;
    } else if (block) {
      const name = line.match(/^\s*(--sui-[\w-]+):/)?.[1];
      if (name && wanted(name)) block.push(line);
    }
  }
  return `${out.join("\n")}
`;
}

// ../cli/src/fonts.ts
var FONTS = {
  sansa: [
    { name: "Switzer", job: "text", stylesheet: "https://api.fontshare.com/v2/css?f[]=switzer@1&display=swap" },
    { name: "Newsreader", job: "headline", package: "@fontsource-variable/newsreader" }
  ],
  material: [{ name: "Roboto Flex", package: "@fontsource-variable/roboto-flex" }],
  carbon: [{ name: "IBM Plex Sans", package: "@fontsource-variable/ibm-plex-sans" }],
  shadcn: [{ name: "Geist", package: "@fontsource-variable/geist" }]
};
function fontNote(project, config, bold2) {
  const chosen = config.fonts ?? {};
  const wanted = (FONTS[config.influence] ?? []).filter((f) => f.job ? !chosen[f.job] : !(chosen.text && chosen.headline));
  if (!wanted.length) return null;
  const own = [...projectFiles(project.cwd)].filter((path) => !path.startsWith(`${project.cwd}/${config.componentsDir}/`)).map((path) => readFileSync6(path, "utf8")).join("\n");
  const missing = wanted.filter((f) => !(f.package && project.installed.has(f.package)) && !new RegExp(f.name.replace(/ /g, "[ _+-]?"), "i").test(own));
  if (!missing.length) return null;
  const packages2 = missing.flatMap((f) => f.package ? [f.package] : []);
  const lines = packages2.length ? [`${[installCommand(project.packageManager, packages2)].map(([cmd, args]) => `${cmd} ${args.join(" ")}`)[0]}`, ...packages2.map((p) => `import "${p}";`)] : [];
  for (const f of missing) if (f.stylesheet) lines.push(`<link rel="stylesheet" href="${f.stylesheet}" />`);
  const where = [packages2.length ? "the import in your entry file" : "", missing.some((f) => f.stylesheet) ? "the link in the page's head" : ""].filter(Boolean).join(", ");
  return `Load the look's font${missing.length > 1 ? "s" : ""}, ${missing.map((f) => f.name).join(" and ")} (${where}). Until then the system font shows:
${lines.map((l) => `    ${bold2(l)}`).join("\n")}`;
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
  const read = (from, to) => {
    let start = from;
    for (let i = from; i < to; i++) {
      if (code[i] === ";" || code[i] === "}") start = i + 1;
      if (code[i] !== "{") continue;
      let depth = 1;
      let end = i + 1;
      for (; end < to && depth; end++) depth += code[end] === "{" ? 1 : code[end] === "}" ? -1 : 0;
      const head = code.slice(start, i);
      const selector = head.trim().replace(/\s+/g, " ");
      if (/^@(?:media|supports)\b/.test(selector)) read(i + 1, end - 1);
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
  read(0, code.length);
  return out;
}

// ../cli/src/starter.ts
import { createHash as createHash2 } from "node:crypto";
var STARTERS = /* @__PURE__ */ new Set([
  "16067cd0c49c726a",
  // Vite 4.0
  "8ad16ff3ebb86a38",
  // Vite 4.1 to 4.4
  "8cbe2f611d4476bb",
  // Vite 5.0 to 6.1
  "209fd49ffc5844d9",
  // Vite 6.2 to 8.3
  "87de197a17c50010",
  // Vite 9, JavaScript
  "99c8098d78605aeb",
  // Vite 9, TypeScript
  "d706c0388a916e0d",
  // Next 14.0
  "502f43994308fbca",
  // Next 14.1
  "8b368ff35b034989",
  // Next 14.2 to 16.5
  "c03b0f0772346a8f",
  // Next 16.2 to 16.5, app router
  "b0f507f901fe3a12"
  // Next 15.2 to 16.5, with Tailwind
]);
var bare2 = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, "");
var OURS = /@layertheme,base,sui,components,utilities;|@import"[^"]*styles\/sansaui\.css";/g;
function isStarter(css) {
  return STARTERS.has(createHash2("sha256").update(bare2(css).replace(OURS, "")).digest("hex").slice(0, 16));
}
function clearedStarter(css) {
  return /@import\s+["']tailwindcss/.test(css) ? `@import "tailwindcss";
` : `body {
  margin: 0;
}
`;
}

// ../cli/src/setup.ts
async function applySetup(registry2, project, config, options = {}) {
  const { cwd } = project;
  const { influence, palette, style, componentsDir, css } = config;
  const all = Boolean(options.all);
  const items = await resolveTree(registry2, ["lib", "provider", "styles", all ? "influences" : `influence-${influence}`, ...style === "tailwind" ? ["tailwind"] : []]);
  writeConfig(cwd, config);
  say(`
  ${green("+")} ${CONFIG_FILE}`);
  report(await writeFiles(items, config, { ...options, cwd }));
  if (palette) {
    writePalette(cwd, config, paletteFor(palette));
    say(`  ${green("+")} ${componentsDir}/${PALETTE_FILE} ${dim(`(${paletteLabel(palette)})`)}`);
  }
  writeEntry(cwd, config, all);
  say(`  ${green("+")} ${componentsDir}/${ENTRY}`);
  const todo = [];
  let starter = false;
  if (css) {
    if (starter = await clearStarter(cwd, css, options.confirmClear)) say(`  ${yellow("~")} ${css} ${dim("(cleared the starter styles, which would have restyled the components)")}`);
    if (style === "tailwind" && addTailwind(cwd, css)) say(`  ${yellow("~")} ${css} ${dim('(added @import "tailwindcss";)')}`);
    if (addTailwindOrder(cwd, css)) say(`  ${yellow("~")} ${css} ${dim("(added the layer order, so Tailwind classes work on components)")}`);
    const added = addImport(cwd, css, componentsDir);
    if (added) say(`  ${yellow("~")} ${css} ${dim(`(added ${importLine(cwd, css, componentsDir)})`)}`);
  }
  if (!css || options.newCss) {
    const file = css ? `./${css.replace(/^src\//, "")}` : `${importBase(project, componentsDir)}/${ENTRY}`;
    todo.push(`Import the styles once, in your entry file:
    ${bold(`import "${file}";`)}`);
  }
  if (style === "tailwind" && !project.tailwind) {
    const postcss = postcssConfig(cwd);
    if (postcss) todo.push(`Add Tailwind's plugin to ${postcss}:
    ${bold('plugins: { "@tailwindcss/postcss": {} },')}`);
    else {
      writeFileSync7(join7(cwd, "postcss.config.mjs"), `export default {
  plugins: { "@tailwindcss/postcss": {} },
};
`);
      say(`  ${green("+")} postcss.config.mjs ${dim("(runs Tailwind)")}`);
    }
  }
  for (const file of css ? [css, ...css === "src/index.css" ? ["src/App.css"] : []] : []) {
    const note = clashNote(cwd, file);
    if (note) todo.push(note);
  }
  if (project.buildTarget && starter && writeBuildTarget(cwd, project.buildTarget)) say(`  ${yellow("~")} ${project.buildTarget.file} ${dim(`(added ${project.buildTarget.file === "package.json" ? "browserslist" : "cssTarget"}, so colors stay right once built)`)}`);
  else if (project.buildTarget) todo.push(`Add this to ${project.buildTarget.file}, or some colors come out wrong once built:
    ${bold(`${project.buildTarget.line},`)}`);
  return { items, todo, fonts: fontNote(project, config, bold) };
}
async function writeFiles(items, config, options) {
  const place = { ...options, componentsDir: config.componentsDir };
  return [...await writeItems(withoutStyles(items), place), ...await writeStyles(items, { ...place, all: config.allStyles })];
}
var kb = (bytes) => `${Math.max(1, Math.round(bytes / 1e3))} KB`;
function aside(r) {
  if (r.status === "skipped") return "kept yours; --overwrite replaces it";
  if (!("bytes" in r)) return "";
  if (r.added) return "kept your changes and added the new styles at the end";
  return r.bytes < r.full ? `${kb(r.bytes)} of ${kb(r.full)}: only what this project uses` : "";
}
function report(results) {
  const mark = { created: green("+"), updated: yellow("~"), unchanged: dim("="), skipped: yellow("!") };
  for (const r of results) if (r.status !== "unchanged") say(`  ${mark[r.status]} ${r.path}${aside(r) && dim(`  (${aside(r)})`)}`);
  const unchanged = results.filter((r) => r.status === "unchanged").length;
  if (unchanged) say(dim(`  ${unchanged} file${unchanged === 1 ? "" : "s"} already up to date`));
}
var paletteLabel = (choice) => typeof choice === "string" ? `${paletteFor(choice).name} palette` : `${paletteFor(choice).name}, made from ${normalHex(choice.brand)}`;
function importBase(project, componentsDir) {
  const inSrc = project.srcDir && componentsDir.startsWith("src/");
  const rest = inSrc ? componentsDir.slice(4) : componentsDir;
  if (project.aliasAt && (inSrc || !project.srcDir)) return `@/${rest}`;
  return `./${rest}`;
}
async function clearStarter(cwd, css, ask) {
  const path = join7(cwd, css);
  const source = existsSync6(path) ? readFileSync7(path, "utf8") : "";
  if (!isStarter(source)) return false;
  if (ask && !await ask(css)) return false;
  writeFileSync7(path, clearedStarter(source));
  return true;
}
function clashNote(cwd, file) {
  const path = join7(cwd, file);
  const found = existsSync6(path) ? clashes(readFileSync7(path, "utf8")) : [];
  if (!found.length) return;
  const shown = found.slice(0, 6).map((c) => `    ${`${file}:${c.line}`.padEnd(file.length + 5)} ${bold(`${c.selector} { … }`)}${c.kind === "element" ? "" : dim(c.kind === "reset" ? "  takes the padding out of every component" : "  squeezes the whole page: delete this one")}`);
  if (found.length > 6) shown.push(dim(`    and ${found.length - 6} more`));
  return `These rules in your stylesheet win over SansaUI's own. Delete them, or put them in ${bold("@layer base { … }")}:
${shown.join("\n")}`;
}

// src/add.ts
var packed = JSON.parse(readFileSync8(new URL("./items.json", import.meta.url), "utf8"));
function webOnly(cwd) {
  if (isPhone(cwd)) throw new Error("This is a React Native app, and this plugin carries the components for the web. How to add the phone components: https://sansaui.my/docs/phone-apps");
}
var HELP = `Usage:
  node add.mjs setup [choices]     set SansaUI up in a React project
  node add.mjs <name...>           add free components and everything they need
  node add.mjs list                the free components, and the names of the Pro ones

Choices for setup:
  --influence <id>    ${INFLUENCES.join(" | ")} (default sansa)
  --brand <hex>       make a palette from this brand color, with --name <name> and --tint ${TINTS.join(" | ")}
  --palette <id>      or use one of the ${palettes.length} palettes (default ${defaultPalette.id})
  --no-palette        or keep the influence's own colors
  --style <style>     css | tailwind (default: tailwind when the project has Tailwind v4)
  --dir <path>        where components go
  --css <path>        the project's global stylesheet

For both:
  --project <path>    the project folder (default: this folder)
  --overwrite         replace files that were changed since they were added`;
var { values: flags, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    influence: { type: "string" },
    brand: { type: "string" },
    name: { type: "string" },
    tint: { type: "string" },
    palette: { type: "string" },
    "no-palette": { type: "boolean" },
    style: { type: "string" },
    dir: { type: "string" },
    css: { type: "string" },
    project: { type: "string" },
    overwrite: { type: "boolean" },
    help: { type: "boolean" }
  }
});
var registry = {
  async getItem(name) {
    const item = packed.free[name];
    if (packed.pro.includes(name)) throw new Error(`${name} is a Pro component, so its code isn't in this plugin. https://sansaui.my/docs/cli explains how people with a plan add it.`);
    if (packed.elsewhere.includes(name)) throw new Error(`${name} is free, but isn't in this plugin. The connector's get_source tool gives its files.`);
    if (!item) throw new Error(`There is no component called "${name}". "list" shows them all.`);
    return { ...item, files: item.files.map(({ from, ...file }) => ({ ...file, content: from.map((f) => readFileSync8(new URL(`../files/${f}`, import.meta.url), "utf8")).join("") })) };
  }
};
function choosePalette(existing) {
  if ([flags.brand, flags.palette, flags["no-palette"]].filter(Boolean).length > 1) throw new Error("Give one of --brand, --palette and --no-palette.");
  if (flags["no-palette"]) return void 0;
  if (flags.brand) {
    if (!isHex(flags.brand)) throw new Error(`--brand takes a hex color like #569C68, not "${flags.brand}".`);
    const tint = TINTS.find((t) => t === flags.tint);
    if (flags.tint && !tint) throw new Error(`--tint is ${TINTS.join(", ")}, not "${flags.tint}".`);
    return { brand: normalHex(flags.brand), ...flags.name ? { name: flags.name } : {}, ...tint ? { tint } : {} };
  }
  return flags.palette ? paletteFor(flags.palette).id : existing ? existing.palette : defaultPalette.id;
}
function packages(project, wanted, dev = false) {
  const missing = wanted.filter((spec) => !project.installed.has(spec.slice(0, spec.lastIndexOf("@"))));
  if (!missing.length) return;
  const [cmd, args] = installCommand(project.packageManager, missing, dev);
  say(`
Packages this needs, not installed yet:
    ${cmd} ${args.join(" ")}`);
}
async function setup(cwd) {
  webOnly(cwd);
  const project = detectProject(cwd);
  const existing = readConfig(cwd);
  if (!project.hasReact) throw new Error("There is no React in this folder's package.json. --project names another folder. Pages without React can use the CSS-only version: https://sansaui.my/docs/css");
  const influence = flags.influence ?? existing?.influence ?? "sansa";
  if (!INFLUENCES.includes(influence)) throw new Error(`--influence is one of ${INFLUENCES.join(", ")}, not "${influence}".`);
  const palette = choosePalette(existing);
  let style = flags.style ?? existing?.style ?? (project.tailwind === "v4" ? "tailwind" : "css");
  if (style !== "css" && style !== "tailwind") throw new Error(`--style is css or tailwind, not "${style}".`);
  if (style === "tailwind" && project.tailwind === "v3") {
    say("The Tailwind theme needs Tailwind v4 and this project has v3. Using plain CSS, which works next to it.");
    style = "css";
  }
  const componentsDir = (flags.dir ?? existing?.componentsDir ?? defaultComponentsDir(project)).replace(/\/+$/, "");
  const found = flags.css ?? existing?.css ?? project.globalCss;
  const newCss = style === "tailwind" && !found;
  const css = found ?? (newCss ? project.srcDir ? "src/index.css" : "index.css" : void 0);
  const own = existing?.fonts && existsSync7(join8(cwd, componentsDir, "styles/fonts.css")) ? { fonts: existing.fonts } : {};
  const config = { influence, ...palette ? { palette } : {}, ...own, style, componentsDir, ...css ? { css } : {}, ...existing?.allStyles ? { allStyles: true } : {}, ...existing?.registry ? { registry: existing.registry } : {} };
  if (existing && usesAllInfluences(cwd, existing)) throw new Error("This project has all eight influences installed, to switch at runtime. This plugin carries one at a time: https://sansaui.my/docs/cli changes that setup.");
  const { items, todo, fonts } = await applySetup(registry, project, config, { overwrite: flags.overwrite, newCss });
  packages(project, collectDependencies(items));
  if (style === "tailwind" && !project.tailwind) packages(project, TAILWIND_PACKAGES, true);
  if (todo.length) say(`
Left to do by hand:

${todo.map((t) => `  ${t}`).join("\n\n")}`);
  if (fonts) say(`
${fonts}`);
  say(`
Wrap the app once:
    import { SansaUI } from "${importBase(project, componentsDir)}/provider";
    <SansaUI influence="${influence}" platform="auto"><App /></SansaUI>`);
}
async function add(cwd, names) {
  webOnly(cwd);
  const config = readConfig(cwd);
  if (!config) throw new Error(`SansaUI isn't set up in this folder: there is no sansaui.json. Run "setup" first, or name the project with --project.`);
  const project = detectProject(cwd);
  if (usesAllInfluences(cwd, config)) throw new Error("This project has all eight influences installed, to switch at runtime. This plugin carries one at a time, so add components with the package from https://sansaui.my/docs/cli.");
  const items = await resolveTree(registry, [...names, ...styleItems(cwd, config, false)]);
  report(await writeFiles(items, config, { cwd, overwrite: flags.overwrite }));
  packages(project, collectDependencies(items));
  const from = importBase(project, config.componentsDir);
  say(`
Import from:
${items.filter((i) => names.map(dependencyName).includes(i.name)).map((i) => `    ${from}/${i.files[0].path.replace(/(?:\/index)?\.tsx?$/, "")}`).join("\n")}`);
}
function list() {
  const shown = Object.values(packed.free).filter((i) => i.type === "registry:ui" || i.type === "registry:page");
  say(`Free, in this plugin (${shown.length}):
${shown.map((i) => i.name).join(", ")}

Pro, not in this plugin (${packed.pro.length}):
${packed.pro.join(", ")}`);
}
try {
  const cwd = resolve(flags.project ?? ".");
  if (flags.help || !positionals.length) say(HELP);
  else if (positionals[0] === "list") list();
  else if (positionals[0] === "setup") await setup(cwd);
  else await add(cwd, positionals);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
