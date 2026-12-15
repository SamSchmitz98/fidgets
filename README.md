# fidgets

Tiny desktop toys that float over whatever you're doing (DnD session, a call, a long read). Low focus, nothing to win.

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
| Close | Click anywhere, or `Esc` |
| Start with Windows | Tray menu checkbox |

Alt+Tab is reserved by Windows and can't be intercepted by an app, hence Tab and the global shortcuts above (edit `KEY_*` in `src/main.js`).

## Fidgets

- **Bouncing ball** — bounces off the screen edges and changes colour each hit. WASD / arrows nudge it.
- **Asteroids ship** — A/D turn, W thrust, Space fires. Rocks split when shot, the ship passes through them.

## Adding one

1. Create `src/fidgets/foo.js` exporting a class with `constructor(w, h)`, `resize(w, h)`, `update(dt, keys)` (`keys` is a `Set` of `KeyboardEvent.code`), `draw(ctx)` and a `hint` string.
2. Register it in `REGISTRY` in `src/renderer.js` and in `FIDGETS` in `src/main.js`.

## Notes

- The overlay covers the display the mouse is on. It needs keyboard focus for WASD, and a game in true exclusive fullscreen may refuse to yield it; borderless windowed works.
- Your click is consumed by the overlay, it does not pass through to the app underneath.
