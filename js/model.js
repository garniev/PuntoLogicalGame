(function (namespace) {
  "use strict";

  const DIRECTIONS = [
    [0, -1],
    [-1, 0],
    [0, 1],
    [1, 0],
  ];

  function randomFrom(seed) {
    let value = seed >>> 0 || 1;
    return () => {
      value ^= value << 13;
      value ^= value >>> 17;
      value ^= value << 5;
      return (value >>> 0) / 4294967296;
    };
  }

  function slide(positions, cube, direction, size, walls) {
    const [deltaX, deltaZ] = DIRECTIONS[direction];
    let cell = positions[cube];
    while (true) {
      const nextX = (cell % size) + deltaX;
      const nextZ = Math.floor(cell / size) + deltaZ;
      const next = nextZ * size + nextX;
      if (
        nextX < 0 ||
        nextX >= size ||
        nextZ < 0 ||
        nextZ >= size ||
        walls.has(next) ||
        positions.some((position, index) => index !== cube && position === next)
      )
        break;
      cell = next;
    }
    return cell;
  }

  function search(start, size, walls, goal = null, maxDepth = 18) {
    const nodes = [
      { positions: start.slice(), parent: -1, move: null, depth: 0 },
    ];
    const visited = new Set([start.join(",")]);
    for (
      let cursor = 0;
      cursor < nodes.length && nodes.length < 22000;
      cursor++
    ) {
      const node = nodes[cursor];
      if (
        goal &&
        node.positions.every((position, index) => position === goal[index])
      ) {
        const path = [];
        let current = cursor;
        while (nodes[current].parent !== -1) {
          path.push(nodes[current].move);
          current = nodes[current].parent;
        }
        return path.reverse();
      }
      if (node.depth >= maxDepth) continue;
      for (let cube = 0; cube < start.length; cube++) {
        for (let direction = 0; direction < DIRECTIONS.length; direction++) {
          const destination = slide(
            node.positions,
            cube,
            direction,
            size,
            walls,
          );
          if (destination === node.positions[cube]) continue;
          const positions = node.positions.slice();
          positions[cube] = destination;
          const key = positions.join(",");
          if (visited.has(key)) continue;
          visited.add(key);
          nodes.push({
            positions,
            parent: cursor,
            move: { cube, direction },
            depth: node.depth + 1,
          });
        }
      }
    }
    return goal ? null : nodes;
  }

  function generateLevel(level, seed) {
    const random = randomFrom(seed);
    const size = level >= 7 ? 6 : 5;
    const cubeCount = level >= 3 ? 2 : 1;
    const desired = Math.min(4 + Math.floor(level / 2), 14);
    for (let attempt = 0; attempt < 160; attempt++) {
      const cells = Array.from({ length: size * size }, (_, index) => index);
      for (let index = cells.length - 1; index > 0; index--) {
        const other = Math.floor(random() * (index + 1));
        [cells[index], cells[other]] = [cells[other], cells[index]];
      }
      const walls = new Set(cells.slice(0, Math.floor(size * size * 0.2)));
      const start = cells.slice(walls.size, walls.size + cubeCount);
      const nodes = search(start, size, walls, null, desired + 2);
      const candidates = nodes.filter(
        (node) =>
          node.depth >= desired &&
          node.depth <= desired + 2 &&
          node.positions.every((position, index) => position !== start[index]),
      );
      if (!candidates.length) continue;
      const selected = candidates[Math.floor(random() * candidates.length)];
      return {
        size,
        walls,
        start,
        goals: selected.positions.slice(),
        budget: selected.depth,
        seed,
      };
    }
    throw new Error("Could not generate a board. Try another seed.");
  }

  const lessons = [
    { name: "Borrow a brake", start: [5, 15], goals: [0, 5], walls: [13, 8, 12, 19, 18], budget: 2 },
    { name: "Trade places", start: [12, 10], goals: [11, 12], walls: [6, 14, 9, 7, 19], budget: 5 },
    { name: "Leave and return", start: [11, 10], goals: [7, 10], walls: [3, 6, 13, 17, 23], budget: 5 },
  ];

  class Game {
    static challenge(fragment) {
      const match = /^#challenge=(\d{1,5}):(\d{1,10})$/.exec(fragment);
      if (!match) return null;
      const level = Number(match[1]);
      const baseSeed = Number(match[2]);
      return level > 0 && baseSeed <= 0xffffffff ? new Game({ mode: "challenge", level, baseSeed }) : null;
    }

    get challengeCode() {
      return `#challenge=${this.level}:${this.baseSeed}`;
    }

    static daily(date = new Date()) {
      const day = date.toISOString().slice(0, 10);
      const game = new Game({ mode: "daily", level: 7, baseSeed: Number(day.replaceAll("-", "")) });
      game.day = day;
      return game;
    }

    constructor({
      level = 1,
      mode = "campaign",
      baseSeed = Math.floor(Math.random() * 0xffffffff),
    } = {}) {
      this.level = level;
      this.mode = mode;
      this.baseSeed = baseSeed;
      this.loadLevel();
    }

    get state() {
      return {
        level: this.level,
        day: this.day,
        mode: this.mode,
        challengeAssisted: Boolean(this.challengeAssisted),
        finalLesson: this.mode === "cooperation" && this.level === lessons.length,
        board: this.board,
        positions: this.positions.slice(),
        moves: this.history.length,
        selectedCube: this.selectedCube,
        solved: this.solved,
        hintUsed: this.hintStage > 0,
        hintStage: this.hintStage,
      };
    }

    get progress() {
      return { level: this.level, baseSeed: this.baseSeed };
    }

    loadLevel() {
      const lesson = this.mode === "intro"
        ? { name: "First slide", start: [10, 2], goals: [14, 12], walls: [5, 15, 17], budget: 2 }
        : this.mode === "cooperation" && lessons[this.level - 1];
      this.board = lesson ? {
        ...lesson, size: 5, seed: this.level, walls: new Set(lesson.walls),
        start: lesson.start.slice(), goals: lesson.goals.slice(),
      } : generateLevel(
        this.level,
        (this.baseSeed + Math.imul(this.level, 2654435761)) >>> 0,
      );
      this.selectedCube = 0;
      this.restart();
    }

    select(index) {
      if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= this.positions.length
      )
        return false;
      this.selectedCube = index;
      return true;
    }

    move(direction) {
      if (
        !Number.isInteger(direction) ||
        direction < 0 ||
        direction >= DIRECTIONS.length ||
        this.solved ||
        this.history.length >= this.board.budget
      )
        return { status: "unavailable" };
      const cube = this.selectedCube;
      const destination = slide(
        this.positions,
        cube,
        direction,
        this.board.size,
        this.board.walls,
      );
      if (destination === this.positions[cube]) return { status: "blocked" };
      this.history.push(this.positions.slice());
      this.positions[cube] = destination;
      this.solved = this.positions.every(
        (position, index) => position === this.board.goals[index],
      );
      return { status: "moved", cube, destination };
    }

    undo() {
      if (!this.history.length) return false;
      this.positions = this.history.pop();
      this.solved = false;
      return true;
    }

    restart() {
      this.positions = this.board.start.slice();
      this.history = [];
      this.solved = false;
      this.hintStage = 0;
    }

    hint() {
      if (this.solved) return { status: "unavailable" };
      if (this.hintStage === 2) return { status: "used" };
      const path = search(
        this.positions,
        this.board.size,
        this.board.walls,
        this.board.goals,
      );
      if (!path || path.length > this.board.budget - this.history.length)
        return { status: "unreachable" };
      this.hintStage++;
      if (this.hintStage === 1) {
        const { cube, direction } = path[0];
        const { size, walls, goals } = this.board;
        const origin = this.positions[cube];
        const destination = slide(this.positions, cube, direction, size, walls);
        const after = this.positions.slice();
        after[cube] = destination;
        const next = path[1];
        let concept;
        if (origin === goals[cube]) concept = "leave-goal";
        else if (slide([origin], 0, direction, size, walls) !== destination) concept = "brake";
        else if (next && next.cube !== cube &&
          slide(after, next.cube, next.direction, size, walls) !==
          slide([after[next.cube]], 0, next.direction, size, walls)) concept = "prepare-brake";
        else if (destination === goals[cube]) concept = "land";
        else concept = direction % 2 === 0 ? "row" : "column";
        return { status: "clue", concept, line: direction % 2 === 0 ? Math.floor(destination / size) + 1 : destination % size + 1 };
      }
      return { status: "available", ...path[0] };
    }

    nextLevel() {
      if (!this.solved || this.mode === "daily" || this.state.finalLesson) return false;
      this.level++;
      this.loadLevel();
      return true;
    }

    newBoard() {
      if (this.mode !== "campaign") return;
      this.baseSeed = Math.floor(Math.random() * 0xffffffff);
      this.loadLevel();
    }
  }

  namespace.GameLogic = { slide, search, generateLevel };
  namespace.Game = Game;
})((globalThis.Punto ||= {}));
