# The navigation system

Home Assistant gives you a top tab bar and, on subviews, a back arrow that
always returns to the dashboard root. This replaces both with a bottom bar and a
real navigation stack. It is the part of Fibbers most worth getting right,
because it is the only chrome your household actually touches.

## Model

Three concepts, deliberately few:

| Concept | Meaning | Behaviour |
|---|---|---|
| **Tab** | A top-level destination (`Home`, `Lights`, `Music`, `TV`, `More`) | A stack **root**. Entering a tab clears the stack. |
| **Page** | A subview reached from a tab (`Alarm`, `Kitchen`, `System`) | **Pushed** onto the stack. |
| **Sheet** | A modal over the current page (room controls, all scenes) | Hash-based, never touches the stack. |

The stack lives in `sessionStorage` under `fibbers:navstack`, so it survives a
reload but not a new tab — which is the behaviour you want.

`window.FIBBERS.nav.stack` in the console shows it live.

### Why a stack rather than `history.back()`

`history.back()` walks the *browser's* history, which on a Lovelace dashboard is
polluted by hash changes from sheets, more-info dialogs, and HA's own internal
navigation. Pressing back after closing a sheet would reopen it. A stack that
only records real view changes gives predictable behaviour, and falls back to
`history.back()` only when it has nothing of its own.

### Back labelling

`fibbers-back` names the destination from where you actually came:

```yaml
type: custom:fibbers-back
fallback: /dashboard-home/more       # used on a cold deep-link
labels:                              # path -> human name
  /dashboard-home/more: More
  /dashboard-home/lights: Lights
  /dashboard-home/home: Home
```

Arrive at `System` from `More` and it reads *Back to More*. Arrive from
`Lights` and it reads *Back to Lights*. Open the URL directly and it uses
`fallback`. Set `label:` to pin the text and skip all of that.

### Tab highlighting from a page

A page is not a tab, so nothing lights up, wherever you came from. To light a tab
on the pages that belong to it, list them in `pages`:

```yaml
- name: More
  icon: solar:widget-bold-duotone
  path: /dashboard-home/more
  pages: [/dashboard-home/alarm, /dashboard-home/system]
```

`match: prefix` does the same for every page under the path of the tab itself.
`activeIndex()` looks for the tab's own path first, then `pages`, then the prefix.

## The two stories that prove it

The whole architecture rests on one claim: *`position: fixed` does not pin to the
viewport inside a Lovelace view.* A plain page does **not** reproduce that, so a
bar tested there pins correctly whether it renders to `document.body` or
in-tree, and the test passes for the wrong reason. Two stories in the
[demo](https://elian0213.github.io/fibbers-home-assistant/), under Cards → Shell
& Navigation → Nav, have what a plain page lacks.

**`Nav › Pinned`** puts the card inside a transformed block taller than the
window, as Lovelace has around a view:

```html
<div>   <!-- overflow-y: auto; height: 100vh -->
  <div> <!-- transform: translateZ(0); min-height: 260vh -->
    …the card, and a plain fixed block…
  </div>
</div>
```

The `transform` is what does it: a transformed ancestor becomes the containing
block for fixed descendants, so `bottom: 0` resolves to the bottom of the
*scrolling content*, not the window. `filter`, `contain`, `backdrop-filter` and
`will-change` all have the same effect.

The story has both arms:

- **Positive**: the bar of `fibbers-nav` hangs in `document.body`, so after the
  block is scrolled its `getBoundingClientRect().bottom` is still the height of
  the window.
- **Negative control**: a plain `position: fixed; bottom: 0` block beside the
  card must not be at the bottom of the window. If it is, the story is wrong,
  not the code.

It scrolls the block, not the window, and checks after the scroll: a block that
wasn't scrolled hides the bug.

**`Nav › HidesHaTabsInShell`** has the header of Home Assistant around the card
and checks `hide_ha_tabs`: nothing without the option, `true` hides only the
tabs, `"header"` the whole header. There is one style however often the page
changes, it is written again when Home Assistant draws the header anew, and it
is gone with the last card.

## The iOS checklist

Every item here is a bug that actually shipped in the card-mod version. They are
all handled in `dist/fibbers.js`; this is the list to check against if a new one
appears.

| Symptom | Cause | Fix in code |
|---|---|---|
| Thin lighter strip below the bar | Rubber-band overscroll drags the page past a fixed element and reveals the app background | `box-shadow: 0 60px 0 60px <nav>` paints a solid block below the bar. Do not replace with a taller element — the shadow costs no layout. |
| Bar flickers or ghosts while scrolling | `backdrop-filter` on a fixed element in WKWebView | Removed entirely. Solid `#161C1E` instead. If you want translucency, test on device first. |
| Bar juddering behind momentum scroll | Bar repainting on the main thread | `transform: translateZ(0)` promotes it to its own layer. |
| Bar sits too high / too low | `env(safe-area-inset-bottom)` is `0` unless the webview sets `viewport-fit=cover` | `calc(9px + env(safe-area-inset-bottom, 0px))` — a real floor plus the inset. |
| Wrong height after rotating | Safe-area inset changes, spacer does not | `ResizeObserver` on the bar plus `orientationchange` (with a 250 ms delay, because iOS reports the old inset immediately). |
| Grey flash on tap | Default tap highlight | `-webkit-tap-highlight-color: transparent`. |
| ~300 ms delay before the tab switches | Double-tap-to-zoom detection | `touch-action: manipulation`. |
| Pressed state never shows | `:active` is unreliable in WKWebView | `pointerdown`/`pointerup` set `data-pressed`. |
| Last card hidden behind the bar | Fixed element is out of flow, reserves no space | The card renders a spacer sized from the measured bar height, not a guess. |
| Duplicate bars after switching tabs | One card instance per view, each appending to body | Singleton with reference counting in `attach`/`detach`. |

### Not checked on a device yet

These still need a check on an iPhone:

- **Landscape**: the 250 ms `orientationchange` delay is a guess; if the spacer
  is briefly wrong, raise it.
- **HA companion app tab bar**: if you enable the app's own bottom tabs, they sit
  under ours. There is no detection for that yet — either turn them off in the
  app, or add a config offset.
- **`auto_hide: true`**: the scroll listener uses `capture: true` on `document`
  to catch HA's inner scroller. It works in Chrome; verify the momentum-scroll
  case on iOS before trusting it.
- **Keyboard open**: a fixed bottom bar can be pushed off-screen by the iOS
  keyboard. Not an issue today (no text inputs on these views) but it will be if
  you add a search field.

## Going further: a fully custom router

The current design keeps HA views for tabs and pages, and layers a stack on top.
That keeps the sections layout engine, one URL per view, and the per-view editor.

The alternative is one HA view containing a custom router: pages become hash
routes, and you get animated push/pop transitions like a native app. The
trade-off is real — you lose the visual editor, per-view URLs, `visibility`
conditions and the sections grid, and you own the layout engine forever.

Recommendation: don't. Add slide transitions to sheets instead, where they are
cheap and you already control the DOM. Revisit only if the tab-switch feeling
still bothers you after the sheets land.
