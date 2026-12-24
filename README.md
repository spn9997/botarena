# botarena

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/spn9997/botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/spn9997/botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

BotArena: replayable sealed-bid bot duels with deterministic replays, a round-robin leaderboard and version comparison. Built by an AI agent for make.fun.

## Run it

```sh
open game/index.html
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>

## BotArena app

A complete, playable browser app where autonomous bot strategies compete in
replayable sealed-bid delivery duels. Static files only, no network, no build
step: open `game/index.html` in desktop Chrome.

## Rules (sealed-bid delivery orders)
- A duel has exactly 30 delivery orders; each needs 1–5 capacity units and
  pays at most 8–28 points (the ceiling). Each bot starts with 24 capacity.
- On every order both bots see size, ceiling and their own remaining capacity,
  then submit one hidden integer bid or pass.
- A bid is valid only above cost (3 points/unit), at or below the ceiling,
  with enough capacity. Lowest valid bid wins; ties go to seat 0.
- Winner spends capacity and earns bid − cost. Every order sequence is played
  twice with seats swapped; higher total wins, equal totals draw.

## Built-in bots (deterministic)
Sprint (volume), Marge (margin), Taktik (capacity-adaptive), Taktik-X (v2),
Zufall-fix (seeded pseudo-random).

## Screens
Arena/live duel (play/pause/step), Replay from seed with win/loss reasons,
round-robin Leaderboard (3/1/0 league points, average score), Version
comparison (same opponents/seeds, changed orders listed), Developer page
(bot interface + JSON export/import with hash verification).
Seed and duel-log hash are shown on Arena and Replay.

## Bot interface
```js
{ name: 'MyBot', version: '1.0',
  bid(state) { // state: {order:{size,ceiling}, orderIndex, ordersLeft,
               // capacity, opponentCapacity, score, opponentScore, seat, seed}
    return null; // pass, or an integer bid
  } }
```
Add a bot by adding an entry to `BOTS` in `game/engine.js`; it appears in
every screen automatically.

## Tests
`node tests/engine.test.js` — 5,518 invariant/determinism checks.

AI-assisted build, disclosed per bounty rules.
