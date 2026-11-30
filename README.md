# Punto

A 3D puzzle game with procedurally generated levels. Open `index.html` directly
in your browser. No build step or server is required; an internet connection is
needed to load Three.js, Lucide and fonts from their CDNs.

## Structure

- `index.html`: interface structure and content, without inline styles or logic.
- `css/styles.css`: styles and responsive layouts for desktop and mobile.
- `js/model.js`: sliding rules, solver, procedural generation and the `Game`
  class, which manages selection, moves, history and levels. It does not depend
  on the browser, Three.js or storage.
- `js/game-controller.js`: coordinates user actions, model, views, sound and
  persistence. It does not create DOM elements or Three.js objects.
- `js/presentation/interface-view.js`: HTML interface rendering, controls,
  messages and hints.
- `js/presentation/board-view.js`: Three.js scene, animations, raycasting-based
  selection and board gestures. It does not implement puzzle rules.
- `js/presentation/sound-player.js`: sound effects using Web Audio.
- `js/progress-store.js`: reads and writes progress in localStorage.
- `js/app.js`: entry point that creates and connects dependencies.
- `tests/model.test.cjs`: model tests using the built-in Node.js test runner.
- `tests/board-view.test.cjs`: direct cube swipe, tap and pointer cancellation tests.

## Layer Dependencies

The controller receives its dependencies through its constructor. Views report
actions through callbacks and receive state to render; they do not modify the
model. The model has no knowledge of the other layers.

Scripts share a single namespace, `globalThis.Punto`, with private scopes for
each file. The loading order is declared in `index.html`. Classic scripts allow
the game to open over `file://`, avoiding the CORS restrictions of ES modules
for local files. `window.punto` and `window.GameLogic` preserve the existing
diagnostic interface.

## Tests

With Node.js installed, run this command from the project directory:

```sh
node --test tests/*.test.cjs
```

The tests cover 64 reproducible levels and their shortest solutions, collisions,
hints, moves, undo, restart, level progression and direct cube gestures,
including secondary pointers and canceled swipes, without launching a browser
or installing packages.