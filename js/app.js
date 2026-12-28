(function (namespace) {
  "use strict";

  const view = new namespace.InterfaceView();
  try {
    const progressStore = new namespace.ProgressStore();
    const game = new namespace.Game(progressStore.load());
    const challenge = namespace.Game.challenge(location.hash);
    const initialGame = challenge || (progressStore.hasVisited() ? game : new namespace.Game({ mode: "intro" }));
    if (initialGame.mode === "intro") progressStore.visit();
    const controller = new namespace.GameController({
      game,
      initialGame,
      view,
      boardView: new namespace.BoardView(document.getElementById("stage")),
      sound: new namespace.SoundPlayer(),
      progressStore,
    });
    window.addEventListener("hashchange", () => controller.openChallenge(location.hash));

    window.GameLogic = namespace.GameLogic;
    window.punto = {
      get state() {
        return controller.state;
      },
      move: (direction) => controller.move(direction),
      select: (index) => controller.select(index),
      undo: () => controller.undo(),
      restart: () => controller.restart(),
      hint: () => controller.hint(),
      loadLevel: () => controller.loadLevel(),
    };
  } catch (error) {
    view.showError(error);
    console.error(error);
  }
})(globalThis.Punto);
