(() => {
  const field = document.querySelector('.field');
  const bird = document.querySelector('#character');
  const score = document.querySelector('#score');
  let y = 350,
    velocity = 0,
    points = 0,
    elapsed = 0,
    sequence = 0;
  let center = 350;
  const gates = [];
  const spacing = 320,
    width = 76;
  // Leave at least three empty gates between collectibles.
  const coinInterval = () => 4 + Math.floor(Math.random() * 4);
  let nextCoin = coinInterval() - 1;
  function addGate(x) {
    const n = sequence++;
    const difficulty = Math.min(1, points / 24);
    if (n) {
      const change =
        30 + difficulty * 65 + Math.random() * (55 + difficulty * 30);
      let direction = Math.random() < 0.5 ? -1 : 1;
      if (
        center + change * direction < 170 ||
        center + change * direction > 510
      )
        direction *= -1;
      center = Math.min(510, Math.max(170, center + change * direction));
    }
    const gap = 268 - 64 * difficulty;
    const el = document.createElement('div');
    el.className = 'gate ' + ['jade', 'iris', 'amber'][n % 3];
    const top = document.createElement('div'),
      bottom = document.createElement('div');
    top.className = 'barrier upper';
    bottom.className = 'barrier lower';
    top.style.height = center - gap / 2 + 'px';
    bottom.style.height = 700 - center - gap / 2 + 'px';
    el.append(top, bottom);
    let bonus = null;
    if (n === nextCoin) {
      nextCoin += coinInterval();
      bonus = document.createElement('div');
      bonus.className = 'bonus';
      bonus.append(document.createElement('span'));
      bonus.style.top = center - 21 + 'px';
      el.append(bonus);
    }
    el.style.left = x + 'px';
    field.append(el);
    gates.push({ x, el, center, gap, bonus });
  }
  const gate = document.querySelector('#gate');
  gate.preservesPitch = false;
  gate.playbackRate = 0.7;
  function award(value, sound) {
    points += value;
    score.textContent = points;
    arcadeSound(sound);
  }
  function step(dt) {
    elapsed += dt;
    const speed = Math.min(300, 175 + points * 3 + elapsed * 1.2);
    velocity += 1480 * dt;
    y += velocity * dt;
    if (y < 24) {
      y = 24;
      velocity = 0;
    }
    bird.style.transform =
      'translateY(' +
      (y - 28) +
      'px) rotate(' +
      Math.min(56, velocity / 13) +
      'deg)';
    if (y > 656) return showResult('Game over', 'flappy_bird', points);
    for (const g of gates) {
      g.x -= speed * dt;
      g.el.style.left = g.x + 'px';
      // The bird is centered at x=140. Leave a little tolerance at the tips.
      if (
        g.x < 164 &&
        g.x + width > 116 &&
        Math.abs(y - g.center) + 19 > g.gap / 2
      )
        return showResult('Game over', 'flappy_bird', points);
      if (
        g.bonus &&
        !g.bonus.hidden &&
        Math.abs(g.x + 38 - 140) < 36 &&
        Math.abs(g.center - y) < 36
      ) {
        g.bonus.hidden = true;
        award(2, 'coin');
      }
      if (!g.passed && g.x + width < 116) {
        g.passed = true;
        award(1, 'gate');
      }
    }
    if (gates[0].x < -width) gates.shift().el.remove();
    if (gates.at(-1).x <= 800 - spacing) addGate(gates.at(-1).x + spacing);
  }
  function flap() {
    velocity = -438;
    arcadeSound('bounce');
  }
  addGate(455);
  addGate(455 + spacing);
  connectRunner(step, flap, flap);
})();
