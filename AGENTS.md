# StudioFramework — framework manual

Task-specific manual. The workspace contract (ground rules, workflow) lives in [`../AGENTS.md`](../AGENTS.md) and always applies. When this manual disagrees with the code, the code wins. Direction changes for this repo go through SFEPs — `references/enhancement-proposals/` proposal files, convention in [`references/enhancement-proposals/sfep-0000.md`](references/enhancement-proposals/sfep-0000.md), procedure in the repo's `doc-management` skill (`.agents/skills/doc-management/`); debate on the forum (Scope and Backwards Compatibility name both consumers).

## Role and constraints

- VSCode-like IDE shell for Vue 3 + TypeScript, fully data-driven: the entire UI (menu bar, docker, panels, workspace, status bar) is defined by a single JSON layout file loaded at startup.
- **Must remain framework-generic** — no consumer-specific code. Product content lives in each consumer's layout + its providers. If the framework is missing a feature, add it here and keep the demo + test suites green; any change must be verified against **both** consumers (typecheck + relevant suites) before reporting done.
- **Declarative panel library**: panel components are `text | input | button | buttonRow | tree | keyValueList | list | form | header | banner | table | component` (shape in `src/types/panel.ts`). One button type covers all click intents: without `items` a click emits its `action`; with `items` (inline or `bind`-supplied) it opens a menu and emits `action` with the chosen item. Every type except `component` accepts `bind` — a key registered via `registerPanelData(key, getter)` whose reactive value supplies the content (viewmodel); user gestures funnel to the app as panel actions (framework emits, app handles). `component` is the escape hatch for genuinely custom surfaces. (The vocabulary law: SFEP-0002; the faceted table filter pipeline is pinned by `check:table`.)

## Dev server & ports

- `npm run dev` binds **7493** — the shared workspace test port. If 7493 is taken, start on a private port (`npm run dev -- --port 75xx`) and run checks with `SF_TEST_PORT=75xx`.
- Check scripts target whatever serves on `SF_TEST_PORT` (default 7493). **Always run checks against a server you started yourself** — pointed at the default while something else owns 7493, the suites silently test that other server.

## Scripts

- `npm run dev` — Vite dev server
- `npm run typecheck` — `vue-tsc --noEmit` (plain `tsc` does NOT check `.vue` files)
- `npm run build` — `vue-tsc --noEmit && vite build`
- `npm run check` / `check:*` — Playwright headless suites honoring `SF_TEST_PORT`; a few are Node-only unit tests. `check:utils` includes icon geometry assertions; full list in `package.json`.

## Layout file

`src/layout/framework.layout.json` is loaded at startup (the live file in git is the single home).

Layout-authoring facts: form fields share a row via `line`/`span`; `rightPanels` are keyed by the panel's `content` (falling back to `id`); `workspace.emptyContent` names the empty-state tab; status items may carry `component`/`bind`/`props` (label optional when `component` is set); list-backed h2s take their rendered label from the panel-data `title` (the layout h2 title is the fallback).

### Section hierarchy rules (enforced by the loader, fail-quick at startup)

- Exactly three header levels: H1 groups own H2 sections; H3 sections nest **inside their owning H2's** `components` array (mixed with leaf components, rendered in array order). There is no flat H3-after-H2 form.
- `h1` groups carry `h2` sections only — a `heading: 3` entry at the h1 level is a level jump and fails the load.
- A docker array entry may be a builtin reference — exactly `{ "builtin": "<name>" }` (any other key alongside `builtin` fails the load). Builtins live in `src/layout/builtins.json`, are expanded by the loader through the same validation, and are how a downstream app enables a framework-provided docker app in one line at any position in the bar. **Builtins are enabled by default**: any builtin not explicitly placed in the docker array is appended to the bar automatically; the root key `"builtins": { "<name>": false }` opts out (values must be booleans, unknown names fail the load).
- `components: []` is illegal for H2 and H3 alike; every section carries at least one entry (leaf or nested H3).
- An H3 declares `heading: 3`, may not set `height`, and cannot contain further sections. H2 `heading` is always 2.
- Every panel has at least one H1; every H1 has at least one H2.
- Popups follow the same shape one level shallower: `PopupH2` carries `fields` (optional when a `list: { bind }` component is bound instead) plus an optional `h3: PopupH3[]` nesting list — there is no heading flag. Every `PopupAction` declares `close` explicitly: `true` has the framework dismiss the dialog after emitting the action; `false` means the consumer's action handler owns closing (form submits stay open on validation/API errors and close on success).

