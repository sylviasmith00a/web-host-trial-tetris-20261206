(function () {
  const COLS = 10;
  const ROWS = 20;
  const SIZE = 24;
  const COLORS = {
    I: "#62d0e0",
    O: "#e6d14a",
    T: "#c47ae0",
    S: "#67d47a",
    Z: "#e06b6b",
    J: "#6b8ae0",
    L: "#e6a04a",
  };
  const SHAPES = {
    I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    O: [[1, 1], [1, 1]],
    T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
    S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
    Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
    J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
    L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
  };
  const TYPES = Object.keys(SHAPES);

  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const nextCanvas = document.getElementById("next");
  const nextCtx = nextCanvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const linesEl = document.getElementById("lines");
  const levelEl = document.getElementById("level");
  const statusEl = document.getElementById("status");

  let grid, current, nextType, score, lines, level, paused, gameOver, started, dropMs, lastDrop, raf;

  function emptyGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function rotate(matrix) {
    const n = matrix.length;
    const out = Array.from({ length: n }, () => Array(n).fill(0));
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) out[x][n - 1 - y] = matrix[y][x];
    }
    return out;
  }

  function piece(type) {
    return { type, shape: SHAPES[type].map((row) => row.slice()), x: 3, y: 0 };
  }

  function randomType() {
    return TYPES[Math.floor(Math.random() * TYPES.length)];
  }

  function collide(p, ox, oy, shape) {
    const s = shape || p.shape;
    for (let y = 0; y < s.length; y++) {
      for (let x = 0; x < s[y].length; x++) {
        if (!s[y][x]) continue;
        const nx = p.x + ox + x;
        const ny = p.y + oy + y;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && grid[ny][nx]) return true;
      }
    }
    return false;
  }

  function merge() {
    const s = current.shape;
    for (let y = 0; y < s.length; y++) {
      for (let x = 0; x < s[y].length; x++) {
        if (!s[y][x]) continue;
        const ny = current.y + y;
        const nx = current.x + x;
        if (ny >= 0) grid[ny][nx] = current.type;
      }
    }
  }

  function clearLines() {
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (grid[y].every(Boolean)) {
        grid.splice(y, 1);
        grid.unshift(Array(COLS).fill(null));
        cleared++;
        y++;
      }
    }
    if (!cleared) return;
    const table = [0, 100, 300, 500, 800];
    score += table[cleared] * level;
    lines += cleared;
    level = Math.floor(lines / 8) + 1;
    dropMs = Math.max(120, 800 - (level - 1) * 70);
    updateHud();
  }

  function spawn() {
    current = piece(nextType);
    nextType = randomType();
    if (collide(current, 0, 0)) {
      gameOver = true;
      statusEl.textContent = "Game over — tap or press a key to restart";
    }
    drawNext();
  }

  function updateHud() {
    scoreEl.textContent = String(score);
    linesEl.textContent = String(lines);
    levelEl.textContent = String(level);
  }

  function drawCell(context, x, y, color, size) {
    context.fillStyle = color;
    context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  }

  function draw() {
    ctx.fillStyle = "#1b1e27";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#2a2f3c";
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * SIZE, 0);
      ctx.lineTo(x * SIZE, ROWS * SIZE);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * SIZE);
      ctx.lineTo(COLS * SIZE, y * SIZE);
      ctx.stroke();
    }
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (grid[y][x]) drawCell(ctx, x, y, COLORS[grid[y][x]], SIZE);
      }
    }
    if (current && !gameOver) {
      const s = current.shape;
      for (let y = 0; y < s.length; y++) {
        for (let x = 0; x < s[y].length; x++) {
          if (s[y][x]) drawCell(ctx, current.x + x, current.y + y, COLORS[current.type], SIZE);
        }
      }
    }
  }

  function drawNext() {
    nextCtx.fillStyle = "#1b1e27";
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    const s = SHAPES[nextType];
    const size = 20;
    const w = s[0].length;
    const h = s.length;
    const ox = Math.floor((nextCanvas.width / size - w) / 2);
    const oy = Math.floor((nextCanvas.height / size - h) / 2);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (s[y][x]) drawCell(nextCtx, ox + x, oy + y, COLORS[nextType], size);
      }
    }
  }

  function reset() {
    grid = emptyGrid();
    score = 0;
    lines = 0;
    level = 1;
    dropMs = 800;
    paused = false;
    gameOver = false;
    started = true;
    nextType = randomType();
    spawn();
    lastDrop = performance.now();
    updateHud();
    statusEl.textContent = "Playing — arrows / WASD, or the buttons below";
    draw();
  }

  function softDrop() {
    if (!started || paused || gameOver) return;
    if (!collide(current, 0, 1)) {
      current.y += 1;
      score += 1;
      updateHud();
    } else {
      lockPiece();
    }
    lastDrop = performance.now();
    draw();
  }

  function lockPiece() {
    merge();
    clearLines();
    spawn();
  }

  function hardDrop() {
    if (!started || paused || gameOver) return;
    while (!collide(current, 0, 1)) {
      current.y += 1;
      score += 2;
    }
    updateHud();
    lockPiece();
    lastDrop = performance.now();
    draw();
  }

  function move(dx) {
    if (!started || paused || gameOver) return;
    if (!collide(current, dx, 0)) {
      current.x += dx;
      draw();
    }
  }

  function rotatePiece() {
    if (!started || paused || gameOver) return;
    if (current.type === "O") return;
    const rotated = rotate(current.shape);
    const kicks = [0, -1, 1, -2, 2];
    for (const k of kicks) {
      if (!collide(current, k, 0, rotated)) {
        current.shape = rotated;
        current.x += k;
        draw();
        return;
      }
    }
  }

  function togglePause() {
    if (!started || gameOver) return;
    paused = !paused;
    statusEl.textContent = paused ? "Paused" : "Playing — arrows / WASD, or the buttons below";
  }

  function act(action) {
    if (!started || gameOver) {
      reset();
      return;
    }
    if (action === "left") move(-1);
    else if (action === "right") move(1);
    else if (action === "down") softDrop();
    else if (action === "rotate") rotatePiece();
    else if (action === "drop") hardDrop();
    else if (action === "pause") togglePause();
  }

  function loop(now) {
    if (started && !paused && !gameOver && now - lastDrop >= dropMs) {
      if (!collide(current, 0, 1)) current.y += 1;
      else lockPiece();
      lastDrop = now;
      draw();
    }
    raf = requestAnimationFrame(loop);
  }

  document.addEventListener("keydown", (e) => {
    const key = e.key;
    if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", " ", "a", "A", "d", "D", "s", "S", "w", "W", "p", "P"].includes(key)) {
      e.preventDefault();
    }
    if (!started || gameOver) {
      if (key.length === 1 || key.startsWith("Arrow") || key === " ") reset();
      return;
    }
    if (key === "ArrowLeft" || key === "a" || key === "A") move(-1);
    else if (key === "ArrowRight" || key === "d" || key === "D") move(1);
    else if (key === "ArrowDown" || key === "s" || key === "S") softDrop();
    else if (key === "ArrowUp" || key === "w" || key === "W") rotatePiece();
    else if (key === " ") hardDrop();
    else if (key === "p" || key === "P") togglePause();
  });

  document.querySelectorAll("[data-action]").forEach((btn) => {
    const action = btn.getAttribute("data-action");
    const startHold = (ev) => {
      ev.preventDefault();
      act(action);
      if (action === "left" || action === "right" || action === "down") {
        clearInterval(btn._hold);
        btn._hold = setInterval(() => act(action), action === "down" ? 60 : 110);
      }
    };
    const stopHold = () => {
      clearInterval(btn._hold);
      btn._hold = null;
    };
    btn.addEventListener("pointerdown", startHold);
    btn.addEventListener("pointerup", stopHold);
    btn.addEventListener("pointerleave", stopHold);
    btn.addEventListener("pointercancel", stopHold);
  });

  grid = emptyGrid();
  nextType = randomType();
  draw();
  drawNext();
  raf = requestAnimationFrame(loop);
})();
