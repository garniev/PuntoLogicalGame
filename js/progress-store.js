(function (namespace) {
  "use strict";

  class ProgressStore {
    static week(today = new Date()) {
      const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
      return Array.from({ length: 7 }, (_, index) => new Date(end - (6 - index) * 86400000).toISOString().slice(0, 10));
    }

    hasVisited() {
      try { return localStorage.getItem("punto-visited") === "1" || Boolean(this.load().level); }
      catch { return false; }
    }

    visit() {
      try { localStorage.setItem("punto-visited", "1"); } catch {}
    }

    dailyHistory() {
      let history = {};
      try {
        history = JSON.parse(localStorage.getItem("punto-week")) || {};
        if (typeof history !== "object" || Array.isArray(history)) history = {};
        const record = JSON.parse(localStorage.getItem("punto-daily"));
        if (/^\d{4}-\d{2}-\d{2}$/.test(record?.day) && !history[record.day] && Number.isSafeInteger(record.attempts) && record.attempts >= 0)
          history[record.day] = record;
      } catch {}
      return history;
    }

    loadDaily(day) {
      return this.dailyHistory()[day] || { day, attempts: 0, assisted: false, result: "" };
    }

    saveDaily(record) {
      try {
        const history = this.dailyHistory();
        history[record.day] = record;
        localStorage.setItem("punto-week", JSON.stringify(history));
      } catch {}
    }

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
