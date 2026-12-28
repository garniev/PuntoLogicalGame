# Punto

A 3D puzzle game with procedurally generated levels. Open `index.html` directly
in your browser. No build step or server is required; an internet connection is
needed to load Three.js, Lucide and fonts from their CDNs.

**Game modes:** Campaign generates progressively harder boards. Daily gives
everyone the same puzzle for a UTC date and saves the first winning summary
locally for sharing. Attempts count once a move or hint is used; restarting
does not erase earlier hint use from the daily result. Cooperation is a set of
three short puzzles about using the other cube as a brake. Switching modes
preserves each board for the current session. In all modes, the first hint
offers a clue; the second reveals a move from the current position.

New players start with a two-move puzzle before the campaign. Returning
players skip it. The Daily calendar covers today and the previous six UTC
dates. Earlier puzzles can be played as practice without changing an official
result. The calendar distinguishes official wins with and without hints.

After a campaign win, **Challenge a friend** shares the level and seed, never
the solution. On a hosted copy this produces a direct link. When opened as a
local file it produces a portable code instead of sharing a private file path.
Use the link icon in the header to enter a code or link. Friend challenges do
not replace campaign progress.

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