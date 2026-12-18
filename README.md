# Lantern Ledger

[![make.fun bounty: Make the best card game](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/makaloni6/card-game-makefun/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/makaloni6/card-game-makefun/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A harbor-night card duel for the desktop browser. Play cards by lighting lanterns, chain the same
suit, climb runs of values, and read your rival's intent before they move. Beat three rivals in a
row — Marro the Brine Pilot, Odile the Lockkeeper and Vesk the Ash Abbess — and add a card to your
deck after every win.

![The duel table](screenshots/1-table.jpg)

## How it plays

- **Lanterns**: 3 on turn 1, one more each turn (up to 6). Each card costs 0–4 lanterns. Cards you
  don't play stay in your hand.
- **Four suits**, each with its own colour and shape: Ember (fire drop — strikes and burn), Tide
  (wave — block and undertow), Thorn (briar — hits and thorns), Star (star — healing, lens, spark).
- **Chain**: play the same suit in a row for +1, +2, +3…
- **Run**: play a card worth exactly one more than the last for +2. Chains and runs stack.
- **Intent**: the rival chooses its cards before you move and shows the total (attack, block,
  burn, undertow, heal). It always plays exactly that — block it, weaken it, or strike first.
- **Ladder**: three rivals with different tempers and decks; win to pick 1 of 3 reward cards.
  Difficulty: Casual, Standard, Expert. Progress is saved in localStorage when available.

Keys: `1`–`5` select (press again to play), `←` `→` move, `Enter` play, `E` end turn, `Esc`
clear, `H` how to play, `M` sound. Everything works with the mouse too.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome. No build step and no network requests: the game is
plain HTML, CSS and ES modules under `game/`, cards and art are drawn with SVG and CSS, and every
sound is synthesised with WebAudio.

## Layout

| Path | Job |
| --- | --- |
| `game/src/rules/` | Pure rules: decks, card resolution and combos, turn flow, rewards |
| `game/src/ai/` | The rivals, how they plan and show their intent, and the autopilot used by tests and screenshots |
| `game/src/cards/` | Card catalog, suit shapes, effect icons |
| `game/src/ui/` | Table, title, result and help screens, motion effects, input |
| `game/src/audio/`, `game/src/save/` | WebAudio synth, saved progress |
| `game/src/shots/scenes.js` | `?shot=table\|title\|victory\|defeat` scenes, played forward from fixed seeds |
| `tests/rules.test.mjs` | `node --test tests/rules.test.mjs`: combo numbers, intent = action, balance |
| `tools/capture.mjs` | Drives Chrome over DevTools: `play` plays a ladder with key presses, `shots` takes the screenshots |
| `main.ts` | Hands the entry in: copies `game/` and `screenshots/`, writes `dossier.json` |

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed (see `LICENSE`).
