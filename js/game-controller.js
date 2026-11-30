(function (namespace) {
  "use strict";

  class GameController {
    constructor({ game, view, boardView, sound, progressStore }) {
      this.game = game;
      this.view = view;
      this.boardView = boardView;
      this.sound = sound;
      this.progressStore = progressStore;
      const actions = {
        move: (direction) => this.move(direction),
        select: (index) => this.select(index),
        undo: () => this.undo(),
        restart: () => this.restart(),
        hint: () => this.hint(),
        newBoard: () => this.newBoard(),
        continue: () => this.continue(),
        toggleSound: () => this.toggleSound(),
      };
      view.bind(actions);
      boardView.bind(actions);
      this.presentLevel();
      view.ready();
    }

    get state() {
      return { ...this.game.state, animating: this.boardView.animating };
    }

    render() {
      this.view.render(this.game.state);
      this.boardView.select(this.game.state);
    }

    presentLevel() {
      this.view.showLevel(this.game.state);
      this.boardView.build(this.game.state);
      this.render();
      this.progressStore.save(this.game.progress);
    }

    loadLevel() {
      this.game.loadLevel();
      this.presentLevel();
    }

    select(index) {
      if (!this.game.select(index)) return;
      this.view.clearHint();
      this.render();
    }

    move(direction) {
      if (this.boardView.animating) return false;
      const result = this.game.move(direction);
      if (result.status === "blocked")
        this.view.toast("That path is blocked.");
      if (result.status !== "moved") return false;
      this.boardView.animateMove(result.cube, result.destination);
      this.view.clearHint();
      this.sound.play(this.game.state.solved);
      this.render();
      const state = this.game.state;
      if (state.solved || state.moves === state.board.budget)
        this.view.showResult(state);
      return true;
    }

    restore() {
      this.view.reset();
      this.boardView.restore(this.game.state);
      this.render();
    }

    undo() {
      if (this.game.undo()) this.restore();
    }

    restart() {
      this.game.restart();
      this.restore();
    }

    hint() {
      if (this.boardView.animating) return;
      const hint = this.game.hint();
      if (hint.status === "used") {
        this.view.toast("Hint already used. Restart the level for another.");
        return;
      }
      if (hint.status === "unreachable")
        this.view.toast("Not enough moves left. Undo a move.", 0);
      if (hint.status !== "available") return;
      this.select(hint.cube);
      this.view.showHint(hint);
    }

    continue() {
      if (this.game.nextLevel()) this.presentLevel();
      else this.restart();
    }

    newBoard() {
      this.game.newBoard();
      this.presentLevel();
    }

    toggleSound() {
      this.view.setSound(this.sound.toggle());
      this.sound.play();
    }
  }

  namespace.GameController = GameController;
})((globalThis.Punto ||= {}));
