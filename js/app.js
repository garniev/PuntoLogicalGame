(function (namespace) {
  "use strict";

  const view = new namespace.InterfaceView();
  try {
    const progressStore = new namespace.ProgressStore();
    const game = new namespace.Game(progressStore.load());
    const controller = new namespace.GameController({
      game,
      view,
      boardView: new namespace.BoardView(document.getElementById("stage")),
      sound: new namespace.SoundPlayer(),
      progressStore,
    });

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