### Component registration guard

`type: "component"` keys resolve only against framework-registered built-ins
(`registerBuiltinPanelComponent`, called by StudioFramework itself). The public
`registerPanelComponent` throws on use, and rendering an unregistered key raises —
downstream apps cannot render their own components in JSON layouts. Enforced by
`check:registryguard`.

### Component sizing

Components in JSON-defined layouts — panel and dialog forms alike, desktop and mobile — never impose min-widths. Controls shrink into their slot (`min-width: 0` on the control chain) and grow exactly to it; dialogs hug their content (fixed-size fields like the color wheel opt out via `sf-form-field--wheel`). Mobile mode changes only the container width. Enforced by `check:formwidth` (the sizing law: SFEP-0002).

## Tab resource protocol

Tab content that holds external resources (streams, engines, caches) implements the resource protocol instead of self-watching tab state — registered via `useTabResources({ … })` from `composables/tabResources.ts` during setup (the law: SFEP-0003; pinned by `check:tabresources`; demo: `components/ResourceDemo.vue`):

- `_on_tab_open_request_resources()` — called by the engine when the tab object registers (one call per open; tile moves never re-fire it).
- `_on_tab_close_release_resources()` — called exactly once per tab-object death, also as the safety net when a mounted instance unmounts without `closeTab`; implementations must be idempotent.
- `_on_tab_states_change_reload_resources(change)` — fires pre-flush, before the component's own props update, when the tab's `props` object is replaced: decide reload-worthiness by diffing `change.prev`/`change.next`, never by reading current props.

## Tab instance rule

One open tab owns exactly one content-component instance for its whole lifetime; tile management events (move, split, merge, activate, focus, mobile/desktop flips) never create, remove, or reinitialize the instance — they only move its DOM (the law: SFEP-0003; pinned by `check:tabinstances`, `check:keepalive`, `check:table-reattach`). Consequences downstream components must respect:

- Never hold accumulating state that assumes a remount on tile moves — the instance (and its DOM, canvas contexts, scroll) persists.
- `onActivated`/`onDeactivated` do not fire (no KeepAlive). For visible/hidden behavior use `useHostedTab()` from `composables/useHostedTab.ts` — it yields `{ tabId, visible, view }` for components hosted in a tab (`view` = the reactive host `Window` whose document currently displays it), `null` otherwise.
- Window-level listeners (`keydown` capture trackers, `resize`, drag `mousemove`/`mouseup`) of hosted content must bind to the hosted tab's view — or be attached at event time via the anchor-resolved `hostViewOf` — never to the global `window`/`document` (why: board topic #75); prefer `createViewListenerBinder` (`lib/overlayHost.ts`) + `watch(() => hostedTab?.view.value ?? window, …, { flush: 'post' })`, synced again on mount.

## Auxiliary windows

Tabs tear off into real browser popup windows — full framework windows (menu bar, docker, panels, workspace; no status bar) against the same reactive store. The law: SFEP-0004 — tear-off by drag only; full framework windows on one store, desktop layout at any width, same browsing-context group; identity survives every move; refresh never loses a tab; close is final and exact. Pinned by `check:auxwindow`, `check:auxreload`, `check:clipboard`.

Coding rules for framework devs:

- Every per-window surface resolves its host document/window from its own anchor (`hostDocOf`/`hostViewOf`/`overlayRootOf` — never the global `document`/`window`); shared primitives live in `lib/overlayHost.ts` (`createViewListenerBinder`, `clampIntoView`, the `useOverlayTarget` composable).
- Clipboard writes route through the host window's navigator (`lib/clipboard.ts`): secure contexts use the async clipboard API; insecure origins (plain http over LAN) and rejected async writes fall back to a hidden-textarea `document.execCommand('copy')` in the host document. Covered by `check:clipboard`.
- App actions emitted inside a popup (menu entries, panel utilities, panel components) route to the embedder and re-emit as `FrameworkAction` with `auxWindow: <id>`; the interaction latch (every pointer/keyboard gesture in any framework window) targets tab-creating ops and overlay scoping to the latched window.
- Mobile: popups are a desktop surface — creation and cross-window moves are refused while the main window is in the mobile layout.

Limitations: popup panel/dock ui state starts at defaults per popup and is not persisted across reloads; per-tab ✕ closes that tab for real (resources released exactly once), and closing the popup window closes every tab it held the same way — dragging a tab onto the main workspace remains the only path back; overlay opens from async embedder handlers (after an `await`) resolve to the main window — only overlays opened synchronously while handling a popup action land in the popup; clipboard writes are gesture-scoped and may need the host window focused.

