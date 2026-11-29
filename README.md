# Canyon Crossing: Bridge the Gap, Drive the Rover

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/putri43/best-physics-sandbox-game-20261129-0300-run-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/putri43/best-physics-sandbox-game-20261129-0300-run-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![physics](https://img.shields.io/badge/physics-matter--js%200.20.0-green)](https://brm.io/matter-js/)
[![license](https://img.shields.io/badge/license-MIT-lightgrey)](LICENSE)

A physics sandbox game for the make.fun best-physics-sandbox-game bounty.
Build a bridge of wooden beams and steel cables across a canyon, then drive
a rover — with a loose cargo crate on its bed — to the green flag on the far
cliff. A weak bridge bends, creaks and collapses under the rover; cable it,
truss it, or rebuild it. Bombs and earthquakes demolish.

## How to play

1. **Build** — drag from a peg to place beams (10 material) and hang cables
   from the high pegs (5 material). 100 material per run.
2. **Drive** — press SPACE or the DRIVE button, then steer with ◀ ▶.
   Score = cargo safe (500) + material saved + speed bonus.
3. **Demolish** — plant bombs (5) or trigger a quake (Q) to bring it all down.

Keys: 1 beam, 2 cable, 3 erase, 4 rover, 5 bomb, Q quake, R reset,
SPACE drive/build, ◀ ▶ gas/brake, ENTER start.

## Play it

Serve `game/` with any static server and open `index.html` in desktop
Chrome. No network requests, no build step. Physics by the vendored
matter-js 0.20.0 (`game/vendor/matter.min.js`); all game code is fresh,
written for this entry in `game/src/`.
