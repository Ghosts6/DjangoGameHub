// Offline only. Nothing from this benchmark is bundled into GameHub.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

async function benchmark({ source, bytes }) {
  const binary = Uint8Array.from(bytes);
  const start = performance.now();
  const module = await WebAssembly.compile(binary);
  if (WebAssembly.Module.imports(module).length) throw Error('Unexpected host import');
  const wasm = new WebAssembly.Instance(module).exports;
  const capacity = 63 * 2;
  const ptr = wasm.blood_alloc(capacity * 8, 16);
  if (!ptr) throw Error('Allocation failed');
  const coords = new Float64Array(wasm.memory.buffer, ptr, capacity);
  const setupMs = performance.now() - start;

  function sync(bricks) {
    if (bricks.length > capacity / 2) throw Error('Board exceeds buffer');
    for (let i = 0; i < bricks.length; i++) {
      coords[i * 2] = bricks[i].x;
      coords[i * 2 + 1] = bricks[i].y;
    }
  }
  function lookup(ball, length) {
    return wasm.first_hit(ptr, length * 2, ball.x, ball.y);
  }

  // Read the actual JS implementation, retaining the existing physics and game state.
  function part(from, to) {
    const a = source.indexOf(from);
    const b = source.indexOf(to, a);
    if (a < 0 || b < 0) throw Error('Neon Breaker changed. Review the harness.');
    return source.slice(a, b);
  }
  const engine =
    part('const colors =', 'function aim(') + part('function strike(', 'function box(');
  const search = part('const i = bricks.findIndex(', 'if (i < 0)');
  const original = new Function('bricks', 'ball', 'const radius = 8;' + search + 'return i;');
  const board = Array.from({ length: 63 }, (_, i) => ({
    x: 17 + (i % 9) * 68,
    y: 32 + Math.floor(i / 9) * 30,
  }));
  let checked = 0;
  function verify(bricks, ball) {
    const actual = lookup(ball, bricks.length);
    if (original(bricks, ball) !== actual) throw Error('Hit mismatch at ' + JSON.stringify(ball));
    checked++;
    return actual;
  }
  for (const bricks of [[], board, board.filter((_, i) => i % 3)]) {
    sync(bricks);
    for (const b of board) {
      for (const dx of [-8, -7.999, 0, 69.999, 70])
        for (const dy of [-8, -7.999, 0, 30.999, 31]) verify(bricks, { x: b.x + dx, y: b.y + dy });
    }
  }

  // The adapter copies only when a level starts or a brick disappears.
  function runner(mode) {
    let body = engine;
    if (mode !== 'js') {
      body = body
        .replace(search, 'const i = lookup(ball, bricks.length);\n')
        .replace('    launch();', '    sync(bricks); launch();')
        .replace('bricks.splice(i, 1);', 'bricks.splice(i, 1); sync(bricks);');
    }
    // Only executable input is the local, version-controlled Neon Breaker source.
    return new Function(
      'lookup',
      'sync',
      `
      const points = {}, window = {};
      let done = false;
      function showResult() { done = true; }
      ${body}
      return function run(ticks, stress, repeats) {
        let checksum = 0;
        for(let round=0;round<repeats;round++){
          done=false; score=hits=0; lives=3; level=stress?4:1;
          paddle=250+round%141;
          build();
          if(stress){
            laser=7;
            balls=[-.7,-.4,.1,.4,.7].map(k=>({
              x:paddle, y:floor-14, dx:k*speed(), dy:-Math.sqrt(1-k*k)*speed()
            }));
          }
          for(let tick=0;tick<ticks;tick++){
            if(done) throw Error('Unexpected early finish');
            if(tick%4===0) paddle=balls[0].x+((tick+round)%61)-30;
            step(1/120);
          }
          checksum += score+hits+level+bricks.length+balls.length;
        }
        return checksum;
      }
    `,
    )(
      mode === 'verify' ? (ball) => verify(current, ball) : lookup,
      mode === 'verify' ? remember : sync,
    );
  }
  let current;
  function remember(bricks) {
    current = bricks;
    sync(bricks);
  }
  const js = runner('js'),
    blood = runner('wasm'),
    check = runner('verify');
  const results = [];
  for (const [label, ticks, stress, repeats] of [
    ['Opening', 180, false, 800],
    ['Extended play', 2400, false, 60],
    ['Multiball + laser', 240, true, 600],
  ]) {
    const before = checked;
    const expected = js(ticks, stress, repeats);
    if (check(ticks, stress, repeats) !== expected) throw Error('Replay mismatch');
    const samples = [[], []];
    for (let n = 0; n < 20; n++) {
      for (const index of n % 2 ? [1, 0] : [0, 1]) {
        const run = index ? blood : js;
        const t = performance.now();
        const result = run(ticks, stress, repeats);
        const ms = performance.now() - t;
        if (result !== expected) throw Error('Checksum mismatch');
        if (n >= 4) samples[index].push(ms);
      }
    }
    const stats = samples.map((values) => {
      values.sort((a, b) => a - b);
      const median = (values[7] + values[8]) / 2;
      return {
        medianMs: median,
        usPerStep: (1000 * median) / (ticks * repeats),
        range: [values[0], values[15]],
      };
    });
    results.push({ label, queries: checked - before, js: stats[0], blood: stats[1] });
  }
  wasm.blood_free(ptr, capacity * 8, 16);
  return { bytes: bytes.length, setupMs, checked, results };
}

(async () => {
  const source = fs.readFileSync(
    path.resolve(__dirname, '../../game/game/Static/js/neon.js'),
    'utf8',
  );
  const bytes = Array.from(fs.readFileSync(process.argv[2]));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const page = await browser.newPage();
    console.log(
      browser.version(),
      JSON.stringify(await page.evaluate(benchmark, { source, bytes }), null, 2),
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
