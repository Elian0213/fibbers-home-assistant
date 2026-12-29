# Contributing to Fibbers

Fibbers is a Home Assistant HACS **Dashboard (plugin)** repository: one JS bundle with the
custom cards and the optional per-dashboard theming.

## Architecture

- **Lit web components.** Lit is the runtime dependency (plus `class-variance-authority` for
  variants); styling is Tailwind utilities compiled into a shared adopted stylesheet. Vite bundles
  `src/` into one minified IIFE at `dist/fibbers.js`.
- **`dist/fibbers.js` is committed** because HACS serves it. Edit `src/`, run `bun run build`;
  never hand-edit the bundle.
- Anything that must pin to the viewport (the bar, a window, its backdrop) renders into
  `document.body`, because inside a Lovelace view `position: fixed` resolves against the scrolling
  content box, not the window. These body-rendered elements are reference-counted singletons, so
  several card instances (one per view) never stack duplicates.

### `src/`

`index.ts` loads every card; a card registers itself with `registerCard` from `core/register.ts`.
`registry.test.ts` checks that each one has a stub config and an editor.

| Folder                   | What goes there                                                                                                                                                                                                                                          |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `core/`                  | Singletons that touch Home Assistant's page: the bottom bar (`body-layer.ts` and `nav-*.ts`), the theme and global CSS, the styles written into Home Assistant's header, more-info, the toast, the form editor, registration |
| `foundation/`            | How controls look: button, row, slider, stepper, switch, the status row, bars and charts, the window, the type scale                                                                                                 |
| `shared/`                | Helpers without a look: `i18n`, `time`, `history`, `color`, `actions`, `gestures`, `util`, `icon`, `assets`, `tw`, and what a card needs to follow the states (`hass-gate`, `child-cards`)                                   |
| `cards/<group>/`         | One file per card, with the windows and helpers only that group uses beside it. The groups: `finance`, `home`, `layout`, `lights`, `media`, `sensors`. `media/remote/` is the one card with a folder of its own                             |
| `cards/finance/lib/`     | What the finance cards share: the money logic (formats, pay periods, flows, savings), each with its test, and the base classes and parts the cards are built from                                                                                        |
| `cards/finance/windows/` | The windows of the finance cards                                                                                                                                                                                                                         |
| `generated/`             | `tailwind.gen.js`, `tokens.gen.js` and `icons.core.gen.js`, written by `gen-tw` and `gen-icons`. Never edited by hand                                                                                                                                                     |
| `translations/`          | `en.json` and `nl.json`                                                                                                                                                                                                                                  |
| `types/`                 | The types of Home Assistant that the cards use                                                                                                                                                                                                           |

A **window** is what opens over the page: `foundation/window.ts`.

`scripts/migrate-4.mjs` moves a dashboard of version 3 to these cards. The story **Pages › Moved** gives
what it writes, and the YAML in the docs, to the cards themselves.

## Build and test

```bash
bun install
bun run build         # src/ -> dist/fibbers.js
bun run watch         # rebuild on change (unminified, with a source map)
bun run check         # see below
bun run test:stories  # build, then every story as a browser test with an axe pass
                      # (STORYBOOK_LANG=nl)
bun run storybook     # Storybook on :6009 with live rebuild
```

`bun run check` runs, in this order: prettier on `src/`, the type check, eslint (a warning fails
it), knip for unused files and exports, the unit tests (`bun test src`), the build, the icon check,
the check for Dutch text outside the translations, and a parse of `dist/fibbers.js`. It builds
late: when an earlier step fails, `dist/` is still the old one.

The root uses bun (`bun.lock`). `storybook/` is a package of its own with npm and its own
`package-lock.json`: `cd storybook && npm ci` once.

No Home Assistant instance is needed. **Storybook** is the main tool: every card against a stubbed
`hass`, each state its own story, YAML under **Show code**. Every story is also a test, with axe.
What needs Lovelace around the card has a story that builds it: `Nav › Pinned` has the card in a
transformed block, as a view is, with a plain fixed block beside it that _must_ fail; and
`Nav › HidesHaTabsInShell` checks `hide_ha_tabs` against Home Assistant's header.

