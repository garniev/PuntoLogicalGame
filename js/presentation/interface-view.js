(function (namespace) {
  "use strict";

  const COLORS = [0xef795f, 0x729ac9];
  const CUBE_NAMES = ["Orange Cube", "Blue Cube"];
  const pad = (value) => String(value).padStart(2, "0");
  const element = (id) => document.getElementById(id);

  class InterfaceView {
    constructor() {
      this.toastTimer = null;
      this.icons();
    }

    icons() {
      document.querySelectorAll("[data-icon]").forEach((target) => {
        if (target.tagName === "BUTTON") {
          const icon = document.createElement("i");
          icon.setAttribute("data-lucide", target.dataset.icon);
          target.replaceChildren(icon);
        } else target.setAttribute("data-lucide", target.dataset.icon);
      });
      if (window.lucide)
        lucide.createIcons({ attrs: { "aria-hidden": "true" } });
    }

    bind(actions) {
      this.actions = actions;
      element("undo").onclick = actions.undo;
      element("restart").onclick = actions.restart;
      element("hint").onclick = actions.hint;
      element("new-board").onclick = actions.newBoard;
      element("result-action").onclick = actions.continue;
      element("sound").onclick = actions.toggleSound;
      document.addEventListener("keydown", (event) => {
        if (
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)
        )
          return;
        const key = event.key.toLowerCase();
        const directions = {
          arrowup: 0,
          w: 0,
          arrowleft: 1,
          a: 1,
          arrowdown: 2,
          s: 2,
          arrowright: 3,
          d: 3,
        };
        if (key in directions) {
          event.preventDefault();
          if (!event.repeat) actions.move(directions[key]);
        } else if (key === "z") actions.undo();
        else if (key === "r") actions.restart();
        else if (key === "h") actions.hint();
        else if (key === "1" || key === "2") actions.select(Number(key) - 1);
      });
    }

    showLevel({ level, board }) {
      element("level-label").textContent = `Level ${pad(level)}`;
      element("board-size").textContent = `${board.size} × ${board.size}`;
      element("seed-label").textContent = board.seed
        .toString(16)
        .toUpperCase()
        .padStart(8, "0");
      this.reset();
    }

    render({ board, moves, solved, hintUsed }) {
      element("moves").textContent = pad(moves);
      element("budget").textContent = pad(board.budget);
      element("progress").replaceChildren(
        ...Array.from({ length: board.budget }, (_, index) => {
          const segment = document.createElement("span");
          if (index < moves) segment.className = "used";
          return segment;
        }),
      );
      element("remaining").textContent = solved
        ? "The shortest solution. Well thought out."
        : `${board.budget - moves} moves available`;
      element("undo").disabled = moves === 0;
      const hintButton = element("hint");
      hintButton.disabled = solved || moves >= board.budget || hintUsed;
      hintButton.title = hintButton.ariaLabel = hintUsed
        ? "Hint used. Restart the level for another."
        : "Hint: show the next move";
    }

    toast(message, duration = 2600) {
      element("toast").textContent = message;
      element("toast").hidden = false;
      clearTimeout(this.toastTimer);
      if (duration > 0)
        this.toastTimer = setTimeout(
          () => (element("toast").hidden = true),
          duration,
        );
    }

    clearHint() {
      clearTimeout(this.toastTimer);
      element("toast").hidden = true;
    }

    showHint({ cube, direction }) {
      this.toast(
        `${CUBE_NAMES[cube]} · ${["Up", "Left", "Down", "Right"][direction]}`,
        0,
      );
    }

    showResult({ solved, level, moves }) {
      element("result-kicker").textContent = solved
        ? "Well thought out"
        : "One more turn";
      element("result-title").textContent = solved
        ? "Everything in place."
        : "So close.";
      element("result-detail").textContent = solved
        ? `Level ${pad(level)} solved in ${moves} moves.`
        : "No moves left on this attempt.";
      element("result-action").innerHTML = solved
        ? 'Next level <i data-icon="arrow-right"></i>'
        : 'Try again <i data-icon="rotate-ccw"></i>';
      element("result").hidden = false;
      this.icons();
    }

    reset() {
      element("result").hidden = true;
      this.clearHint();
    }

    setSound(enabled) {
      const button = element("sound");
      button.setAttribute("aria-pressed", String(enabled));
      button.title = button.ariaLabel = enabled
        ? "Mute"
        : "Enable sound";
      button.dataset.icon = enabled ? "volume-2" : "volume-x";
      this.icons();
    }

    ready() {
      element("loading").hidden = true;
    }

    showError(error) {
      element("loading").hidden = false;
      element("loading").textContent = error.message;
    }
  }

  namespace.Presentation = { COLORS };
  namespace.InterfaceView = InterfaceView;
})((globalThis.Punto ||= {}));
