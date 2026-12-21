# Contributing to Fibbers

Fibbers is a Home Assistant HACS **Dashboard (plugin)** repository: one JS bundle with the
custom cards and the optional per-dashboard theming.

## Architecture

- **Lit web components.** Lit is the runtime dependency (plus `class-variance-authority` for
  variants); styling is Tailwind utilities compiled into a shared adopted stylesheet. Vite bundles
  `src/` into one minified IIFE at `dist/fibbers.js`.
- **`src/` layout**: `index.ts` (the card registry) · `cards/<domain>/` (`lights`, `media`,
  `climate`, `sensors`, `inputs`, `layout`, `money`) · `pages/` (cards that compose other cards,
  e.g. `fibbers-finance`) · `core/` (body-portal singletons, theming, navigation, the form editor)
  · `shared/` (widgets and helpers: `ui`, `util`, `i18n`, `icon`, `actions`, `history`, `time`,
  `tw`, `tokens`) · `generated/` (`tailwind.gen.js`, `icons.core.gen.js`) · `translations/`.
- **`dist/fibbers.js` is committed** because HACS serves it. Edit `src/`, run `bun run build`;
  never hand-edit the bundle.
- Anything that must pin to the viewport (nav bar, sheet, backdrop) renders into `document.body`,
  because inside a Lovelace view `position: fixed` resolves against the scrolling content box, not
  the window. These body-rendered elements are reference-counted singletons, so several card
  instances (one per view) never stack duplicates.

## Build and test

```bash
bun install
bun run build         # src/ -> dist/fibbers.js
bun run watch         # rebuild on change (unminified, with a source map)
bun run check         # prettier + typecheck + eslint + unit tests + build + icon/i18n guards + parse
bun run test:stories  # every story as a browser test + an axe a11y pass
bun run storybook     # Storybook on :6009 with live rebuild
```

No Home Assistant instance is needed. **Storybook** is the main tool: every card against a stubbed
`hass`, each state its own story, YAML under **Show code**. Two standalone harnesses cover what
Storybook can't (they load `../../dist/fibbers.js` against a stubbed `hass`, no network):

- **`test/fixtures/fixture.html`** proves the nav bar pins by reproducing Lovelace's containing
  block (a transformed ancestor), with a naive in-tree control that _must_ fail.
- **`test/fixtures/hatabs-fixture.html`** asserts the six `hide_ha_tabs` acceptance criteria.

CI runs `bun run check`, a "dist is in sync with src" check (`git diff --exit-code` on `dist/` and
`src/generated/`) and the story tests, so always `bun run build` and commit `dist/` with your
`src/` change.

## Design tokens

Cards style with the theme-aware `--color-*` custom properties defined in `styles/tailwind.css`
(a dark set and a light set, swapped by `ThemeController`) — usually through their Tailwind
utilities (`bg-card2`, `text-muted`, `border-line`, …). Never hardcode a hex in a card. The raw
palette also lives in `src/shared/tokens.ts` (`T`) for the nav bar's interpolated CSS.

Semantics: **green** = brand / active / positive, **amber** = attention/warning (the alert card,
and in the finance cards what is over budget, short, open or late), **red** = error, **blue** = info. Lit rooms/scenes glow
`linear-gradient(145deg,#1E3427,#132016)` with a `#2E5238` border.

## Home Assistant gotchas

- **`position: fixed` doesn't pin to the viewport inside a view** — render viewport-pinned
  chrome into `document.body`. This is the single most important constraint here.
- **HA sets theme variables inline on `document.documentElement`**, so the global CSS injector
  must use `html { --x: … !important }` to win. Custom properties inherit into shadow DOM,
  which is how it restyles more-info dialogs.
- **`ha-icon` is globally available** in HA; outside HA (the harnesses) it's stubbed. Fibbers'
  own icons use `<fib-icon>`, which inlines Solar SVGs or falls back to `ha-icon` for `mdi:`.
- **"Updates pending" is the `update` domain, not a named entity** — count `states.update`
  with state `on`.
- `set hass` fires on **every** state change in the house — diff the entities you care about
  and bail early.

## Adding an icon

The full Solar Bold Duotone style is bundled, so just use `icon: solar:<name>-bold-duotone` in a
card — no generator step. `bun run check` fails if a card or story references a name that isn't a
real bold-duotone icon (or a non-duotone Solar style). Any `mdi:` / `hass:` icon still works too
(rendered by HA's `ha-icon`).

## Releasing

1. Bump `version` in `package.json` (the bundle banner and `window.FIBBERS.VERSION` read it) and update `CHANGELOG.md`.
2. `bun run check`, commit, push to `main`; CI and HACS validation run.
3. Tag and push: `git tag 2.4.0 && git push origin 2.4.0` (a `v2.4.0` tag works too). The
   **release** workflow cuts a GitHub Release with `fibbers.js` and `icons.full.json` (what HACS
   reads).
4. Set the repo description + topics (required by HACS), once:
   ```bash
   gh repo edit Elian0213/fibbers-home-assistant \
     --description "A phone-first, bottom-nav dashboard for Home Assistant: a pinned bottom bar, drag-away sheets, and 40+ self-computing cards that match your light/dark theme. One file, no card-mod, no kiosk-mode. Lit + Tailwind." \
     --add-topic home-assistant --add-topic lovelace --add-topic hacs --add-topic custom-card
   ```
5. **Default HACS store** (optional, one-time, manual): open a PR adding the repo to
   [`hacs/default`](https://github.com/hacs/default) under `plugin`, alphabetically. Until then
   users install via **HACS → Custom repositories** (category **Dashboard**).

## License

By contributing you agree your contributions are licensed under the [MIT License](LICENSE).
