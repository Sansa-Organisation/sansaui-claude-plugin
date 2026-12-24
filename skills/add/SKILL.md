---
name: add
description: Sets SansaUI up in a React project, with a design language and a palette, and adds its free components as source files. For when someone asks to use, install, set up or add SansaUI or one of its components in a project.
argument-hint: setup | <component...> | list
---

# Add SansaUI to a project

The files come with this plugin. The script copies them into the project, where they belong to the person. It downloads nothing, writes only inside the project, and prints the package command instead of running it. It needs Node 20 or later and a project with React 19.

If the folder below isn't known, `scripts/add.mjs` is next to this file.

## Set up, once per project

```bash
node "${CLAUDE_SKILL_DIR}/scripts/add.mjs" setup --influence fluent --palette harbor
```

- `--influence` is the design language: sansa, cupertino, material, fluent, carbon, antd, primer or shadcn. One per product.
- `--palette <id>` picks one of the 50 palettes, or `--brand "#569C68" --name "Koda Sage"` makes one from a brand color.
- `--style tailwind` adds a Tailwind v4 theme. It is the default when the project already has Tailwind v4.
- `--project <path>` names the project when it isn't the current folder.

The connector's `list_looks` tool describes the influences and palettes. If the person hasn't chosen, suggest one and say which you used.

Setup writes `sansaui.json`, a components folder and its styles, and adds an import to the global stylesheet. A starter stylesheet that nobody has edited is replaced, because its rules would restyle the components. Then it prints:

- the packages to install, as a command. Run it if the person wants you to, or give it to them;
- anything left to do by hand, such as a build setting;
- how to wrap the app.

## Add components

```bash
node "${CLAUDE_SKILL_DIR}/scripts/add.mjs" button dialog table
```

Everything a component needs comes with it. A file the person has changed is kept, unless you add `--overwrite`; ask before using it, because their changes are lost.

`list` instead of names prints every free component. The connector's `search_components` tool finds one by what it is for. Before writing code with a component, read its props and example with `get_component`.

## Pro components

Their code isn't in this plugin. When someone wants one, say that it is part of a paid plan and offer the closest free component.

If they have a plan, the connector's `get_source` tool gives the files, and opens a page where they sign in the first time:

1. Write each file to the path it names. Get the other Pro items it lists the same way.
2. Run the script above with the free items it lists. That also adds the styles the new files use.
