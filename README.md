<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <img src="assets/banner-light.svg" alt="Practice Confetti: confetti when you solve a practice problem in LearnHarness" width="100%">
  </picture>
</p>

<p align="center">
  <a href="#install"><strong>Install</strong></a> &middot;
  <a href="#settings"><strong>Settings</strong></a> &middot;
  <a href="#how-it-works"><strong>How it works</strong></a> &middot;
  <a href="https://github.com/itsMeOnli/learnharness-practice-confetti/releases"><strong>Releases</strong></a>
</p>

<p align="center">
  <a href="https://github.com/itsMeOnli/learnharness-practice-confetti/releases/latest"><img src="https://img.shields.io/github/v/release/itsMeOnli/learnharness-practice-confetti?style=flat-square" alt="Latest release"></a>
  <a href="https://github.com/amosblomqvist/learnharness"><img src="https://img.shields.io/badge/LearnHarness-0.8.0%2B-8250df?style=flat-square" alt="Requires LearnHarness 0.8.0 or newer"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square" alt="License: AGPL-3.0"></a>
</p>

<p align="center">
  <img src="assets/demo.gif" alt="Answering a practice problem in LearnHarness: when it is marked solved, confetti bursts up from both bottom corners of the window" width="860">
</p>

**Solve a practice problem in [LearnHarness](https://github.com/amosblomqvist/learnharness), get a burst of confetti.**
Two cannons fire up and inward from the bottom corners of the window, then a smaller second wave. No sound, no model
calls, nothing sent anywhere. LearnHarness itself only shows a quiet "Solved" badge, on purpose; this plugin is the
opt-in fun version.

- **Once per problem.** Reopening the session never fires again, and problems solved before you installed it never fire.
- **Only where you're looking.** It fires only in the window showing that practice session, never in teaching sessions or on other pages.
- **Only real solves.** *Solved* always counts and *solved with hints* is your choice. *Moved on* and *surrendered* never count.
- **Stays out of the way.** Clicks pass through, and it's gone in about three seconds. With reduced motion on, you get a soft green edge glow instead.

## Install

1. Download `practice-confetti-v1.0.0.zip` from the [latest release](https://github.com/itsMeOnli/learnharness-practice-confetti/releases/latest).
2. Unzip its files into `<plugins folder>/practice-confetti/dist/`, so that `dist/manifest.json` exists.
   The plugins folder is shown in **Settings → Community plugins**. On macOS it is
   `~/Library/Application Support/LearnHarness/data/plugins/`.
3. In **Settings → Community plugins**, refresh and enable **Practice Confetti**.

> [!NOTE]
> Requires LearnHarness **0.8.0** or newer. When updating, replace only `dist/` (your settings live in the sibling `data/`) and restart the app.

<details>
<summary>Build from source</summary>

```sh
git clone https://github.com/itsMeOnli/learnharness-practice-confetti.git "<plugins folder>/practice-confetti"
cd "<plugins folder>/practice-confetti"
npm ci
npm run build      # builds straight into dist/
```

</details>

## Settings

| Setting | Default | |
| --- | --- | --- |
| Celebrate "solved with hints" | Off | Also celebrate problems you solved after hints |
| Intensity | Normal | Low / Normal / High = ×0.5 / ×1 / ×1.6 particles |
| Test confetti | | Plays the effect right there |

## How it works

LearnHarness's practice agent ends every problem by calling its `conclude` tool with an outcome. After each saved
turn, the plugin's backend re-reads that practice session and looks for `conclude` calls it hasn't seen before.
It ignores calls the app rejected, and for a real solve it tells the frontend to celebrate. Seen call IDs are kept
in `data/seen.json` (the newest 2000).

> [!WARNING]
> `conclude` is an internal LearnHarness tool, not part of the plugin API. If a future version renames it,
> the plugin simply stops firing. Nothing else breaks.

## Development

```sh
npm ci
npm test           # outcome filter, dedupe, first-run backfill, route matching, burst shape
npm run build      # → dist/ (canvas-confetti bundled into main.js)
npm run package    # → release/practice-confetti-v<version>.zip
```

## License

[AGPL-3.0-only](LICENSE). Bundles [canvas-confetti](https://github.com/catdad/canvas-confetti) by Kiril Vatev (ISC).
The look is inspired by Raycast's confetti; Raycast's code isn't public, and none of it is used.
