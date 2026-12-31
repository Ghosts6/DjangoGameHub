(() => {
  const field = document.querySelector('.field');
  const bird = document.querySelector('#character');
  const score = document.querySelector('#score');
  let y = 350,
    velocity = 0,
    points = 0,
    passed = 0,
    sequence = 0;
  let center = 350;
  const gates = [];
  const spacing = 320,
    width = 76;
  const prizes = ['disc', 'gem', 'star'];
  function addGate(x) {
    const n = sequence++;
    if (n)
      center = Math.min(485, Math.max(200, center + Math.random() * 240 - 120));
    const gap = Math.max(204, 268 - passed * 3);
    const el = document.createElement('div');
    el.className = 'gate ' + ['jade', 'iris', 'amber'][n % 3];
    const top = document.createElement('div'),
      bottom = document.createElement('div');
    top.className = 'barrier upper';
    bottom.className = 'barrier lower';
    top.style.height = center - gap / 2 + 'px';
    bottom.style.height = 700 - center - gap / 2 + 'px';
    const bonus = document.createElement('div');
    bonus.className = 'bonus ' + prizes[n % 3];
    bonus.style.top = center - 21 + 'px';
    el.append(top, bottom, bonus);
    el.style.left = x + 'px';
    field.append(el);
    gates.push({ x, el, center, gap, bonus, value: (n % 3) + 1 });
  }
  function award(value) {
    points += value;
    score.textContent = points;
    arcadeSound('coin');
  }
  function step(dt) {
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
      g.x -= Math.min(300, 180 + passed * 6) * dt;
      g.el.style.left = g.x + 'px';
      // The bird is centered at x=140. Leave a little tolerance at the tips.
      if (
        g.x < 164 &&
        g.x + width > 116 &&
        Math.abs(y - g.center) + 19 > g.gap / 2
      )
        return showResult('Game over', 'flappy_bird', points);
      if (
        !g.bonus.hidden &&
        Math.abs(g.x + 38 - 140) < 36 &&
        Math.abs(g.center - y) < 36
      ) {
        g.bonus.hidden = true;
        award(g.value);
      }
      if (!g.passed && g.x + width < 116) {
        g.passed = true;
        passed++;
        award(1);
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
