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

  class Game {
    constructor({
      level = 1,
      baseSeed = Math.floor(Math.random() * 0xffffffff),
    } = {}) {
      this.level = level;
      this.baseSeed = baseSeed;
      this.loadLevel();
    }

    get state() {
      return {
        level: this.level,
        board: this.board,
        positions: this.positions.slice(),
        moves: this.history.length,
        selectedCube: this.selectedCube,
        solved: this.solved,
        hintUsed: this.hintUsed,
      };
    }

    get progress() {
      return { level: this.level, baseSeed: this.baseSeed };
    }

    loadLevel() {
      this.board = generateLevel(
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
      this.hintUsed = false;
    }

    hint() {
      if (this.solved) return { status: "unavailable" };
      if (this.hintUsed) return { status: "used" };
      const path = search(
        this.positions,
        this.board.size,
        this.board.walls,
        this.board.goals,
      );
      if (!path || path.length > this.board.budget - this.history.length)
        return { status: "unreachable" };
      this.hintUsed = true;
      return { status: "available", ...path[0] };
    }

    nextLevel() {
      if (!this.solved) return false;
      this.level++;
      this.loadLevel();
      return true;
    }

    newBoard() {
      this.baseSeed = Math.floor(Math.random() * 0xffffffff);
      this.loadLevel();
    }
  }

  namespace.GameLogic = { slide, search, generateLevel };
  namespace.Game = Game;
})((globalThis.Punto ||= {}));
