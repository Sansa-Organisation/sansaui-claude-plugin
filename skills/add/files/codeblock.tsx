"use client";

import { type CSSProperties, Fragment, useEffect, useMemo, useRef, useState } from "react";
import { cx } from "./lib";
import { useScrollEdges } from "./scroll-edges";
import { CheckIcon, CopyIcon } from "./icon-set";
import { type CodeLanguage, type CodeRule, type Token, type TokenKind, tokenize, toLines } from "./codeblock-model";

export { type CodeLanguage, type CodeRule, type Token, type TokenKind, tokenize, toLines };

export interface CodeBlockProps {
  code: string;
  /** One of the built-in languages, or the name of any other. The code of one it doesn't know has no colors. */
  language?: CodeLanguage | (string & {});
  /** The code already split into colored pieces, for a language of your own: from tokenize(code, rules), or from another highlighter. */
  tokens?: Token[];
  /** Shown in the header and naming the block. */
  filename?: string;
  /** Line numbers; on by default when there is more than one line. */
  lineNumbers?: boolean;
  /** Lines to mark, 1-based: single lines or [from, to] ranges. */
  highlight?: (number | [number, number])[];
  copyable?: boolean;
  /** "lg" is sized for reading, beside article text. Default "md". */
  size?: "md" | "lg";
  className?: string;
  /** Height before the code scrolls. */
  maxHeight?: number | string;
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Without the async clipboard (an insecure page, an old browser), fall back to a hidden selection.
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;opacity:0;pointer-events:none";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

/** A copy button that shows a check and announces "Copied" for two seconds. */
export function useCopy() {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async (text: string) => {
    if (!(await copyText(text))) return;
    setDone(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), 2000);
  };
  return { done, copy, Icon: done ? CheckIcon : CopyIcon };
}

const languageNames: Record<CodeLanguage, string> = { js: "JavaScript", ts: "TypeScript", json: "JSON", css: "CSS", html: "HTML", python: "Python", go: "Go", sql: "SQL", yaml: "YAML", shell: "Shell", text: "Text" };

/** Code to read and copy, with a filename, line numbers, highlighted lines and simple syntax colors. */
export function CodeBlock({ code, language = "text", tokens, filename, lineNumbers, highlight = [], copyable = true, size = "md", className, maxHeight }: CodeBlockProps) {
  const lines = useMemo(() => toLines(tokens ?? tokenize(code.replace(/\n$/, ""), language)), [code, language, tokens]);
  const marked = useMemo(() => {
    const set = new Set<number>();
    for (const h of highlight) if (Array.isArray(h)) for (let n = h[0]; n <= h[1]; n++) set.add(n);
    else set.add(h);
    return set;
  }, [highlight]);
  const numbers = lineNumbers ?? lines.length > 1;
  const { done, copy, Icon } = useCopy();
  const button = copyable && (
    <button type="button" className="sui-codeblock-copy" aria-label="Copy code" data-selected={done ? "" : undefined} onClick={() => copy(code)}>
      <Icon />
    </button>
  );
  const pre = useRef<HTMLPreElement>(null);
  const more = useScrollEdges(pre);
  const label = filename ? `Code, ${filename}` : `Code${language !== "text" ? `, ${language}` : ""}`;
  return (
    <figure className={cx("sui-codeblock", className)} data-size={size} aria-label={filename ?? undefined}>
      {(filename || button) && (
        <figcaption className="sui-codeblock-header">
          <span className="sui-codeblock-filename">{filename ?? (Object.hasOwn(languageNames, language) ? languageNames[language as CodeLanguage] : language)}</span>
          {button}
        </figcaption>
      )}
      <pre ref={pre} className="sui-codeblock-pre" dir="ltr" tabIndex={0} aria-label={label} style={{ "--_digits": String(lines.length).length, maxHeight, "--_more-left": more.left ? 1 : 0, "--_more-right": more.right ? 1 : 0 } as CSSProperties}>
        {/* Browsers give code a font of its own (Courier on a Mac), so it has to be told to keep the block's. */}
        <code style={{ font: "inherit" }}>
          {lines.map((line, n) => {
            const on = marked.has(n + 1);
            // A highlighted line is a <mark>, which screen readers can announce, without adding text to copy.
            const Line = on ? "mark" : "span";
            return (
              <Line key={n} className="sui-codeblock-line" data-selected={on ? "" : undefined}>
                {numbers && (
                  <span className="sui-codeblock-gutter" aria-hidden="true">
                    {n + 1}
                  </span>
                )}
                <span className="sui-codeblock-code">
                  {line.map((t, k) =>
                    t.kind === "plain" ? (
                      <Fragment key={k}>{t.text}</Fragment>
                    ) : (
                      <span key={k} className={`sui-codeblock-${t.kind}`}>
                        {t.text}
                      </span>
                    ),
                  )}
                </span>
              </Line>
            );
          })}
        </code>
      </pre>
      <span className="sui-codeblock-live" aria-live="polite">
        {done ? "Copied" : ""}
      </span>
    </figure>
  );
}
