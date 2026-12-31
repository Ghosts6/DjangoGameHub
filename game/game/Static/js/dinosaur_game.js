(() => {
  const field = document.querySelector('.field');
  const dino = document.querySelector('.dino');
  const scoreboard = document.querySelector('#score');
  const balloon = field.querySelector('.balloon');
  const palettes = [
    ['#f65353', '#fd9a34'],
    ['#004e88', '#12c7c1'],
    ['#683fbb', '#ff73a8'],
    ['#008273', '#ffd046'],
    ['#c42e69', '#6654d7'],
    ['#15559a', '#fa5b47'],
  ];
  let previous;
  function colorBalloon() {
    // Change fabric only between passes, when the basket is offscreen.
    const options = palettes.filter((pair) => pair !== previous);
    previous = options[Math.floor(Math.random() * options.length)];
    balloon.style.setProperty('--fabric', previous[0]);
    balloon.style.setProperty('--stripe', previous[1]);
  }
  colorBalloon();
  balloon.addEventListener('animationiteration', colorBalloon);

  let time = 0,
    score = 0,
    jumpTime = 0,
    sequence = 0,
    distance = 0;
  const hazards = [];
  function spawn(x) {
    const n = sequence++;
    const bird = n % 5 === 2;
    // Alternating overhead birds are scenery, even at the jump apex.
    const high = bird && n % 10 === 7;
    const width = bird ? 86 : n % 4 === 3 ? 76 : 42;
    const height = bird ? 46 : n % 3 === 1 ? 88 : 68;
    const base = high ? 306 : bird ? 54 : 0;
    const el = document.createElement('div');
    el.className = bird ? 'raptor' : width === 42 ? 'cactus single' : 'cactus';
    if (high) el.classList.add('overhead');
    Object.assign(el.style, {
      width: width + 'px',
      height: height + 'px',
      bottom: base + 20 + 'px',
      left: x + 'px',
    });
    field.append(el);
    hazards.push({ el, x, width, height, base, high });
  }
  function jump() {
    if (jumpTime > 0) return;
    jumpTime = 0.84;
    dino.classList.add('jumping');
    arcadeSound('bounce');
  }
  function step(dt) {
    time += dt;
    const next = Math.floor(time / 2);
    if (next !== score) {
      score = next;
      scoreboard.textContent = score;
    }
    const speed = Math.min(710, 325 + score * 14);
    distance += speed * dt;
    if (jumpTime > 0) {
      jumpTime = Math.max(0, jumpTime - dt);
      if (!jumpTime) dino.classList.remove('jumping');
    }
    const height = 900 * jumpTime * (0.84 - jumpTime);
    dino.style.transform = 'translateY(' + -height + 'px)';
    field.style.backgroundPosition = (-distance % 1000) + 'px 580px,0 0';
    for (const h of hazards) {
      h.x -= speed * dt;
      h.el.style.left = h.x + 'px';
      if (
        !h.high &&
        h.x + 6 < 156 &&
        h.x + h.width - 6 > 101 &&
        height + 6 < h.base + h.height &&
        height + 90 > h.base
      )
        return showResult('Game over', 'dinosaur', score);
    }
    if (hazards[0].x + hazards[0].width < 0) hazards.shift().el.remove();
    if (
      !hazards.length ||
      hazards.at(-1).x < 1000 - Math.max(570, speed * 1.22)
    )
      spawn(1000 + Math.random() * 110);
  }
  spawn(850);
  connectRunner(step, jump);
})();
