# StudioFramework — framework manual

The workspace contract (ground rules, workflow) in [`../AGENTS.md`](../AGENTS.md) always applies. Direction changes for this repo go through SFEPs — `references/enhancement-proposals/` proposal files, convention: [`references/enhancement-proposals/sfep-0000.md`](references/enhancement-proposals/sfep-0000.md); procedure: the repo's `doc-management` skill (`.agents/skills/doc-management/`); debate on the forum.

## Theme references

Read on demand; a line's keywords name when.

- [`references/agents/layout-rules.md`](references/agents/layout-rules.md) — layout authoring: the panel vocabulary and `bind`, `line`/`span`, `rightPanels`, `workspace.emptyContent`, the three-level hierarchy, builtins, `PopupH2`, the registration guard, `component` sizing
- [`references/agents/tabs.md`](references/agents/tabs.md) — `useTabResources`, the resource-protocol hooks, the one-instance rule, `useHostedTab`, `hostViewOf`
- [`references/agents/auxiliary-windows.md`](references/agents/auxiliary-windows.md) — tear-off popups, `hostDocOf`/`overlayRootOf`, clipboard, `auxWindow` actions, mobile refusal
- [`references/agents/workspace-management.md`](references/agents/workspace-management.md) — saved workspaces, `registerWorkspaceStorage`, `WorkspaceProfile`, `registerWorkspaceProfileIdentity`
- [`references/agents/features.md`](references/agents/features.md) — `?debug` ring buffer, the ⬇ Install button / `sfPwa()`, icon additions (`SvgIcon.vue`)

## Role and constraints

- VSCode-like IDE shell for Vue 3 + TypeScript, fully data-driven: the entire UI (menu bar, docker, panels, workspace, status bar) is one JSON layout loaded at startup.
- **Must remain framework-generic** — no consumer-specific code; product content lives in each consumer's layout + its providers. Missing features are added here, the demo + suites kept green; any change is verified against **both** consumers before reporting done.
- **Declarative panel library**: every panel type except `component` takes `bind` (a `registerPanelData` key supplies the content); gestures funnel to the app as panel actions; `component` is the escape hatch for genuinely custom surfaces — the type vocabulary, the button mechanics and the faceted table filter pipeline (`check:table`) live in [`references/agents/layout-rules.md`](references/agents/layout-rules.md) (the law: SFEP-0002).

## Dev server & ports

- `npm run dev` binds **7493**, the shared workspace test port; if taken, start a private port (`npm run dev -- --port 75xx`) and run checks with `SF_TEST_PORT=75xx`.
- Check scripts target whatever serves on `SF_TEST_PORT` (default 7493) — **always run them against a server you started**; while something else owns 7493, the suites silently test that server.

## Scripts

- `npm run dev` — Vite dev server
- `npm run typecheck` — `vue-tsc --noEmit` (plain `tsc` does NOT check `.vue` files)
- `npm run build` — `vue-tsc --noEmit && vite build`
- `npm run check` / `check:*` — Playwright headless suites honoring `SF_TEST_PORT` (a few Node-only); `check:utils` includes icon geometry assertions; full list in `package.json`.

## Terminology

"panel" not "sidebar"; "RightPanel" not "PropertyPanel"; Workspace = central box; Tile = split-tree node; Tab = items in a tile; the whole UI shell = the **"framework"** (not "app"); each icon on the Docker bar = an **"app"** (not "tag" / "docker icon").

**SingleMenu** is a shared row component both consumers embed: right-click (contextmenu) opens the row's options menu — the app owns the row affordances; swipe gestures are removed (suite-pinned), touch long-press suppressed.

The workspace host-facing API: `setNewTabHandler`, `setWindowStateProvider`, `setPanelStateProvider`, `persistNow`.

## Biome — repo-specific `.vue` overrides

- Never biome `--write`/`--unsafe` on `.vue` files — fix by hand; `useImportType` is off for `*.vue` (the rules live in `biome.json`); the rationale: board topic #208.
