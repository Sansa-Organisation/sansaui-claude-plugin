# SansaUI for Claude

SansaUI is a library of React and CSS interface components in eight design languages. With this plugin, Claude can look components up while it builds a screen, add the free ones to your project, and check what it wrote.

## What's in it

| Part | What it does |
| --- | --- |
| **Connector** (`https://sansaui.my/mcp`) | Looks up components, props, examples, palettes and docs. It receives search words, the names of components and icons, and choices of look, such as colors, style and size. It has no way to take a file. |
| **`add` skill** | Copies SansaUI's free component files from this plugin into your React project. |
| **`check` skill** | Reads files you name and lists mistakes: props that don't exist, raw colors, missing labels, uneven spacing. |

## What it runs, sends and writes

- Both skills run a Node script from this folder, on the computer Claude is working on. Node 20 or later is needed.
- **Your files are never sent to us.** The scripts have no network code. They don't start other programs.
- `check` writes nothing. `add` writes inside your project only: the components folder, `sansaui.json`, an import in your global stylesheet and, with Tailwind, a PostCSS config when there is none. It keeps files you changed, unless you ask for `--overwrite`.
- `add` prints the package command your project needs. It doesn't run it.
- There is no account, no key and no tracking.

## Try it

- Set up SansaUI in this project with the Harbor palette, then build a settings page.
- Which SansaUI components can ask people to confirm before they delete something?
- Check app/billing/page.tsx with SansaUI and fix what it finds.

## Free and Pro

The components in this plugin are free under the MIT license. Pro components show their props and examples through the connector, but their code isn't here. With a paid plan, the connector gives Claude their source after you sign in to SansaUI.

## Other people's work

`skills/check/scripts/parser` is [@babel/parser](https://github.com/babel/babel), MIT license, unchanged except that it is split into several files. The design languages are inspired by public design guidelines. The companies behind them did not make or endorse SansaUI.

Help: support@sansaui.my. Privacy: https://sansaui.my/legal/privacy
