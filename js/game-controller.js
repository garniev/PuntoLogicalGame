(function (namespace) {
  "use strict";

  class GameController {
    constructor({ game, initialGame = game, view, boardView, sound, progressStore }) {
      this.game = initialGame;
      this.games = { campaign: game };
      this.practices = new Map();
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
        mode: (mode) => this.changeMode(mode),
        date: (day) => this.openDay(day),
        challenge: (code) => this.openChallenge(code),
        share: () => {
          if (this.game.mode === "campaign" && this.game.solved) this.view.shareChallenge(this.game.challengeCode);
        },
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
      if (this.game.mode === "campaign") this.progressStore.save(this.game.progress);
      if (this.game.solved || this.game.state.moves === this.game.board.budget)
        this.view.showResult(this.game.state);
      if (this.game.mode === "daily") this.view.dailyResult(this.dailyRecord.result);
      if (this.game.day) this.refreshWeek();
    }

    refreshWeek() {
      const week = namespace.ProgressStore.week();
      const history = this.progressStore.dailyHistory();
      this.view.showWeek(week, history, this.game.day);
    }

    openDay(day) {
      const week = namespace.ProgressStore.week();
      if (!week.includes(day)) return;
      if (day === week[6]) return this.changeMode("daily");
      if (!this.practices.has(day)) {
        const practice = namespace.Game.daily(new Date(day));
        practice.mode = "practice";
        this.practices.set(day, practice);
      }
      this.game = this.practices.get(day);
      this.presentLevel();
    }

    openChallenge(code) {
      const challenge = namespace.Game.challenge(code);
      if (!challenge) return false;
      this.game = challenge;
      this.presentLevel();
      return true;
    }

    checkDate() {
      if (this.game.mode !== "daily" || this.game.day === new Date().toISOString().slice(0, 10)) return;
      this.game.mode = "practice";
      this.practices.set(this.game.day, this.game);
      this.presentLevel();
    }

    changeMode(mode) {
      if (mode === "daily") {
        const today = new Date();
        if (this.games.daily?.day !== today.toISOString().slice(0, 10)) {
          this.games.daily = namespace.Game.daily(today);
          this.dailyRecord = this.progressStore.loadDaily(this.games.daily.day);
          this.dailyStarted = false;
        }
      } else if (mode === "cooperation" && !this.games.cooperation) {
        this.games.cooperation = new namespace.Game({ mode });
      }
      if (!this.games[mode]) return;
      this.game = this.games[mode];
      this.presentLevel();
    }

    recordDaily(assisted = false) {
      if (this.game.mode === "practice" && this.game.solved) {
        const record = this.progressStore.loadDaily(this.game.day);
        record.practiced = true;
        this.progressStore.saveDaily(record);
        this.refreshWeek();
      }
      if (this.game.mode !== "daily" || this.dailyRecord.result) return;
      const record = this.dailyRecord;
      if (!this.dailyStarted) record.attempts++;
      this.dailyStarted = true;
      record.assisted ||= assisted;
      if (this.game.solved) {
        const attempts = `${record.attempts} attempt${record.attempts === 1 ? "" : "s"}`;
        record.result = `Punto Daily ${record.day} · ${this.game.state.moves} moves · ${attempts} · ${record.assisted ? "with hints" : "no hints"}`;
        this.view.dailyResult(record.result);
      }
      this.progressStore.saveDaily(record);
      if (this.game.solved) this.refreshWeek();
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
      this.checkDate();
      const result = this.game.move(direction);
      if (result.status === "blocked")
        this.view.toast("That path is blocked.");
      if (result.status !== "moved") return false;
      this.recordDaily();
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
      if (this.game.mode === "daily") this.dailyStarted = false;
      this.restore();
    }

    hint() {
      if (this.boardView.animating) return;
      this.checkDate();
      const hint = this.game.hint();
      if (this.game.mode === "challenge" && ["clue", "available"].includes(hint.status)) this.game.challengeAssisted = true;
      if (hint.status === "used") {
        this.view.toast("Hint already used. Restart the level for another.");
        return;
      }
      if (hint.status === "unreachable")
        this.view.toast("Not enough moves left. Undo a move.", 0);
      if (hint.status === "clue") {
        this.recordDaily(true);
        this.render();
        this.view.showHint(hint);
        return;
      }
      if (hint.status !== "available") return;
      this.recordDaily(true);
      this.select(hint.cube);
      this.view.showHint(hint);
    }

    continue() {
      if (this.game.solved && (["daily", "practice", "intro", "challenge"].includes(this.game.mode) || this.game.state.finalLesson)) {
        if (this.game.state.finalLesson) delete this.games.cooperation;
        this.changeMode("campaign");
        return;
      }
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
