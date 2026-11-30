(function (namespace) {
  "use strict";

  class ProgressStore {
    load() {
      try {
        const stored = JSON.parse(localStorage.getItem("punto-progress"));
        if (
          stored &&
          Number.isInteger(stored.level) &&
          stored.level > 0 &&
          stored.level < 100000 &&
          Number.isInteger(stored.baseSeed)
        ) {
          return { level: stored.level, baseSeed: stored.baseSeed };
        }
      } catch {}
      return {};
    }

    save(progress) {
      try {
        localStorage.setItem("punto-progress", JSON.stringify(progress));
      } catch {}
    }
  }

  namespace.ProgressStore = ProgressStore;
})((globalThis.Punto ||= {}));
