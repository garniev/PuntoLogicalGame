const assert = require("node:assert/strict");
const test = require("node:test");
require("../js/model.js");
require("../js/game-controller.js");
require("../js/progress-store.js");

const { Game, GameLogic } = globalThis.Punto;

test("weekly history crosses UTC year boundaries and preserves the previous daily result", (context) => {
  const { ProgressStore } = globalThis.Punto;
  const dates = ProgressStore.week(new Date("2027-01-02T23:59:59Z"));
  assert.equal(dates.length, 7);
  assert.equal(dates[0], "2026-12-27");
  assert.equal(dates[6], "2027-01-02");
  const old = { day: dates[0], attempts: 1, assisted: false, result: "Won" };
  const storage = new Map([["punto-daily", JSON.stringify(old)]]);
  globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
  context.after(() => delete globalThis.localStorage);
  const store = new ProgressStore();
  assert.equal(store.hasVisited(), false);
  store.visit();
  assert.equal(store.hasVisited(), true);
  store.saveDaily({ ...store.loadDaily(dates[1]), practiced: true });
  assert.deepEqual(store.loadDaily(dates[0]), old);
  assert.equal(store.loadDaily(dates[1]).result, "");
  assert.equal(store.loadDaily(dates[1]).practiced, true);
});

test("first slide crosses a goal, then lands against a wall in two moves", () => {
  const game = new Game({ mode: "intro" });
  const { start, size, walls, goals } = game.board;
  assert.deepEqual(GameLogic.search(start, size, walls, goals), [{ cube: 0, direction: 3 }, { cube: 1, direction: 2 }]);
  assert.equal(game.move(3).destination, 14);
  game.select(1);
  assert.equal(game.move(2).destination, 12);
  assert.ok(game.solved);
  game.restart();
  game.select(1);
  game.move(2);
  game.select(0);
  assert.equal(game.move(3).destination, 11);
});

test("a challenge code reconstructs only the level and seed", () => {
  const game = new Game({ level: 8, baseSeed: 4294967295 });
  assert.deepEqual(Game.challenge(game.challengeCode).board, game.board);
  for (const fragment of ["", "#challenge=0:1", "#challenge=1:-1", "#challenge=1:4294967296", "#challenge=1:12abc"])
    assert.equal(Game.challenge(fragment), null);
});

test("daily boards follow the UTC date independently of campaign progress", () => {
  const game = Game.daily(new Date("2026-12-27T23:30:00-02:00"));
  assert.equal(game.state.day, "2026-12-28");
  assert.deepEqual(game.board, Game.daily(new Date("2026-12-28")).board);
  assert.notDeepEqual(game.board, Game.daily(new Date("2026-12-29")).board);
});

test("procedural levels have reproducible, collision-free shortest solutions", () => {
  for (const level of [1, 2, 3, 6, 7, 12, 24, 80]) {
    for (let seed = 1; seed <= 8; seed++) {
      const board = GameLogic.generateLevel(level, seed * 91337);
      const solution = GameLogic.search(
        board.start,
        board.size,
        board.walls,
        board.goals,
      );
      assert.equal(solution.length, board.budget);
      const positions = board.start.slice();
      for (const { cube, direction } of solution) {
        const destination = GameLogic.slide(
          positions,
          cube,
          direction,
          board.size,
          board.walls,
        );
        assert.notEqual(destination, positions[cube]);
        assert.equal(board.walls.has(destination), false);
        positions[cube] = destination;
        assert.equal(new Set(positions).size, positions.length);
      }
      assert.deepEqual(positions, board.goals);
      assert.deepEqual(GameLogic.generateLevel(level, seed * 91337), board);
    }
  }
});