CI runs `bun run gen-icons`, `bun run check`, a `git diff --exit-code` on `dist/` and
`src/generated/`, and the story tests. So commit `dist/` and `src/generated/` with your `src/`
change.

## Design tokens

`styles/tailwind.css` is the one source of the colors, corners, sizes and fonts. Cards use them as
Tailwind utilities (`bg-card2`, `text-muted`, `rounded-box`). `gen-tw` also writes the colors to
`src/generated/tokens.gen.js` (`T`), for CSS that can't use a class: the bar and the palette for the
rest of Home Assistant. Never write a hex in a card. The cards are dark only.

**Mint** is on, selected, money in and on plan. **White** is text, amounts and savings. **Orange**
is late, over plan, offline or something that needs you, and nothing else. **Gray** is off, and
money between your own accounts.

`--spacing` is 4 px and not a rem, as Home Assistant's root font is 14 px.

The fonts are in `fonts/`, with their licenses. Jersey 20 goes in the bundle; the build puts Geist
next to it as `dist/geist.woff2`. `src/core/fonts.ts` adds both to the document.

A card draws nothing of its own that `foundation/` has: a row, a switch, a slider, a button, a bar, a
chart, a status. **Pages › Parts** in Storybook shows them all.

## Home Assistant gotchas

- **`position: fixed` doesn't pin to the viewport inside a view** — render viewport-pinned
  chrome into `document.body`. This is the single most important constraint here.
- **HA sets theme variables inline on `document.documentElement`**, so the global CSS injector
  must use `html { --x: … !important }` to win. Custom properties inherit into shadow DOM,
  which is how it restyles more-info dialogs.
- **`ha-icon` is globally available** in HA; in Storybook it's stubbed. Fibbers'
  own icons use `<fib-icon>`, which inlines Solar SVGs or falls back to `ha-icon` for `mdi:`.
- **"Updates pending" is the `update` domain, not a named entity** — count `states.update`
  with state `on`.
- `set hass` fires on **every** state change in the house — diff the entities you care about
  and bail early.

## Adding an icon

Use `icon: solar:<name>-bold-duotone` and run `bun run gen-icons`. It writes two files:

- `src/generated/icons.core.gen.js`: only the `solar:` names found in `src/` and
  `storybook/stories/`. These are in the bundle.
- `dist/icons.full.json`: the whole Solar Bold Duotone style. `<fib-icon>` (`src/shared/icon.ts`)
  fetches it once, the first time a dashboard names an icon that isn't in the bundle, from
  `/hacsfiles/fibbers-home-assistant/icons.full.json` or `window.FIBBERS_ICONS_URL`. Geist
  comes from the same folder.

`bun run check` fails when `src/` or a story names a `solar:` icon that isn't in the core file:
`gen-icons` wasn't run, or the name isn't a bold-duotone icon. An `mdi:` or `hass:` icon is drawn by
Home Assistant's `ha-icon`.

## Releasing

1. On a branch: `version` in `package.json` (the bundle banner and `window.FIBBERS.VERSION` read
   it) and in `docs/accessibility.md`, and the section `## [X.Y.Z] — Unreleased` in `CHANGELOG.md`.
   A version number is never used twice.
2. `bun run check` and the story tests, then a pull request. CI and the HACS validation run on it.
3. Merge with a merge commit. On `main`, set the date in the changelog.
4. When `main` is green, tag it `X.Y.Z`, without a `v`, and push the tag. The **release** workflow
   runs the check again, compares `dist/` with the commit, and makes a GitHub release with
   `fibbers.js`, `icons.full.json` and `geist.woff2`, which is what HACS reads.
5. Give the release the title `[0X.0Y.0Z] Short title` and the changelog section as notes.

The default HACS store (optional, once, by hand): a pull request that adds the repository to
[`hacs/default`](https://github.com/hacs/default) under `plugin`, alphabetically. Until then users
add it as a custom repository.

## License

By contributing you agree your contributions are licensed under the [MIT License](LICENSE).
