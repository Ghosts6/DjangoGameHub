(() => {
  const brand = document.querySelector('.brand');
  const mark = brand?.querySelector('.brand-mark');
  if (!mark) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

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
    mark.style.setProperty('--pitch', (0.5 - y) * 40 + 'deg');
    mark.style.setProperty('--yaw', (x - 0.5) * 60 + 'deg');
  });
  brand.addEventListener('pointerleave', reset);
  brand.addEventListener('pointercancel', reset);
})();
