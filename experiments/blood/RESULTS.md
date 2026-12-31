# Neon Breaker collision experiment

**Decision — keep JavaScript.** The measured improvement is too small to justify
a second toolchain and a second copy of the brick positions. The experiment
is outside Django's static directories. The game continues to use its original
JavaScript even when Blood or WebAssembly is unavailable.

## Scope

Only the first overlapping brick lookup in `strike` was ported. The input is
a list of up to 63 brick origins in board order plus a projectile position.
The module returns an index or −1. Strict edge comparisons, the 8-unit radius
and the 62 × 23 brick size match `neon.js` at commit `e806ed3`.

The browser harness uses the local game source to construct two physics loops
in a blank page. It checks for zero Wasm imports. The Blood variant mirrors
brick coordinates into a preallocated buffer after level creation and after
each removal. The timed samples include these updates, all cross-language
calls, the rest of the physics, resets and synthetic paddle control. Rendering,
audio, network traffic and real input are excluded. The test uses no account,
server, persistent browser state or game credentials.

## Results

Headless Chromium 161.0.8219.4, Linux x86-64. Three fresh browser processes.
Each process ran four warm-ups and 16 measured samples per variant per scenario,
alternating order. Each sample ran 144,000 fixed 1/120-second simulation steps.
Numbers below are medians of the three process medians in milliseconds per
sample. Savings are microseconds per step.

| Scenario | JavaScript | Blood/Wasm | Time reduction | Saved per step |
| --- | ---: | ---: | ---: | ---: |
| Opening, 800 × 180 steps | 14.60 | 13.45 | 7.9% | 0.008 µs |
| Extended play, 60 × 2,400 steps | 22.30 | 16.75 | 24.9% | 0.039 µs |
| Five balls and laser, 600 × 240 steps | 96.55 | 54.75 | 43.3% | 0.290 µs |

Even the stress case saves about 0.00058 ms for two steps in a 60 Hz frame.
These are physics timings, not measured frame rates. The stress state is
deliberately seeded. The paddle follows the first ball every four steps.

Each process checked 4,725 boundary and sparse-board cases plus 1,267,419
lookups during deterministic replays. All indices matched. All timed samples
matched the reference checksum. The Wasm file was 4,192 bytes (1,791 bytes
with gzip). In-memory compilation, instantiation and buffer setup took
0.4–0.7 ms before the first call. Other engines and mobile hardware were not
tested.

## Reproduce locally

Use Blood v0.0.28 (compiler de7e0ab5), Clang 18.1.3 and wasm-ld 18.1.3.
The Linux x86-64 release archive was verified against its published SHA-256
`6722f48ec0407017595c0539682077132385607710f1657e3766884a6483365b`.
Set `BLOOD_CC` and `BLOOD_WASM_LD` if the tools have versioned names.
The build script checks the compiler version and runs the Blood test first.

Use Node 20.19.6 with Playwright available to Node (tested with
`1.66.0-alpha-2026-11-18`). Set `CHROMIUM_PATH` for a separate Chromium
executable, or use Playwright's installed Chromium. Run from the repository
root with a trusted checkout. The harness evaluates excerpts of the local
game file. Review the extraction points whenever the game changes.

```sh
out=$(mktemp -d)
sh experiments/blood/build.sh "$out/hit.wasm"
for run in 1 2 3; do
    node experiments/blood/bench.cjs "$out/hit.wasm"
done
```

The benchmark fails on a missing compiler, module, unexpected import, changed
source markers or a result mismatch. It never substitutes JavaScript for a
failed Wasm measurement.
