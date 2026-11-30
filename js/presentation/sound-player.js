(function (namespace) {
  "use strict";

  class SoundPlayer {
    constructor() {
      this.enabled = false;
      this.context = null;
    }

    toggle() {
      this.enabled = !this.enabled;
      return this.enabled;
    }

    play(won = false) {
      if (!this.enabled) return;
      try {
        this.context ||= new (
          window.AudioContext || window.webkitAudioContext
        )();
        this.context.resume();
        for (let index = 0; index < (won ? 3 : 1); index++) {
          const oscillator = this.context.createOscillator();
          const gain = this.context.createGain();
          const time = this.context.currentTime + index * 0.11;
          oscillator.type = "sine";
          oscillator.frequency.value = won
            ? [523.25, 659.25, 783.99][index]
            : 330;
          gain.gain.setValueAtTime(0, time);
          gain.gain.linearRampToValueAtTime(0.055, time + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);
          oscillator.connect(gain);
          gain.connect(this.context.destination);
          oscillator.start(time);
          oscillator.stop(time + 0.26);
        }
      } catch {}
    }
  }

  namespace.SoundPlayer = SoundPlayer;
})((globalThis.Punto ||= {}));
