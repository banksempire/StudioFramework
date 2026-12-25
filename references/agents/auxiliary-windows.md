# Auxiliary windows

Tabs tear off into real browser popup windows — full framework windows (menu bar, docker, panels, workspace; no status bar) against the same reactive store. The law: SFEP-0004 — tear-off by drag only; full framework windows on one store, desktop layout at any width, same browsing-context group; identity survives every move; refresh never loses a tab; close is final and exact. Pinned by `check:auxwindow`, `check:auxreload`, `check:clipboard`.

Coding rules for framework devs:

- Every per-window surface resolves its host document/window from its own anchor (`hostDocOf`/`hostViewOf`/`overlayRootOf` — never the global `document`/`window`); shared primitives live in `lib/overlayHost.ts` (`createViewListenerBinder`, `clampIntoView`, the `useOverlayTarget` composable).
- Clipboard writes route through the host window's navigator (`lib/clipboard.ts`): secure contexts use the async clipboard API; insecure origins (plain http over LAN) and rejected async writes fall back to a hidden-textarea `document.execCommand('copy')` in the host document. Covered by `check:clipboard`.
- App actions emitted inside a popup (menu entries, panel utilities, panel components) route to the embedder and re-emit as `FrameworkAction` with `auxWindow: <id>`; the interaction latch (every pointer/keyboard gesture in any framework window) targets tab-creating ops and overlay scoping to the latched window.
- Mobile: popups are a desktop surface — creation and cross-window moves are refused while the main window is in the mobile layout.

Limitations: popup panel/dock ui state starts at defaults per popup and is not persisted across reloads; per-tab ✕ closes that tab for real (resources released exactly once), and closing the popup window closes every tab it held the same way — dragging a tab onto the main workspace remains the only path back; overlay opens from async embedder handlers (after an `await`) resolve to the main window — only overlays opened synchronously while handling a popup action land in the popup; clipboard writes are gesture-scoped and may need the host window focused.
