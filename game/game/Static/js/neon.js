(() => {
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const status = document.querySelector('#status');
  const points = document.querySelector('#score');
  const colors = [
    '#ff719b',
    '#ffaa62',
    '#ffeb72',
    '#83fc99',
    '#43eaff',
    '#bb93ff',
    '#f778ff',
  ];
  const keys = new Set();
  const floor = 498,
    radius = 8;
  let level = 1,
    lives = 3,
    score = 0,
    combo = 1,
    paddle = 320;
  const stages = [
    ['Skyline', (r, c) => r < 4 || (r === 4 && c % 2 === 0)],
    ['Diamond', (r, c) => Math.abs(c - 4) + Math.abs(r - 3) <= 4],
    [
      'Twin peaks',
      (r, c) => Math.abs(c - 2) <= r / 2 || Math.abs(c - 6) <= r / 2,
    ],
    ['Circuit', (r, c) => r % 2 === 0 || c === (r % 4 === 1 ? 8 : 0)],
    [
      'Fortress',
      (r, c) => r < 2 || c < 2 || c > 6 || (r >= 3 && r < 6 && c === 4),
    ],
    ['Eclipse', (r, c) => Math.abs(c - 4) + Math.abs(r - 3) >= 3],
  ];
  const stage = () => stages[(level - 1) % stages.length];
  const items = 'BWSML';
  let shield = false,
    breaker = 0;
  let wide = 0,
    laser = 0,
    cooldown = 0,
    hits = 0;
  let balls = [],
    drops = [],
    shots = [],
    bricks = [];
  const speed = () => Math.min(560, 300 + 26 * level);
  const half = () => (wide > 0 ? 98 : 62);
  function launch() {
    balls = [
      { x: paddle, y: floor - 14, dx: speed() * 0.36, dy: -speed() * 0.933 },
    ];
    drops = [];
    shots = [];
    combo = 1;
    wide = laser = cooldown = breaker = 0;
    shield = false;
  }
  function build() {
    bricks = [];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 9; col++) {
        if (!stage()[1](row, col)) continue;
        bricks.push({
          x: 17 + col * 68,
          y: 32 + row * 30,
          color: colors[(row + level - 1) % colors.length],
          armored: level >= 3 && (row + col + level) % 4 === 0,
        });
      }
    }
    launch();
  }
  function aim(event) {
    if (!playing || keys.size) return;
    const rect = canvas.getBoundingClientRect();
    paddle = ((event.clientX - rect.left) * 640) / rect.width;
  }
  canvas.onpointermove = aim;
  canvas.onpointerdown = (event) => {
    canvas.setPointerCapture(event.pointerId);
    aim(event);
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(arcadeKey(e))) {
      e.preventDefault();
      keys.add(arcadeKey(e));
      if (!started) setPlaying(true);
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(arcadeKey(e)));
  document.addEventListener('arcade-pause', () => keys.clear());
  window.addEventListener('blur', () => keys.clear());

  function strike(ball, shot = false) {
    const i = bricks.findIndex(
      (b) =>
        ball.x > b.x - radius &&
        ball.x < b.x + 62 + radius &&
        ball.y > b.y - radius &&
        ball.y < b.y + 23 + radius,
    );
    if (i < 0) return false;
    const brick = bricks[i];
    if (!shot && breaker <= 0) {
      if (
        Math.abs(ball.x - brick.x - 31) - 31 >
        Math.abs(ball.y - brick.y - 11.5) - 11.5
      )
        ball.dx *= -1;
      else ball.dy *= -1;
    }
    if (brick.armored && breaker <= 0) {
      brick.armored = false;
      window.arcadeSound('bounce');
      return true;
    }
    bricks.splice(i, 1);
    score += combo * 10;
    points.textContent = score;
    combo = Math.min(5, combo + 1);
    if (++hits % 4 === 0)
      drops.push({
        x: brick.x + 31,
        y: brick.y,
        type: items[(hits / 4 - 1) % items.length],
      });
    window.arcadeSound?.('coin');
    return true;
  }
  function step(dt) {
    breaker -= dt;
    wide -= dt;
    laser -= dt;
    cooldown -= dt;
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    paddle = Math.max(
      half(),
      Math.min(640 - half(), paddle + dt * 525 * (right - left)),
    );
    if (laser > 0 && cooldown <= 0) {
      for (const sign of [-1, 1])
        shots.push({ x: paddle + sign * (half() - 10), y: floor });
      cooldown = 0.4;
    }
    shots = shots.filter((s) => {
      s.y -= dt * 700;
      return s.y > 0 && !strike(s, true);
    });
    for (const b of balls) {
      b.x += dt * b.dx;
      b.y += dt * b.dy;
      if ((b.x <= radius && b.dx < 0) || (b.x >= 640 - radius && b.dx > 0))
        b.dx *= -1;
      if (b.y <= radius && b.dy < 0) b.dy *= -1;
      if (
        b.dy > 0 &&
        b.y >= floor - radius &&
        b.y < floor &&
        Math.abs(b.x - paddle) <= half() + 3
      ) {
        const angle = ((b.x - paddle) / half()) * 1.05;
        b.dx = speed() * Math.sin(angle);
        b.dy = -speed() * Math.cos(angle);
        combo = 1;
        window.arcadeSound?.('bounce');
      }
      if (shield && b.dy > 0 && b.y >= 521) {
        b.dy = -b.dy;
        shield = false;
        window.arcadeSound('bounce');
      }
      strike(b);
    }
    balls = balls.filter((b) => b.y < 550);
    drops = drops.filter((d) => {
      d.y += dt * 165;
      if (d.y < floor - 12) return true;
      if (Math.abs(d.x - paddle) <= half() + 10) {
        window.arcadeSound('coin');
        if (d.type === 'B') breaker = 6;
        if (d.type === 'S') shield = true;
        if (d.type === 'W') wide = 10;
        if (d.type === 'L') laser = 7;
        if (d.type === 'M' && balls.length < 5)
          for (const sign of [-1, 1].slice(0, 5 - balls.length))
            balls.push({
              x: paddle,
              y: floor - 15,
              dx: sign * speed() * 0.6,
              dy: -speed() * 0.8,
            });
      }
      return false;
    });
    if (!bricks.length) {
      level++;
      build();
    } else if (!balls.length) {
      if (--lives) {
        window.arcadeSound?.('life');
        launch();
      } else showResult('Game over', 'neon', score);
    }
  }
  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function draw() {
    ctx.clearRect(0, 0, 640, 540);
    for (let i = 0; i < 100; i++)
      box((i * 137) % 640, (i * i * 29) % 540, 2, 2, '#ffffff55');
    for (const b of bricks) {
      box(b.x, b.y, 62, 23, b.color);
      box(b.x, b.y, 62, 4, '#ffffff88');
      box(b.x, b.y + 19, 62, 4, '#0004');
      if (b.armored) {
        box(b.x + 4, b.y + 5, 54, 13, '#212239');
        box(b.x + 9, b.y + 10, 44, 3, b.color);
      }
    }
    box(
      paddle - half(),
      floor,
      half() * 2,
      14,
      laser > 0 ? '#ff719b' : '#52eefe',
    );
    box(paddle - half(), floor, half() * 2, 4, 'white');
    for (const s of shots) box(s.x - 2, s.y, 4, 15, '#ff719b');
    for (const d of drops) {
      box(d.x - 14, d.y - 14, 28, 28, '#bcfa67');
      ctx.fillStyle = '#111';
      ctx.font = 'bold 21px monospace';
      ctx.fillText(d.type, d.x - 6, d.y + 7);
    }
    ctx.shadowColor = '#33ccff';
    ctx.shadowBlur = 15;
    if (shield) box(0, 532, 640, 4, '#7cffbc');
    ctx.fillStyle = breaker > 0 ? '#ffac45' : 'white';
    for (const b of balls) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    const text =
      'Level ' +
      level +
      ' · ' +
      stage()[0] +
      ' · ' +
      lives +
      (lives === 1 ? ' life · ×' : ' lives · ×') +
      combo +
      (breaker > 0 ? ' · Break ' + Math.ceil(breaker) + 's' : '') +
      (shield ? ' · Shield' : '') +
      (laser > 0 ? ' · Laser ' + Math.ceil(laser) + 's' : '') +
      (wide > 0 ? ' · Wide' : '');
    if (status.textContent !== text) status.textContent = text;
  }
  let last,
    accumulator = 0;
  function frame(now) {
    if (playing) {
      // Fixed substeps keep ball travel below one radius even at maximum speed.
      accumulator += Math.min(0.05, (now - (last ?? now)) / 1000);
      while (accumulator >= 1 / 120 && playing) {
        step(1 / 120);
        accumulator -= 1 / 120;
      }
      draw();
    }
    last = now;
    if (!finished) requestAnimationFrame(frame);
  }
  const guide = document.querySelector('#breaker-guide');
  document.querySelector('#show-guide').onclick = () => {
    document.dispatchEvent(new Event('arcade-pause'));
    guide.showModal();
  };
  guide.addEventListener('close', () => {
    if (guide.returnValue === 'play') setPlaying(true);
    guide.returnValue = '';
  });
  build();
  draw();
  guide.showModal();
  connectGame(() => requestAnimationFrame(frame));
})();
