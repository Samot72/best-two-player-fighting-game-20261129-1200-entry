[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Samot72/best-two-player-fighting-game-20261129-1200-entry/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Samot72/best-two-player-fighting-game-20261129-1200-entry/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

# Sawah Duel — Raka vs Kirana

A two-player fighting game on one screen, set in a Javanese village arena
at dusk: rice terraces, a volcano on the horizon, torches around a dirt
ring. **Raka**, the ember brawler, faces **Kirana**, the storm dancer, in
a best-of-three duel. Read your opponent, space your kicks, build meter
and spend it on a jurus wave — first to two rounds takes the match.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) or open `game/index.html` in desktop Chrome. No
network requests, no libraries — plain Canvas 2D and WebAudio, all in code.

| Player 1 — Raka | Action | Player 2 — Kirana |
| --- | --- | --- |
| A / D | Move | ← / → |
| W | Jump | ↑ |
| S (hold) | Crouch / block | ↓ (hold) |
| Hold away from foe | Block | Hold away from foe |
| F | Jab — fast, short reach | K |
| G | Kick — long reach, slower | L |
| H | Sweep — knockdown | ; |
| J | Jurus wave — projectile, costs 50 meter | ' |

Space / Enter / click: start the match, restart after it ends. P: pause.

## Moves and rules

- **Jab** (5 dmg): 4-frame startup, shortest reach, safest poke.
- **Kick** (8 dmg): the spacing tool — longest normal reach, slower to
  recover, whiff it and you are open.
- **Sweep** (7 dmg): low, knocks the opponent down; slow to start.
- **Air kick** (7 dmg): press Kick while jumping.
- **Jurus wave** (12 dmg): a travelling energy wave, full-screen reach,
  costs 50 meter. Meter builds when you land hits (+10) and when you
  take them (+5). Blocked jurus still chips 2.
- **Block**: hold away from your opponent. Blocks stop all damage except
  1 chip; sweeps cannot be blocked low — jump them or space them out.
- Rounds last 60 seconds. A KO, or the higher health when time runs out,
  takes the round. First to 2 rounds wins the match.

## Feel

Hitstop freezes the action on every clean hit, heavy hits shake the
screen, sparks burst and damage numbers float up, and a KO gong ends the
round with the winner's pose. Synthesised sound throughout — punch thuds,
block clinks, the jurus whoosh and the KO gong (WebAudio, no audio files).

## Layout

- `game/index.html` — the page; `game/src/` — the game, one job per file:
  `config.js` (tuning), `random.js` (seeded RNG), `fighter.js` (fighter
  state machine + moves), `world.js` (match rules, rounds, hits, meter),
  `render.js` (stage, fighters, HUD, effects), `input.js` (keyboard),
  `audio.js` (WebAudio SFX), `shots.js` (screenshot staging),
  `main.js` (boot + loop).
- `main.ts` — hands the game in (copies `game/` + `screenshots/` and
  writes `dossier.json` with the vendored make.fun library).
- `screenshots/` — four real renders of the game's own code: title,
  mid-fight kick, jurus wave, and the KO round end.
- `vendor/makefun-game.ts` — copied from the competition kit, unchanged.

## License

MIT — see `LICENSE`.