test("game manages hints, moves, undo, restart, completion and progression without a browser", () => {
  const game = new Game({ level: 3, baseSeed: 4321 });
  const original = game.state;
  assert.equal(game.hint().status, "clue");
  const hint = game.hint();
  assert.equal(hint.status, "available");
  assert.equal(game.state.moves, original.moves);
  assert.deepEqual(game.state.positions, original.positions);
  assert.equal(game.state.hintUsed, true);
  assert.equal(game.hint().status, "used");
  game.select(hint.cube);
  assert.equal(game.move(hint.direction).status, "moved");
  assert.equal(game.state.moves, 1);
  assert.equal(game.undo(), true);
  assert.deepEqual(game.state.positions, original.positions);
  assert.equal(game.state.moves, 0);
  assert.equal(game.state.hintUsed, true);
  assert.equal(game.hint().status, "used");
  assert.equal(game.undo(), false);
  assert.equal(game.select(99), false);
  assert.equal(game.move(99).status, "unavailable");
  assert.equal(game.nextLevel(), false);
  const solution = GameLogic.search(
    game.positions,
    game.board.size,
    game.board.walls,
    game.board.goals,
  );
  for (const step of solution) {
    game.select(step.cube);
    assert.equal(game.move(step.direction).status, "moved");
  }
  assert.equal(game.state.solved, true);
  assert.equal(game.move(0).status, "unavailable");
  assert.equal(game.nextLevel(), true);
  assert.equal(game.state.level, 4);
  assert.equal(game.state.moves, 0);
  assert.equal(game.state.solved, false);
  assert.equal(game.state.hintUsed, false);
  assert.equal(game.hint().status, "clue");
  assert.equal(game.hint().status, "available");
  assert.equal(game.hint().status, "used");
  assert.deepEqual(game.progress, { level: 4, baseSeed: 4321 });
  game.restart();
  assert.equal(game.state.hintUsed, false);
  assert.equal(game.hint().status, "clue");
  assert.equal(game.hint().status, "available");
  assert.equal(game.state.hintUsed, true);
  game.newBoard();
  assert.equal(game.state.level, 4);
  assert.equal(game.state.hintUsed, false);
  assert.equal(game.hint().status, "clue");
  const newBoardHint = game.hint();
  assert.equal(newBoardHint.status, "available");
  assert.equal(game.hint().status, "used");
  game.restart();
  assert.equal(game.hint().status, "clue");
  const moveAfterRestart = game.hint();
  game.select(moveAfterRestart.cube);
  game.move(moveAfterRestart.direction);
  game.restart();
  assert.deepEqual(game.positions, game.board.start);
  assert.equal(game.state.moves, 0);
  assert.equal(game.state.hintUsed, false);
  assert.equal(game.progress.level, 4);
});

test("cooperation lessons progress through three solvable boards", () => {
  const game = new Game({ mode: "cooperation" });
  assert.deepEqual(game.hint(), { status: "clue", concept: "prepare-brake", line: 1 });
  for (const budget of [2, 5, 5]) {
    const { board } = game;
    const path = GameLogic.search(board.start, board.size, board.walls, board.goals);
    assert.equal(path.length, budget);
    assert.equal(board.budget, budget);
    for (const { cube, direction } of path) {
      game.select(cube);
      game.move(direction);
    }
    assert.equal(game.solved, true);
    const shouldAdvance = game.level < 3;
    assert.equal(game.nextLevel(), shouldAdvance);
  }
});

test("controller coordinates views and model through injected dependencies", () => {
  const game = new Game({ level: 3, baseSeed: 4321 });
  const calls = [];
  let actions;
  const view = {
    bind: (callbacks) => (actions = callbacks),
    ready: () => calls.push("ready"),
    showLevel: () => calls.push("level"),
    render: (state) => calls.push(["render", state.moves]),
    reset: () => calls.push("reset"),
    clearHint: () => calls.push("clearHint"),
    showHint: (hint) => calls.push(["hint", hint.direction]),
    showResult: (state) => calls.push(["result", state.solved]),
    toast: (message) => calls.push(["toast", message]),
    setSound: (enabled) => calls.push(["sound", enabled]),
  };
  const boardView = {
    animating: false,
    bind: (callbacks) => assert.equal(callbacks, actions),
    build: () => calls.push("build"),
    select: () => calls.push("select"),
    restore: () => calls.push("restore"),
    animateMove: () => calls.push("animate"),
  };
  const sound = { toggle: () => true, play: () => calls.push("play") };
  const progressStore = {
    save: (progress) => calls.push(["save", progress.level]),
  };
  const controller = new globalThis.Punto.GameController({
    game,
    view,
    boardView,
    sound,
    progressStore,
  });
  assert(calls.includes("ready"));
  const firstMove = GameLogic.search(
    game.positions,
    game.board.size,
    game.board.walls,
    game.board.goals,
  )[0];
  actions.hint();
  assert(calls.some((call) => call[0] === "hint"));
  assert.equal(controller.state.moves, 0);
  assert.equal(controller.state.hintUsed, true);
  actions.hint();
  assert.equal(controller.state.hintStage, 2);
  actions.hint();
  assert(calls.some((call) => call[0] === "toast" && call[1].includes("already used")));
  actions.move(firstMove.direction);
  assert.equal(controller.state.moves, 1);
  assert.equal(controller.state.hintUsed, true);
  boardView.animating = true;
  assert.equal(actions.move(firstMove.direction), false);
  actions.undo();
  assert.equal(controller.state.moves, 0);
  boardView.animating = false;
  actions.toggleSound();
  assert(calls.some((call) => call[0] === "sound" && call[1] === true));
  for (const step of GameLogic.search(
    game.positions,
    game.board.size,
    game.board.walls,
    game.board.goals,
  )) {
    actions.select(step.cube);
    actions.move(step.direction);
  }
  assert(calls.some((call) => call[0] === "result" && call[1] === true));
  actions.continue();
  assert.equal(controller.state.level, 4);
  assert.equal(controller.state.hintUsed, false);
  assert(calls.some((call) => call[0] === "save" && call[1] === 4));
  actions.restart();
  assert.equal(controller.state.moves, 0);
});
