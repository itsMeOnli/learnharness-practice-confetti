# Practice Confetti — LearnHarness plugin

A burst of confetti when you solve a practice problem in [LearnHarness](https://github.com/amosblomqvist/learnharness).
It's an opt-in bit of fun: LearnHarness itself only shows a quiet "Solved" badge, and that's on purpose.
Install this plugin if you want more.

## What it does

- The confetti fires from the two bottom corners of the window, angled up and inward, followed by a smaller
  second wave. The colours are bright and the same in light and dark themes. There is no sound.
- **Once per problem.** Reopening or reloading the session never fires it again. Problems you solved before
  installing the plugin (or while it was off) never fire.
- **Only when you're looking.** It fires only in a window that is showing that practice session. It never
  fires in teaching sessions, on another page, or in a hidden window.
- **Solved** always celebrates. **Solved with hints** celebrates only if you turn that on. **Moved on**,
  **surrendered** and **dismissed** never do.
- **Reduced motion:** if your system asks for reduced motion, you get a brief soft green glow at the edge of
  the window instead of confetti.
- The confetti never blocks clicks and is removed after a few seconds.

## Install

Requires LearnHarness **0.8.0** or newer.

**From a release (no build):** download `practice-confetti-v1.0.0.zip` from
[Releases](https://github.com/itsmeonli/learnharness-practice-confetti/releases). Unzip the files into
`<plugins folder>/practice-confetti/dist/` so that `dist/manifest.json` exists. Then refresh
**Settings → Community plugins** and enable **Practice Confetti**.

**From source:**

```sh
git clone https://github.com/itsmeonli/learnharness-practice-confetti.git "<plugins folder>/practice-confetti"
cd "<plugins folder>/practice-confetti"
npm ci
npm run build
```

Restart LearnHarness after updating code that is already loaded.

## Settings

| Setting | Default |
| --- | --- |
| Celebrate "solved with hints" | Off |
| Intensity (low / normal / high = ×0.5 / ×1 / ×1.6 particles) | Normal |
| Test confetti | Plays the effect right there |

## How it works, and a caveat

LearnHarness's practice agent ends each problem by calling an internal tool named `conclude`, with an
outcome. After each turn is saved, the plugin's backend re-reads that practice session, looks for
`conclude` calls it hasn't seen, and tells the frontend to celebrate. A call the app rejected doesn't count.
Seen call IDs are kept in `data/seen.json` (the newest 2000).

`conclude` is **internal to LearnHarness**, not part of the plugin API. If a future version renames it or
changes how it's saved, this plugin will simply stop firing. It won't break anything.

No model calls, no network access. The plugin reads your practice sessions locally and stores only call IDs
and its two settings.

## Development

```sh
npm ci
npm test          # node --test: outcome filter, dedupe, first-run backfill, route matching, burst shape
npm run build     # → dist/ (canvas-confetti is bundled into main.js)
npm run package   # → release/practice-confetti-v<version>.zip
```

## Licence

AGPL-3.0-only. See [LICENSE](LICENSE).

Bundles [canvas-confetti](https://github.com/catdad/canvas-confetti) 1.9.4 by Kiril Vatev (ISC licence).
The "Raycast-style" look is inspired by Raycast's confetti. Raycast's code isn't public, so none of it is used.
