---
name: check
description: Checks files that use SansaUI components for mistakes, with line numbers. Finds props, values and color variables that don't exist, imports from the wrong SansaUI file, raw colors, uneven spacing, and buttons, fields and images without labels. For .tsx, .jsx, .ts, .html and .css files, on request or after writing a screen with SansaUI.
argument-hint: <file...>
---

# Check files that use SansaUI

The script reads the files you name and prints what to fix. It runs on this computer: it sends nothing, writes nothing and never runs the code it reads. It needs Node 20 or later.

```bash
node "${CLAUDE_SKILL_DIR}/scripts/check.mjs" app/billing/page.tsx app/team/page.tsx
```

If that folder isn't known, `scripts/check.mjs` is next to this file.

## Reading the result

- **Must fix**: the screen breaks, or some people can't use it. A prop that doesn't exist, an import from the wrong file, a button without a name.
- **Should fix**: it works, but won't follow the design language or a palette change. A raw color, a native control where a component exists.
- **Consider**: a small thing to look at. Spacing off the 4px steps, title case, a link to "#".

The connector's `get_component` tool has the props of each component, for a fix that isn't obvious from the message. When a label or an image's description is missing and the code doesn't show what it should say, ask the person, or say which words you chose. Run the check again after fixing.

## Accepting a finding

A finding can be wrong when something was chosen on purpose, such as a brand color in a logo. Ask the person before accepting one they didn't choose. Then put a comment with the reason on that line, or alone on the line above, and the check leaves the line out:

```tsx
{/* sansaui-accept: a row in a list, which Button can't be */}
<button className="row" onClick={open}>Harbor lease</button>
<path fill="#d4380d" /> {/* sansaui-accept: the logo's own red */}
```

In CSS it is `/* sansaui-accept: reason */`, in HTML `<!-- sansaui-accept: reason -->`, and in a script `// sansaui-accept: reason`. Keep the comment on one line. It accepts everything found on the line it covers, so don't use it to get past a mistake. Fix those.

Colors in a file with no markup, such as the colors a product comes in, are data and aren't reported.

## What it doesn't see

It reads one file at a time, so it doesn't notice that a component's file is missing from the project; the `add` skill adds it. It reads code, not the finished page. It doesn't know what your other stylesheets do, and it can't judge whether a text sounds generated or a heading breaks well. It can't tell whether text is readable on its background, whether something is cut off, or whether the page looks right. Say what was checked, not that the screen is finished.
