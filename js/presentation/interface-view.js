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
      element("invite").onclick = actions.share;
      element("open-challenge").onclick = () => this.challengeDialog("");
      element("challenge-close").onclick = () => element("challenge-dialog").close();
      const input = element("challenge-value");
      input.oninput = () => input.setCustomValidity("");
      element("challenge-form").onsubmit = async (event) => {
        event.preventDefault();
        if (input.readOnly) {
          try {
            await navigator.clipboard.writeText(input.value);
            element("challenge-dialog").close();
            this.toast("Challenge copied.");
          } catch {
            input.select();
            element("challenge-heading").textContent = "Copy the selected challenge";
          }
          return;
        }
        const code = input.value.trim();
        let fragment = code;
        try { fragment = new URL(code).hash; } catch {}
        if (actions.challenge(fragment)) element("challenge-dialog").close();
        else {
          input.setCustomValidity("Enter a valid Punto challenge link or code.");
          input.reportValidity();
        }
      };
      document.querySelectorAll("[data-mode]").forEach((button) => {
        button.onclick = () => actions.mode(button.dataset.mode);
      });
      element("copy-result").onclick = async () => {
        try {
          await navigator.clipboard.writeText(element("daily-summary").textContent);
          this.toast("Result copied.");
        } catch {
          const range = document.createRange();
          range.selectNodeContents(element("daily-summary"));
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          this.toast("Result selected. Use Copy to share it.");
        }
      };
      element("undo").onclick = actions.undo;
      element("restart").onclick = actions.restart;
      element("hint").onclick = actions.hint;
      element("new-board").onclick = actions.newBoard;
      element("result-action").onclick = actions.continue;
      element("sound").onclick = actions.toggleSound;
      document.addEventListener("keydown", (event) => {
        if (
          element("challenge-dialog").open ||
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

    dailyResult(summary) {
      element("daily-summary").textContent = summary;
      element("daily-result").hidden = !summary;
    }

    challengeDialog(value) {
      const input = element("challenge-value");
      input.setCustomValidity("");
      input.value = value;
      input.readOnly = Boolean(value);
      element("challenge-heading").textContent = value ? "Can you solve it without hints?" : "Open a friend's challenge";
      element("challenge-submit").textContent = value ? "Copy" : "Play";
      element("challenge-dialog").showModal();
      input.focus();
      input.select();
    }

    shareChallenge(code) {
      const url = new URL(location.href);
      url.hash = code;
      url.search = "";
      this.challengeDialog(url.protocol === "file:" ? code : url.href);
    }

    showWeek(days, history, selected) {
      const week = element("week");
      week.hidden = false;
      week.replaceChildren(...days.map((day, index) => {
        const record = history[day];
        const status = record?.result ? (record.assisted ? "Solved" : "No hint") : record?.practiced ? "Practice" : "Open";
        const button = document.createElement("button");
        const label = document.createElement("small");
        label.textContent = status;
        button.textContent = day.slice(-2);
        button.append(label);
        button.title = button.ariaLabel = `${day} · ${index === 6 ? "Today" : "Practice"} · ${status}`;
        button.setAttribute("aria-pressed", String(day === selected));
        if (index === 6) button.setAttribute("aria-current", "date");
        button.onclick = () => this.actions.date(day);
        return button;
      }));
    }

    showLevel({ level, board, mode, day }) {
      const tab = mode === "practice" ? "daily" : mode === "intro" ? "campaign" : mode;
      document.querySelectorAll("[data-mode]").forEach((button) => {
        button.setAttribute("aria-pressed", String(button.dataset.mode === tab));
      });
      element("week").hidden = true;
      const titles = { daily: "Daily challenge", practice: "Daily practice", challenge: "Friend challenge" };
      element("level-label").textContent = titles[mode] || board.name || `Level ${pad(level)}`;
      element("mode-detail").textContent = day ? `${day} · UTC` : mode === "cooperation" ? `Cooperation · ${level} / 3` : mode === "challenge" ? `Level ${pad(level)} · Can you solve it without hints?` : "";
      element("new-board").disabled = mode !== "campaign";
      this.dailyResult("");
      element("board-size").textContent = `${board.size} × ${board.size}`;
      element("seed-label").textContent = board.seed
        .toString(16)
        .toUpperCase()
        .padStart(8, "0");
      this.reset();
    }

    render({ board, moves, solved, hintStage }) {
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
      hintButton.disabled = solved || moves >= board.budget || hintStage === 2;
      hintButton.title = hintButton.ariaLabel = ["Hint: get a clue", "Hint: reveal the next move", "Both hints used"][hintStage];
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

    showHint({ status, concept, line, cube, direction }) {
      if (status === "clue") {
        const clues = {
          "leave-goal": "A cube on its goal can still help. It may need to leave and come back.",
          brake: "Look along a shared line. One cube can stop the other before the edge.",
          "prepare-brake": "Where would one cube need to stop to become a brake for its partner?",
          land: "Look for a goal with a stopping point just beyond it. You can land there now.",
          row: `Look for a stopping point in row ${line}, counting from the top.`,
          column: `Look for a stopping point in column ${line}, counting from the left.`,
        };
        this.toast(clues[concept], 0);
        return;
      }
      this.toast(
        `${CUBE_NAMES[cube]} · ${["Up", "Left", "Down", "Right"][direction]}`,
        0,
      );
    }

    showResult({ solved, level, moves, board, day, finalLesson, mode, challengeAssisted }) {
      element("invite").hidden = !(solved && mode === "campaign");
      element("result-kicker").textContent = solved
        ? "Well thought out"
        : "One more turn";
      element("result-title").textContent = solved
        ? "Everything in place."
        : "So close.";
      element("result-detail").textContent = solved
        ? `${day || board.name || `Level ${pad(level)}`} solved in ${moves} moves.`
        : "No moves left on this attempt.";
      if (solved && mode === "challenge") element("result-detail").textContent += challengeAssisted ? " With hints." : " No hints.";
      element("result-action").innerHTML = solved && mode === "intro"
        ? 'Start campaign <i data-icon="arrow-right"></i>' : solved && (day || finalLesson || mode === "challenge")
        ? 'Back to campaign <i data-icon="arrow-right"></i>' : solved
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
