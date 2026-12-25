# Tabs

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
