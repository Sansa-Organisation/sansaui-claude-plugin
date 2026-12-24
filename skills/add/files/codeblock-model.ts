"use client";

export type CodeLanguage = "js" | "ts" | "json" | "css" | "html" | "python" | "go" | "sql" | "yaml" | "shell" | "text";
export type TokenKind = "keyword" | "string" | "number" | "comment" | "property" | "punctuation" | "plain";
export interface Token {
  kind: TokenKind;
  text: string;
}

const JS_KEYWORDS = new Set(
  "abstract as async await break case catch class const continue debugger declare default delete do else enum export extends finally for from function get if implements import in infer instanceof interface keyof let namespace new of private protected public readonly return satisfies set static super switch this throw try type typeof var void while with yield".split(" "),
);
const JS_CONSTANTS = new Set(["true", "false", "null", "undefined", "NaN", "Infinity"]);
const PY_KEYWORDS = new Set("and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" "));
/** Keywords only where a statement starts, and ordinary names everywhere else: match x: but match = 3 and re.match(x). */
const PY_SOFT_KEYWORDS = new Set(["match", "case", "type"]);
const PY_CONSTANTS = new Set(["True", "False", "None", "NotImplemented", "Ellipsis"]);
const SH_KEYWORDS = new Set("if then else elif fi for do done case esac function in while until return export local readonly unset set source".split(" "));

const GO_KEYWORDS = new Set("break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var".split(" "));
const GO_CONSTANTS = new Set(["true", "false", "nil", "iota"]);
/** Words that are often column names, such as name, date, type and value, are left out. */
const SQL_KEYWORDS = new Set(
  "ADD ALL ALTER ANALYZE AND ANY AS ASC BEGIN BETWEEN BIGINT BIGSERIAL BOOLEAN BY CASCADE CASE CAST CHECK COLLATE COLUMN COMMIT CONCURRENTLY CONFLICT CONSTRAINT CREATE CROSS DATABASE DECIMAL DEFAULT DELETE DESC DISTINCT DO DROP ELSE END EXCEPT EXISTS EXPLAIN FETCH FILTER FOR FOREIGN FROM FULL FUNCTION GRANT GROUP HAVING IF ILIKE IN INDEX INNER INSERT INT INTEGER INTERSECT INTERVAL INTO IS JOIN JSONB LATERAL LEFT LIKE LIMIT MATERIALIZED NATURAL NOT NOTHING NUMERIC OFFSET ON OR ORDER OUTER OVER PARTITION PRIMARY RECURSIVE REFERENCES REPLACE RESTRICT RETURNING RETURNS REVOKE RIGHT ROLLBACK SCHEMA SELECT SERIAL SET SMALLINT TABLE TEMPORARY THEN TIMESTAMP TIMESTAMPTZ TO TRANSACTION TRIGGER TRUNCATE UNION UNIQUE UPDATE USING VACUUM VALUES VARCHAR VIEW WHEN WHERE WINDOW WITH WITHOUT".split(" "),
);
const SQL_CONSTANTS = new Set(["TRUE", "FALSE", "NULL"]);

/** A rule: a pattern and the kind it makes, or a function that decides the kind from the match. The first rule that matches wins. */
export type CodeRule = [RegExp, TokenKind | ((m: string, state: { depth: number; lineStart: boolean; next: string }) => TokenKind)];

const NUMBER = /(?:0[xob][\da-f_]+|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?n?|\.\d+)/iy;
const rules: Record<Exclude<CodeLanguage, "text" | "html">, CodeRule[]> = {
  js: [
    [/\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/y, "comment"],
    [/"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|`(?:\\[\s\S]|[^`\\])*`?/y, "string"],
    [NUMBER, "number"],
    [/[A-Za-z_$][\w$]*/y, (m, s) => (JS_CONSTANTS.has(m) ? "number" : JS_KEYWORDS.has(m) ? "keyword" : /^\s*\??:(?!:)/.test(s.next) && s.depth > 0 ? "property" : "plain")],
    [/=>|[{}()[\];,.<>+\-*/%=&|!?:~^@]/y, "punctuation"],
  ],
  ts: [],
  json: [
    [/"(?:\\.|[^"\\\n])*"?/y, (_m, s) => (/^\s*:/.test(s.next) ? "property" : "string")],
    [/-?(?:\d+(?:\.\d+)?(?:e[+-]?\d+)?)/iy, "number"],
    [/true|false|null/y, "number"],
    [/[{}[\]:,]/y, "punctuation"],
  ],
  css: [
    [/\/\*[\s\S]*?(?:\*\/|$)/y, "comment"],
    [/"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?/y, "string"],
    [/@[\w-]+/y, "keyword"],
    [/#[\da-f]{3,8}\b/iy, (_m, s) => (s.depth > 0 ? "number" : "keyword")],
    [/-?(?:\d*\.)?\d+(?:px|rem|em|%|s|ms|deg|vh|vw|fr|ch|dvh)?/iy, (_m, s) => (s.depth > 0 ? "number" : "plain")],
    [/--[\w-]+|[a-z-]+(?=\s*:)/iy, (_m, s) => (s.depth > 0 ? "property" : "keyword")],
    [/[.#]?[A-Za-z_][\w-]*/y, (_m, s) => (s.depth > 0 ? "plain" : "keyword")],
    [/[{}();:,>+~*=[\]]/y, "punctuation"],
  ],
  python: [
    [/#[^\n]*/y, "comment"],
    [/(?:[bft]r|r[bft]|[rbfut])?(?:"""(?:\\[\s\S]|[^\\])*?(?:"""|$)|'''(?:\\[\s\S]|[^\\])*?(?:'''|$)|"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?)/iy, "string"],
    [/@[A-Za-z_][\w.]*/y, (_m, s) => (s.lineStart ? "keyword" : "plain")],
    [/(?:0[xob][\da-f_]+|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:e[+-]?\d+)?j?)/iy, "number"],
    [
      /[\p{L}_][\p{L}\p{N}_]*/uy,
      (m, s) => (PY_CONSTANTS.has(m) ? "number" : PY_KEYWORDS.has(m) || (s.lineStart && PY_SOFT_KEYWORDS.has(m) && /^[ \t]+[^=\s]/.test(s.next)) ? "keyword" : s.depth > 0 && /^\s*=(?!=)/.test(s.next) ? "property" : "plain"),
    ],
    [/->|:=|[{}()[\];,.<>+\-*/%=&|!:~^@]/y, "punctuation"],
  ],
  shell: [
    [/(?:^|(?<=\s))#[^\n]*/my, "comment"],
    [/"(?:\\.|[^"\\])*"?|'[^']*'?/y, "string"],
    [/\$\{[^}]*\}|\$[\w@#?$!*-]/y, "number"],
    [/--?[\w-]+(?:=)?/y, (_m, s) => (s.lineStart ? "keyword" : "property")],
    [/[\w./-]+/y, (m, s) => (s.lineStart || SH_KEYWORDS.has(m) ? "keyword" : "plain")],
    [/[|&;<>()\\]+/y, "punctuation"],
  ],
  go: [
    [/\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/y, "comment"],
    [/"(?:\\.|[^"\\\n])*"?|`[^`]*`?|'(?:\\.|[^'\\\n])*'?/y, "string"],
    [/(?:0[xob][\da-f_]+|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:e[+-]?\d+)?i?)/iy, "number"],
    // Name: x inside braces is a field; gofmt always puts a space after that colon, and none in a[i:j].
    [/[\p{L}_][\p{L}\p{N}_]*/uy, (m, s) => (GO_CONSTANTS.has(m) ? "number" : GO_KEYWORDS.has(m) ? "keyword" : s.depth > 0 && /^:[ \t]/.test(s.next) ? "property" : "plain")],
    [/:=|<-|[{}()[\];,.<>+\-*/%=&|!:~^]/y, "punctuation"],
  ],
  sql: [
    [/--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/y, "comment"],
    [/e'(?:\\[\s\S]|''|[^'\\])*'?|'(?:''|[^'])*'?|\$(\w*)\$[\s\S]*?(?:\$\1\$|$)/iy, "string"],
    [/"[^"\n]*"?|`[^`\n]*`?/y, "plain"],
    [/::/y, "punctuation"],
    [/\$\d+|[:@][A-Za-z_]\w*/y, "property"],
    [NUMBER, "number"],
    [/(?<=\.)[\p{L}_][\p{L}\p{N}_$]*/uy, "plain"],
    [/[\p{L}_][\p{L}\p{N}_$]*/uy, (m) => (SQL_CONSTANTS.has(m.toUpperCase()) ? "number" : SQL_KEYWORDS.has(m.toUpperCase()) ? "keyword" : "plain")],
    [/[()[\],;.<>+\-*/%=|!~?]/y, "punctuation"],
  ],
  yaml: [
    [/(?:^|(?<=\s))#[^\n]*/my, "comment"],
    [/^(?:---|\.\.\.)(?=\s|$)/my, "punctuation"],
    // A block of text after | or >: every line indented deeper than its key. The key of a list item sits past the dash.
    [/(?<=^( *)(?! |- )[^\n]*:[ \t]+|^( *)-[ \t]+)[|>][-+\d]*[ \t]*(?:#[^\n]*)?(?:\n(?:\1\2[ \t]+[^\n]*|[ \t]*(?=\n|$(?![\s\S]))))*/my, "string"],
    [/(?<=^( *)- [^\n]*:[ \t]+)[|>][-+\d]*[ \t]*(?:#[^\n]*)?(?:\n(?:\1 {3}[^\n]*|[ \t]*(?=\n|$(?![\s\S]))))*/my, "string"],
    // A key: at the start of a line or a list item, or inside { }, and followed by a colon and a space.
    [/(?<=^[ \t]*(?:[-?][ \t]+)*|[{,]\s*)(?:"(?:\\.|[^"\\\n])*"|'(?:''|[^'\n])*'|(?:[^\s#"'&*!|>%@`{}[\],?:-]|[-?:](?=\S))(?:[^\n#:{}[\],]|:(?=\S)|(?<=\S)#)*?)(?=[ \t]*:(?:\s|$))/my, "property"],
    [/[-?](?=\s|$)|[:,[\]{}]/my, "punctuation"],
    [/[&*][^\s,[\]{}]+|!\S*/y, "keyword"],
    // Quotes, numbers and constants count only where a value starts. Inside a sentence they are ordinary text.
    [/(?<=(?:^|[:,[{-])\s*)(?:"(?:\\[\s\S]|[^"\\])*"?|'(?:''|[^'])*'?)/my, "string"],
    [/(?<=(?:^|[:,[{-])\s*)(?:true|false|null|yes|no|on|off|~|[-+]?(?:0[xo][\da-f]+|\d[\d_]*(?:\.\d+)?(?:e[-+]?\d+)?|\.\d+))(?=[ \t]*(?:$|[,\]}]|[ \t]#))/imy, "number"],
    [/(?:[^\s,[\]{}:]|:(?=\S))+/y, "plain"],
  ],
};
rules.ts = rules.js;

/** Markup: tags, attributes and their values, with what is inside script and style read as code. */
function tokenizeHtml(code: string): Token[] {
  const out: Token[] = [];
  const parts = /<!--[\s\S]*?(?:-->|$)|<![^>]*>?|<\/?[A-Za-z][^\s/>]*(?:"[^"]*"?|'[^']*'?|[^"'>])*>?/g;
  let at = 0;
  const text = (to: number) => to > at && out.push({ kind: "plain", text: code.slice(at, to) });
  for (let m = parts.exec(code); m; m = parts.exec(code)) {
    text(m.index);
    at = parts.lastIndex;
    const tag = m[0];
    if (tag.startsWith("<!")) {
      out.push({ kind: tag.startsWith("<!--") ? "comment" : "keyword", text: tag });
      continue;
    }
    const [, open, name, rest] = /^(<\/?)([^\s/>]+)([\s\S]*)$/.exec(tag)!;
    out.push({ kind: "punctuation", text: open! }, { kind: "keyword", text: name! });
    for (const [part, space, equals, value] of rest!.matchAll(/(\s+|\/?>|\/)|(=)|((?<==\s*)(?:"[^"]*"?|'[^']*'?|[^\s"'>]+))|[^\s=/>]+/g)) out.push({ kind: value ? "string" : equals ? "punctuation" : space ? (space.trim() ? "punctuation" : "plain") : "property", text: part });
    const inner = open === "<" && !tag.endsWith("/>") && tag.endsWith(">") && /^(script|style)$/i.exec(name!);
    if (!inner) continue;
    const end = code.slice(at).search(new RegExp(`</${inner[0]}`, "i"));
    const to = end < 0 ? code.length : at + end;
    const language = /style/i.test(inner[0]) ? "css" : /\stype\s*=\s*["']?[^"'\s>]*(?:json|importmap)/i.test(rest!) ? "json" : "js";
    out.push(...tokenize(code.slice(at, to), language));
    at = parts.lastIndex = to;
  }
  text(code.length);
  return out;
}

/**
 * Splits code into tokens; anything no rule matches is plain text. Small on purpose: no grammar, just the shapes.
 * A language it doesn't know is plain text. For one of your own, pass its rules in place of the name.
 */
export function tokenize(code: string, language: CodeLanguage | (string & {}) | CodeRule[]): Token[] {
  if (language === "html") return tokenizeHtml(code);
  const known = typeof language === "string" ? (Object.hasOwn(rules, language) ? rules[language as keyof typeof rules] : undefined) : language;
  if (!known) return [{ kind: "plain", text: code }];
  const list = known.map(([re, kind]): CodeRule => [re.sticky ? re : new RegExp(re.source, `${re.flags.replace("g", "")}y`), kind]);
  const out: Token[] = [];
  const push = (kind: TokenKind, text: string) => {
    const last = out[out.length - 1];
    if (last && last.kind === kind && kind === "plain") last.text += text;
    else out.push({ kind, text });
  };
  let depth = 0;
  let lineStart = true;
  let i = 0;
  outer: while (i < code.length) {
    const ch = code[i]!;
    if (ch === "\n" || ch === " " || ch === "\t") {
      push("plain", ch);
      if (ch === "\n") lineStart = true;
      i++;
      continue;
    }
    // A shell prompt at the start of a line is punctuation, and the command after it starts the line.
    if (language === "shell" && lineStart && code.startsWith("$ ", i)) {
      push("punctuation", "$");
      i += 1;
      continue;
    }
    for (const [re, kind] of list) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (!m || m[0].length === 0) continue;
      const text = m[0];
      const resolved: TokenKind = typeof kind === "function" ? kind(text, { depth, lineStart, next: code.slice(i + text.length, i + text.length + 3) }) : kind;
      if (text === "{" || text === "(" || text === "[") depth++;
      if ((text === "}" || text === ")" || text === "]") && depth > 0) depth--;
      // In shell, the line's command is its first word; a pipe or && starts another.
      lineStart = language === "shell" && resolved === "punctuation" && /[|&;]/.test(text);
      push(resolved, text);
      i += text.length;
      continue outer;
    }
    push("plain", ch);
    lineStart = false;
    i++;
  }
  return out;
}

/** Tokens split into lines, cutting tokens that span lines (block comments, template strings). */
export function toLines(tokens: Token[]): Token[][] {
  const lines: Token[][] = [[]];
  for (const t of tokens) {
    const parts = t.text.split("\n");
    parts.forEach((part, k) => {
      if (k > 0) lines.push([]);
      if (part) lines[lines.length - 1]!.push({ kind: t.kind, text: part });
    });
  }
  return lines;
}
