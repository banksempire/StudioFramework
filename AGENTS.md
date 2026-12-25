# StudioFramework — framework manual

Task-specific manual. The workspace contract (ground rules, workflow) lives in [`../AGENTS.md`](../AGENTS.md) and always applies. When this manual disagrees with the code, the code wins. Direction changes for this repo go through SFEPs — `references/enhancement-proposals/` proposal files, convention in [`references/enhancement-proposals/sfep-0000.md`](references/enhancement-proposals/sfep-0000.md), procedure in the repo's `doc-management` skill (`.agents/skills/doc-management/`); debate on the forum (Scope and Backwards Compatibility name both consumers). Theme references are read on demand; a line's keywords name when.

## Theme references

Read on demand; a line's keywords name when.

- [`references/agents/layout-rules.md`](references/agents/layout-rules.md) — layout authoring: `line`/`span`, `rightPanels`, `workspace.emptyContent`, the three-level hierarchy, builtins, `PopupH2`, the registration guard, `component` sizing
- [`references/agents/tabs.md`](references/agents/tabs.md) — `useTabResources`, the resource-protocol hooks, the one-instance rule, `useHostedTab`, `hostViewOf`
- [`references/agents/auxiliary-windows.md`](references/agents/auxiliary-windows.md) — tear-off popups, `hostDocOf`/`overlayRootOf`, clipboard, `auxWindow` actions, mobile refusal
- [`references/agents/workspace-management.md`](references/agents/workspace-management.md) — saved workspaces, `registerWorkspaceStorage`, `WorkspaceProfile`, `registerWorkspaceProfileIdentity`
- [`references/agents/features.md`](references/agents/features.md) — `?debug` ring buffer, the ⬇ Install button / `sfPwa()`, icon additions (`SvgIcon.vue`)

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

## Terminology (used across both repos)

"panel" not "sidebar"; "RightPanel" not "PropertyPanel"; Workspace = central box; Tile = split-tree node; Tab = items in a tile; the whole UI shell = the **"framework"** (not "app"); each icon on the Docker bar = an **"app"** (not "tag" / "docker icon").

**SingleMenu** is a shared row component both consumers embed: right-click (contextmenu) opens the row's options menu — the app owns the row affordances; swipe gestures are removed (suite-pinned) and touch long-press is suppressed.

The workspace host-facing API: `setNewTabHandler`, `setWindowStateProvider`, `setPanelStateProvider`, `persistNow`.

## Biome — repo-specific `.vue` overrides

- Never biome `--write`/`--unsafe` on `.vue` files — fix diagnostics by hand; `useImportType` is off for `*.vue` (the rules live in `biome.json`); the rationale: board topic #208.
