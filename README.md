# fidgets

Tiny desktop toys that float over whatever you're doing (DnD session, a call, a long read). Low focus, nothing to win.

Windows desktop app built with Electron. Needs [Node.js](https://nodejs.org) 18+.

```
npm install
npm start
```

A fidget opens on launch. Click anywhere (or press Esc) and it closes to the tray; the app keeps running.

## Controls

| Action | How |
|---|---|
| Show / hide | Tray icon click, or `Ctrl+Alt+F` |
| Next / previous fidget | `Tab` / `Shift+Tab` while open, or `Ctrl+Alt+→` / `Ctrl+Alt+←` anywhere |
| Pick from a list | Right-click the tray icon |
| Reset the current fidget | `R` |
| Close | Click anywhere, or `Esc` |
| Start with Windows | Tray menu checkbox |

Alt+Tab is reserved by Windows and can't be intercepted by an app, hence Tab and the global shortcuts above (edit `KEY_*` in `src/main.js`).

## Fidgets

- **Bouncing ball** — bounces off the screen edges and changes colour each hit. WASD / arrows nudge it, `G` toggles gravity.
- **Ship** — A/D turn, W thrust, S brake. Just drifts around, wrapping at the edges.
- **3D pendulum** — one ball on a rope that can swing anywhere on a sphere, so it traces ellipses and orbits rather than one arc. A/D push sideways, W/S push away from / toward you, hold Space to reel the rope in (it speeds up as it shortens). The rope goes slack if you fling it.
- **Glass bubble** — a liquid glass lens you push around with the arrows; Space inflates it. It live-refracts whatever is under it, with a slightly magnified middle and heavy warping and colour fringing at the rim.

## Adding one

1. Create `src/fidgets/foo.js` exporting a class with `constructor(w, h)`, `resize(w, h)`, `update(dt, keys)` (`keys` is a `Set` of `KeyboardEvent.code`), `draw(ctx)` and a `hint` string.
2. Register it in `REGISTRY` in `src/renderer.js` and in `FIDGETS` in `src/main.js`.
3. Optional hooks: `pause()` / `resume()` (overlay hidden / shown) and `destroy()` (switched away or reset), useful if you hold resources like a screen capture.

## Notes

- Windows only so far. The glass bubble's capture exclusion needs Windows 10 version 2004 or later; on older versions the overlay can't hide itself from the capture and the bubble will show a feedback loop.
- "Start with Windows" registers the app you launched: when run from source it records this folder, so keep the repo where it is (or move it and re-tick the box).
- The overlay covers the display the mouse is on. It needs keyboard focus for WASD, and a game in true exclusive fullscreen may refuse to yield it; borderless windowed works.
- The overlay is excluded from screen capture (needed for the glass bubble), so screenshots and screen shares won't show the fidgets.
- Your click is consumed by the overlay, it does not pass through to the app underneath.

## Debugging

Two environment variables, both optional:

- `FIDGET_START=<id>` opens on a given fidget (`ball`, `ship`, `pendulum`, `lens`).
- `FIDGET_DEBUG=<file>` appends the renderer's console output to a file, handy since the overlay has no devtools.

## License

[MIT](LICENSE)
