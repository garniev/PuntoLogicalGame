const assert = require("node:assert/strict");
const test = require("node:test");
require("../js/presentation/interface-view.js");
require("../js/presentation/board-view.js");

test("hints name each cube and direction without requiring on-screen controls", () => {
  const view = Object.create(globalThis.Punto.InterfaceView.prototype);
  const messages = [];
  view.toast = (message) => messages.push(message);
  view.showHint({ cube: 0, direction: 0 });
  view.showHint({ cube: 1, direction: 3 });
  assert.deepEqual(messages, ["Orange Cube · Up", "Blue Cube · Right"]);
});

function gestureHarness(cube = 1) {
  const handlers = {};
  const calls = [];
  const view = Object.create(globalThis.Punto.BoardView.prototype);
  view.animations = [];
  view.pointerStart = null;
  view.cubeAt = () => cube;
  view.renderer = {
    domElement: {
      addEventListener: (name, handler) => (handlers[name] = handler),
      setPointerCapture: () => {},
    },
  };
  view.bind({
    select: (index) => calls.push(["select", index]),
    move: (direction) => calls.push(["move", direction]),
  });
  const dispatch = (name, overrides = {}) =>
    handlers[name]({
      clientX: 100,
      clientY: 100,
      pointerId: 1,
      button: 0,
      isPrimary: true,
      ...overrides,
    });
  return { view, calls, dispatch };
}

test("swiping from a cube selects it before moving in each board direction", () => {
  const gestures = [
    { clientX: 130, clientY: 60 },
    { clientX: 40, clientY: 70 },
    { clientX: 70, clientY: 140 },
    { clientX: 160, clientY: 130 },
  ];
  gestures.forEach((end, direction) => {
    const { calls, dispatch } = gestureHarness();
    dispatch("pointerdown");
    assert.deepEqual(calls, [["select", 1]]);
    dispatch("pointerup", end);
    assert.deepEqual(calls, [
      ["select", 1],
      ["select", 1],
      ["move", direction],
    ]);
  });
});

test("a short tap selects a cube without spending a move", () => {
  const { calls, dispatch } = gestureHarness();
  dispatch("pointerdown");
  dispatch("pointerup", { clientX: 105 });
  assert.deepEqual(calls, [["select", 1]]);
});

test("swiping empty board space preserves movement of the selected cube", () => {
  const { calls, dispatch } = gestureHarness(null);
  dispatch("pointerdown");
  dispatch("pointerup", { clientX: 160, clientY: 130 });
  assert.deepEqual(calls, [["move", 3]]);
});

test("secondary fingers cannot replace or finish the active gesture", () => {
  const { view, calls, dispatch } = gestureHarness();
  dispatch("pointerdown");
  dispatch("pointerdown", { pointerId: 2, isPrimary: false });
  dispatch("pointerup", { pointerId: 2, clientX: 160 });
  assert.equal(view.pointerStart.pointerId, 1);
  assert.deepEqual(calls, [["select", 1]]);
  dispatch("pointerup", { clientX: 160, clientY: 130 });
  assert.deepEqual(calls.at(-1), ["move", 3]);
});

test("canceled gestures, lost capture and gestures during animation do not move cubes", () => {
  for (const cancellation of ["pointercancel", "lostpointercapture"]) {
    const { view, calls, dispatch } = gestureHarness();
    dispatch("pointerdown");
    dispatch(cancellation);
    dispatch("pointerup", { clientX: 160 });
    assert.equal(view.pointerStart, null);
    assert.deepEqual(calls, [["select", 1]]);
    view.animations.push({});
    calls.length = 0;
    dispatch("pointerdown");
    assert.deepEqual(calls, []);
  }
});