(function (namespace) {
  "use strict";

  const { COLORS } = namespace.Presentation;

  class BoardView {
    constructor(stage) {
      if (!window.THREE)
        throw new Error(
          "Could not load Three.js. Check your connection and reload.",
        );
      this.stage = stage;
      this.animations = [];
      this.cubeMeshes = [];
      this.lastTime = 0;
      this.pointerStart = null;
      this.reducedMotion = matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.setClearColor(0x000000, 0);
      stage.prepend(this.renderer.domElement);
      this.renderer.domElement.setAttribute(
        "aria-label",
        "3D board with cubes, goals and obstacles",
      );
      this.renderer.domElement.setAttribute("role", "img");
      this.scene = new THREE.Scene();
      this.camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 80);
      this.camera.position.set(8, 10, 8);
      this.camera.lookAt(0, 0, 0);
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x9cae89, 2.4));
      const sun = new THREE.DirectionalLight(0xfffaf0, 3.2);
      sun.position.set(-3, 9, 5);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, {
        left: -7,
        right: 7,
        top: 7,
        bottom: -7,
      });
      sun.shadow.normalBias = 0.035;
      sun.shadow.bias = -0.0001;
      sun.shadow.radius = 4;
      this.scene.add(sun);
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(200, 200),
        new THREE.ShadowMaterial({ opacity: 0.1 }),
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.33;
      ground.receiveShadow = true;
      this.scene.add(ground);
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(stage);
      this.frame = this.frame.bind(this);
      requestAnimationFrame(this.frame);
    }

    get animating() {
      return this.animations.length > 0;
    }

    cellVector(cell, height = 0.36) {
      return new THREE.Vector3(
        (cell % this.size) - (this.size - 1) / 2,
        height,
        Math.floor(cell / this.size) - (this.size - 1) / 2,
      );
    }

    material(color, extra = {}) {
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.72,
        metalness: 0,
        ...extra,
      });
    }

    box(width, height, depth, color) {
      return new THREE.Mesh(
        new THREE.BoxGeometry(width, height, depth),
        this.material(color),
      );
    }

    disposeBoard() {
      if (!this.boardGroup) return;
      this.scene.remove(this.boardGroup);
      this.boardGroup.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) object.material.dispose();
      });
      this.animations.length = 0;
    }

    build({ board, positions, selectedCube }) {
      this.disposeBoard();
      this.size = board.size;
      this.boardGroup = new THREE.Group();
      this.scene.add(this.boardGroup);
      this.cubeMeshes = [];
      const foundation = this.box(
        board.size + 0.22,
        0.22,
        board.size + 0.22,
        0xc3cfb6,
      );
      foundation.position.y = -0.21;
      foundation.receiveShadow = true;
      this.boardGroup.add(foundation);
      for (let cell = 0; cell < board.size * board.size; cell++) {
        const tile = this.box(
          0.965,
          0.15,
          0.965,
          ((cell % board.size) + Math.floor(cell / board.size)) % 2
            ? 0xe0e8d5
            : 0xe8eddf,
        );
        tile.position.copy(this.cellVector(cell, -0.035));
        tile.receiveShadow = true;
        this.boardGroup.add(tile);
        if (board.walls.has(cell)) {
          const wall = this.box(0.9, 0.65, 0.9, 0x4c6254);
          wall.position.copy(this.cellVector(cell, 0.35));
          wall.castShadow = true;
          wall.receiveShadow = true;
          this.boardGroup.add(wall);
          const cap = this.box(0.75, 0.018, 0.75, 0x5b7160);
          cap.position.copy(this.cellVector(cell, 0.684));
          this.boardGroup.add(cap);
        }
      }
      board.goals.forEach((cell, index) => {
        const goal = new THREE.Mesh(
          new THREE.RingGeometry(0.24, 0.32, 48),
          this.material(COLORS[index], { side: THREE.DoubleSide }),
        );
        goal.rotation.x = -Math.PI / 2;
        goal.position.copy(this.cellVector(cell, 0.047));
        this.boardGroup.add(goal);
        const center = new THREE.Mesh(
          new THREE.CircleGeometry(0.075, 24),
          this.material(COLORS[index]),
        );
        center.rotation.x = -Math.PI / 2;
        center.position.copy(this.cellVector(cell, 0.048));
        this.boardGroup.add(center);
      });
      positions.forEach((cell, index) => {
        const cube = this.box(0.65, 0.65, 0.65, COLORS[index]);
        cube.position.copy(this.cellVector(cell));
        cube.castShadow = true;
        cube.receiveShadow = true;
        cube.userData.cube = index;
        cube.add(
          new THREE.LineSegments(
            new THREE.EdgesGeometry(cube.geometry),
            new THREE.LineBasicMaterial({
              color: 0xffffff,
              transparent: true,
              opacity: 0.18,
            }),
          ),
        );
        this.cubeMeshes.push(cube);
        this.boardGroup.add(cube);
      });
      this.selectionRing = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.45, 48),
        this.material(COLORS[selectedCube], {
          side: THREE.DoubleSide,
          transparent: true,
        }),
      );
      this.selectionRing.rotation.x = -Math.PI / 2;
      this.boardGroup.add(this.selectionRing);
      this.select({ positions, selectedCube });
      this.resize();
    }

    resize() {
      if (!this.size) return;
      const width = this.stage.clientWidth;
      const height = this.stage.clientHeight;
      this.renderer.setSize(width, height);
      const aspect = width / height;
      const extent = Math.max(this.size * 0.64, (this.size * 0.79) / aspect);
      Object.assign(this.camera, {
        left: -extent * aspect,
        right: extent * aspect,
        top: extent,
        bottom: -extent,
      });
      this.camera.updateProjectionMatrix();
    }

    select({ positions, selectedCube }) {
      this.selectionRing.position.copy(
        this.cellVector(positions[selectedCube], 0.055),
      );
      this.selectionRing.material.color.setHex(COLORS[selectedCube]);
    }

    animateMove(cube, destination) {
      const mesh = this.cubeMeshes[cube];
      this.animations.push({
        mesh,
        from: mesh.position.clone(),
        to: this.cellVector(destination),
        elapsed: 0,
        duration: this.reducedMotion ? 0.001 : 0.22,
      });
    }

    restore({ positions }) {
      this.animations.length = 0;
      this.cubeMeshes.forEach((mesh, index) =>
        mesh.position.copy(this.cellVector(positions[index])),
      );
    }

    cubeAt(clientX, clientY) {
      const bounds = this.renderer.domElement.getBoundingClientRect();
      const pointer = new THREE.Vector2(
        ((clientX - bounds.left) / bounds.width) * 2 - 1,
        (-(clientY - bounds.top) / bounds.height) * 2 + 1,
      );
      const ray = new THREE.Raycaster();
      ray.setFromCamera(pointer, this.camera);
      const hits = ray.intersectObjects(this.cubeMeshes, false);
      return hits.length ? hits[0].object.userData.cube : null;
    }

    bind({ move, select }) {
      const canvas = this.renderer.domElement;
      canvas.addEventListener("pointerdown", (event) => {
        if (
          this.animating ||
          this.pointerStart ||
          event.isPrimary === false ||
          event.button !== 0
        )
          return;
        const cube = this.cubeAt(event.clientX, event.clientY);
        this.pointerStart = {
          x: event.clientX,
          y: event.clientY,
          pointerId: event.pointerId,
          cube,
        };
        canvas.setPointerCapture(event.pointerId);
        if (cube !== null) select(cube);
      });
      canvas.addEventListener("pointerup", (event) => {
        if (
          !this.pointerStart ||
          event.pointerId !== this.pointerStart.pointerId
        )
          return;
        const { cube } = this.pointerStart;
        const deltaX = event.clientX - this.pointerStart.x;
        const deltaY = event.clientY - this.pointerStart.y;
        this.pointerStart = null;
        if (Math.hypot(deltaX, deltaY) > 25) {
          if (cube !== null) select(cube);
          const projectedX = deltaX + deltaY * 1.3;
          const projectedZ = -deltaX + deltaY * 1.3;
          move(
            Math.abs(projectedX) > Math.abs(projectedZ)
              ? projectedX > 0
                ? 3
                : 1
              : projectedZ > 0
                ? 2
                : 0,
          );
          return;
        }
      });
      const cancelGesture = (event) => {
        if (event.pointerId === this.pointerStart?.pointerId)
          this.pointerStart = null;
      };
      canvas.addEventListener("pointercancel", cancelGesture);
      canvas.addEventListener("lostpointercapture", cancelGesture);
    }

    frame(time) {
      const delta = Math.min((time - this.lastTime) / 1000, 0.05);
      this.lastTime = time;
      for (let index = this.animations.length - 1; index >= 0; index--) {
        const animation = this.animations[index];
        animation.elapsed += delta;
        const progress = Math.min(animation.elapsed / animation.duration, 1);
        animation.mesh.position.lerpVectors(
          animation.from,
          animation.to,
          1 - Math.pow(1 - progress, 3),
        );
        animation.mesh.position.y += Math.sin(progress * Math.PI) * 0.06;
        if (progress === 1) this.animations.splice(index, 1);
      }
      if (this.selectionRing)
        this.selectionRing.material.opacity = this.reducedMotion
          ? 0.8
          : 0.65 + Math.sin(time * 0.003) * 0.2;
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(this.frame);
    }
  }

  namespace.BoardView = BoardView;
})((globalThis.Punto ||= {}));
