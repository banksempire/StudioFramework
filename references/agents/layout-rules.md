# Layout rules

## Panel vocabulary and bind

Panel components are `text | input | button | buttonRow | tree | keyValueList | list | form | header | banner | table | component` (shape in `src/types/panel.ts`). One button type covers all click intents: without `items` a click emits its `action`; with `items` (inline or `bind`-supplied) it opens a menu and emits `action` with the chosen item. Every type except `component` accepts `bind` — a key registered via `registerPanelData(key, getter)` whose reactive value supplies the content (the viewmodel); user gestures funnel to the app as panel actions (framework emits, app handles). The faceted table filter pipeline is pinned by `check:table`.

## Layout file

`src/layout/framework.layout.json` is loaded at startup (the live file in git is the single home).

Layout-authoring facts: form fields share a row via `line`/`span`; `rightPanels` are keyed by the panel's `content` (falling back to `id`); `workspace.emptyContent` names the empty-state tab; status items may carry `component`/`bind`/`props` (label optional when `component` is set); list-backed h2s take their rendered label from the panel-data `title` (the layout h2 title is the fallback).

## Section hierarchy rules (enforced by the loader, fail-quick at startup)

- Exactly three header levels: H1 groups own H2 sections; H3 sections nest **inside their owning H2's** `components` array (mixed with leaf components, rendered in array order). There is no flat H3-after-H2 form.
- `h1` groups carry `h2` sections only — a `heading: 3` entry at the h1 level is a level jump and fails the load.
- A docker array entry may be a builtin reference — exactly `{ "builtin": "<name>" }` (any other key alongside `builtin` fails the load). Builtins live in `src/layout/builtins.json`, are expanded by the loader through the same validation, and are how a downstream app enables a framework-provided docker app in one line at any position in the bar. **Builtins are enabled by default**: any builtin not explicitly placed in the docker array is appended to the bar automatically; the root key `"builtins": { "<name>": false }` opts out (values must be booleans, unknown names fail the load).
- `components: []` is illegal for H2 and H3 alike; every section carries at least one entry (leaf or nested H3).
- An H3 declares `heading: 3`, may not set `height`, and cannot contain further sections. H2 `heading` is always 2.
- Every panel has at least one H1; every H1 has at least one H2.
- Popups follow the same shape one level shallower: `PopupH2` carries `fields` (optional when a `list: { bind }` component is bound instead) plus an optional `h3: PopupH3[]` nesting list — there is no heading flag. Every `PopupAction` declares `close` explicitly: `true` has the framework dismiss the dialog after emitting the action; `false` means the consumer's action handler owns closing (form submits stay open on validation/API errors and close on success).

## Component registration guard

`type: "component"` keys resolve only against framework-registered built-ins (`registerBuiltinPanelComponent`, called by StudioFramework itself). The public `registerPanelComponent` throws on use, and rendering an unregistered key raises — downstream apps cannot render their own components in JSON layouts. Enforced by `check:registryguard`.

## Component sizing

Components in JSON-defined layouts — panel and dialog forms alike, desktop and mobile — never impose min-widths. Controls shrink into their slot (`min-width: 0` on the control chain) and grow exactly to it; dialogs hug their content (fixed-size fields like the color wheel opt out via `sf-form-field--wheel`). Mobile mode changes only the container width. Enforced by `check:formwidth` (the sizing law: SFEP-0002).
