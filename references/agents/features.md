# Features

## Debug mode

Opening any framework app with `?debug` in the URL enables debug mode: the framework captures every frontend log (console debug/log/info/warn/error, uncaught errors, unhandled rejections — mirrored to the real console) into a ring buffer and shows a 🐞 Debug button at the right end of the status bar; the button opens a hover window with a minimum-level filter and a Copy button. Inert without the URL param; covered by `check:debug`.

## PWA installability (opt-in)

`sfPwa()` from `src/pwa/vite.ts` is a vite plugin any consumer adds to its `vite.config.ts` — import it as `../StudioFramework/src/pwa/vite` (sibling path: the `@sf` alias does not apply inside vite config files); plugin options in that file. The shell's status bar carries a framework-owned ⬇ Install button: hidden until the browser fires `beforeinstallprompt`, click opens the native install dialog; `appinstalled` or dismissal clears it. Installing is always the end user's choice; the framework never auto-prompts. Covered by `check:pwa`.

## Icons

Icon additions go to `SvgIcon.vue` and stay generic even when motivated by a product (e.g. `sort` + `⏰` were added for scheduler UIs). Geometry conventions are enforced by suites: this repo's `check:utils` asserts a demo util icon fills the 24×24 viewBox (≥18 wide, ≥16 tall, centered); docker-icon geometry is asserted by pi-agent-studio's `check:dockericons`.
