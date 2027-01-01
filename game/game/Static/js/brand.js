(() => {
  const brand = document.querySelector('.brand');
  const mark = brand?.querySelector('.brand-mark');
  if (!mark) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // Extrude the outline of gamehub-k.svg in its 64-unit viewBox.
  const outline = [
    [8, 3],
    [25, 3],
    [25, 20],
    [38, 3],
    [56, 3],
    [56, 10],
    [38, 32],
    [56, 55],
    [56, 61],
    [38, 61],
    [25, 45],
    [25, 61],
    [8, 61],
  ];
  const percent = (value) => (100 * value) / 64 + '%';
  outline.forEach(([x, y], i) => {
    const [nextX, nextY] = outline[(i + 1) % outline.length];
    const dx = nextX - x,
      dy = nextY - y;
    const edge = document.createElement('span');
    edge.className = 'k-edge';
    Object.assign(edge.style, {
      left: percent(x),
      top: percent(y),
      width: percent(Math.hypot(dx, dy)),
      transform: 'rotateZ(' + Math.atan2(dy, dx) + 'rad) rotateX(-90deg)',
      backgroundPosition: dy < 0 || (dy === 0 && dx > 0) ? 'top' : 'bottom',
    });
    mark.append(edge);
  });

  function reset() {
    mark.style.removeProperty('--pitch');
    mark.style.removeProperty('--yaw');
  }

  brand.addEventListener('pointermove', (event) => {
    if (
      event.pointerType === 'touch' ||
      reduced.matches ||
      document.documentElement.classList.contains('reduce')
    )
      return;
    // Measure the link so the tilting letter never shifts its own hit area.
    const rect = brand.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    mark.style.setProperty('--pitch', 6 + (0.5 - y) * 46 + 'deg');
    mark.style.setProperty('--yaw', (x - 0.5) * 76 + 'deg');
  });
  brand.addEventListener('pointerleave', reset);
  brand.addEventListener('pointercancel', reset);
})();