## Workspace management

Saved workspaces are a framework-level feature (`workspace/manager.ts`) shipped as the `workspaces` builtin (`src/layout/builtins.json`; default-enable/opt-out: the Layout file section; the law: SFEP-0005). The canonical app (icon 🗂, the 💾 Save utility, a `banner` bound to `workspace-banner`, a `list` bound to `workspace-list`) lives in the framework, so every consumer renders the identical docker app. Rows carry relative-time meta, a tabs/tiles/windows summary and row options (Load, Overwrite with current, Rename, Delete, Export to file — Overwrite and Delete confirm first, the dialog opening in the window that raised the action). The framework registers both panel-data binds and intercepts the row actions (`sf-workspace`) and the save utility (`sf-save-workspace`) internally — they never reach the embedder's `action` handler. The list is lazy: with the builtin absent from the layout, the manager never touches the storage backend.

- Saving captures `api.capture()` and loading calls `api.apply(snapshot)` — the exact code paths behind browser-refresh survival, so a saved workspace is by construction the refresh-survivable state. Accumulating in-memory data (engines, ring buffers) lives in tab content components, never in `props`, and is never captured.
- Storage is pluggable: `registerWorkspaceStorage(storage)` (async CRUD over `WorkspaceMeta`/`WorkspaceSnapshot`) replaces the built-in localStorage backend; embedders register a backend provider so saved workspaces are shared by every frontend.
- **WorkspaceProfile** (`workspace/profile.ts`) is the portable export/import envelope; apps declare their identity via `registerWorkspaceProfileIdentity()`. A profile's sections map to three semantic classes consumers build on: `ui` + `panels` = global config, `defs` + `windows` = per-tab config, the rest = location (the law: SFEP-0005).
- **Cross-backend references are handled by degradation, not resolution**: a profile's `props` may reference backend entities that don't exist on the importing machine — tabs whose content can't resolve degrade exactly as refresh handles a missing entity, and defs missing content fall back to ghost tabs. The framework never resolves or drops them silently.

## Terminology (used across both repos)

"panel" not "sidebar"; "RightPanel" not "PropertyPanel"; Workspace = central box; Tile = split-tree node; Tab = items in a tile; the whole UI shell = the **"framework"** (not "app"); each icon on the Docker bar = an **"app"** (not "tag" / "docker icon").

**SingleMenu** is a shared row component both consumers embed: right-click (contextmenu) opens the row's options menu — the app owns the row affordances; swipe gestures are removed (suite-pinned) and touch long-press is suppressed.

The workspace host-facing API: `setNewTabHandler`, `setWindowStateProvider`, `setPanelStateProvider`, `persistNow`.

## Debug mode

Opening any framework app with `?debug` in the URL enables debug mode: the framework captures every frontend log (console debug/log/info/warn/error, uncaught errors, unhandled rejections — mirrored to the real console) into a ring buffer and shows a 🐞 Debug button at the right end of the status bar; the button opens a hover window with a minimum-level filter and a Copy button. Inert without the URL param; covered by `check:debug`.

## PWA installability (opt-in)

`sfPwa()` from `src/pwa/vite.ts` is a vite plugin any consumer adds to its `vite.config.ts` — import it as `../StudioFramework/src/pwa/vite` (sibling path: the `@sf` alias does not apply inside vite config files); plugin options in that file. The shell's status bar carries a framework-owned ⬇ Install button: hidden until the browser fires `beforeinstallprompt`, click opens the native install dialog; `appinstalled` or dismissal clears it. Installing is always the end user's choice; the framework never auto-prompts. Covered by `check:pwa`.

## Icons

Icon additions go to `SvgIcon.vue` and stay generic even when motivated by a product (e.g. `sort` + `⏰` were added for scheduler UIs). Geometry conventions are enforced by suites: this repo's `check:utils` asserts a demo util icon fills the 24×24 viewBox (≥18 wide, ≥16 tall, centered); docker-icon geometry is asserted by pi-agent-studio's `check:dockericons`.

## Biome — repo-specific `.vue` overrides

`useImportType` is off for `*.vue` (the rules live in `biome.json`); the rationale: board topic #208. Shared workspace rules and their rationale: board topic #207. Never biome `--write`/`--unsafe` on `.vue` files — fix diagnostics by hand.
