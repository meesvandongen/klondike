# Solitaire Suite

Six classic card games — **Klondike**, **FreeCell**, **Spider** (1-suit), **TriPeaks**, **Pyramid** and **Hearts** — and **Lettertop**, a Dutch and English word roguelike, built with [Lynxtron](https://lynxjs.org/lynxtron/) on desktop, with the same interface running in the browser through Lynx for Web. All games share an illustrated alpine deck and a twilight mountain table.

Each variant ships as its own executable (Klondike.exe / FreeCell.app / etc.) with its own icon and identifier, and the whole suite is also published as a single static website.

## Games

| Variant   | Mechanic           | Notes                                                   |
|-----------|--------------------|---------------------------------------------------------|
| Klondike  | Drag, click-to-act | Draw 1 or 3; harder levels deal trickier games          |
| FreeCell  | Drag, click-to-act | 4, 2 or 1 free cells                                    |
| Spider    | Drag, click-to-act | 1, 2 or 4 suits                                         |
| TriPeaks  | Click only         | Chain consecutive ranks                                 |
| Pyramid   | Click only         | Pair cards summing to 13                                |
| Hearts    | Click only         | Trick-taking against 3 AI opponents; avoid hearts + Q♠  |

## Winnable deals

Every Klondike, FreeCell, Spider, TriPeaks and Pyramid deal can be won, at
every difficulty. While you play, a background worker tries new shuffles until it can win one,
and keeps three ready for the current setting. A deal counts only after its
solution has been replayed through the game rules. Before one is ready, such
as on the very first start, the game uses a seed from
`src/shared/deals.json`, which was proven the same way, and does not use it
again until the whole list is spent. A winnable deal can still be lost by playing
the wrong moves; Undo steps back. Klondike difficulty follows how hard the
solver had to work, which is only a rough guide to how hard a person finds it.

Hearts hands are random, because winning depends on how the opponents play.

After changing a game's rules or the shuffle, delete `desktop/output/deals` and
run `pnpm run deals` to rebuild the lists. It takes an hour or more.

## Lettertop

Climb a mountain with words. Lay them on an 11×11 board against computer
opponents; your word score is the damage you deal, and theirs costs warmth.

- **Climb**: twelve duels straight up, four per region, the fourth against a boss
  with its own house rule. Warmth carries over from duel to duel.
- **Beyond the summit**: you can keep climbing through three lands that take
  turns, each with its own five animals, look and board squares: Above the Clouds
  (golden squares, +10), the Northern Lights (a whole turn ×1½) and the Hot
  Springs (campfires that warm whoever covers them). Every stretch is tougher.
- **Paths**: a painted map of each region, whose trail forks into a
  gentle and a steep way, around a fixed stop where everyone gets a magic tile. Rewards show all the way to the boss; the next
  two opponents show their health and attack.
- **Amulets**: you set out with one of three, and each boss gives another. The
  rarer the condition, the bigger the reward.
- **Magic tiles and the workbench**: gentle paths give a magic tile or the
  workbench (remove, double or keep a letter); steep paths give two magic tiles,
  on letters you pick. When cold you may take cocoa instead.
- **Opponents**: they take the best play they happen to notice, so short words
  and coloured squares catch their eye. Some are greedy, show off long words or
  shut off the red squares. Now and then a path has a wild board, with the
  coloured squares somewhere else.
- **Word patterns**: the Word Builder charm pays a little extra for common
  endings and beginnings (-er, ge-, be-, -je; in English -er, -ed, re-, un-,
  -ing).
- **Snow**: at the summit it settles on the board, announced a turn ahead, and
  melts after three turns. Nothing can be laid on it.
- **Who starts**: you, except on a steep path and against a boss.
- **Hints**: three per region lay out your strongest word.
- **Modes**: new climb, a daily climb (the same mountain for everyone) and a
  classic duel with a full bag.
- **Nederlands / English**: interface and dictionary, switchable on the title
  screen. The dictionaries are built in, so it plays offline.

Rules live in `src/lettertop/`, the renderer in `desktop/word/`. After changing
a number in the rules, run `pnpm run balance` (bots play the climb and report
win rates and length) and `pnpm run balance -- charms` (what each charm adds).
`scripts/build-words.cjs` compiles the word lists (OpenTaal and SCOWL, see
`desktop/WORDLIST-NOTICES.txt`). The computer only plays familiar words, listed
for Dutch in `desktop/familiar-nl.txt` (see `scripts/familiar-words.py`), and `node scripts/lettertop-art/index.cjs` redraws
the artwork. The typefaces are Baloo 2 and Nunito (SIL OFL, see
`desktop/art/word/FONT-LICENSES.txt`). Run `pnpm run test:words` for its tests. Sound effects are
synthesised in the browser; the desktop builds are silent.

## Layout

- `src/<game>/game.ts` — rules engine (state, moves, win, undo, hint, auto-play).
  Hearts adds `ai.ts`.
- `src/shared/` — card types, deck, shuffle, solvers, winnable deals and hover
  highlight rules.
- `desktop/` — the ReactLynx interface and the Lynxtron host.
- `web/` — the browser host page for that same interface.

## Native desktop

The Lynxtron main process opens a LynxWindow with a ReactLynx bundle. The desktop
renderer uses Lynx views and text directly. No browser, web server or WebView is needed.

On Linux, Lynxtron only runs windowless. The Lynx bundle sends board updates
to a native Tk window and processes its input. Install Python 3, Pillow with ImageTk, and Tk
and the EGL graphics libraries. Use an X11 or XWayland session. On Debian or Ubuntu run
`sudo apt install python3-tk python3-pil.imagetk libegl1 libegl-mesa0 libgles2 libgl1-mesa-dri`.
Run `SOLITAIRE_SMOKE=1 pnpm run desktop` for a headless startup and input test.

Use Node 26 and the pnpm version pinned in package.json via Corepack.

```sh
pnpm install --frozen-lockfile
pnpm run desktop
GAME=freecell pnpm run desktop
GAME=klondike pnpm run desktop:build
```

Set `GAME` to klondike (default), freecell, spider, tripeaks, pyramid, hearts
or lettertop.
In PowerShell use `$env:GAME = "spider"` before running the command.
The bundle goes to `desktop/build` and packaged artifacts to `desktop/release`.
The build generates electron-builder.yml for Lynxtron Builder.

In Klondike, FreeCell and Spider, click for an automatic move or drag a
card or run to its destination. In Pyramid select pairs totaling 13 or single
kings. In TriPeaks select an exposed card adjacent in rank to the waste.
In Hearts select three cards to pass and play one legal card per trick.

Open **Menu** for options, statistics and help. Each game saves its own
settings and records locally. Saving a different difficulty, draw count or
Hearts target deals a new game. Zoom is limited by the available card spacing.

Use F2 to deal, Ctrl+Z to undo, H for a hint where available and F1 for help.
Ctrl+A toggles safe auto-play in Klondike and FreeCell. Ctrl+=, Ctrl+- and
Ctrl+0 adjust or reset card size. Use Command on macOS. Escape closes the
menu without saving. Run `pnpm run test:controls` to check the desktop rules
and drop targets.

## In the browser

```bash
pnpm run build
pnpm run preview
```

`build` compiles the desktop interface for [Lynx for Web](https://lynxjs.org/)
and writes a static site to `dist/`. It has to be served over HTTP; opening the
files directly does not work. `preview` serves it with wrangler. Settings and
records are kept in the browser's local storage. There is no application menu in
the browser; use the on-screen **Menu** and the keyboard shortcuts, some of which
the browser may keep for itself.

### Deploying to Cloudflare

`wrangler.toml` at the repo root configures the site for
**Cloudflare Workers Static Assets**: it points wrangler at
`./dist` and uses default HTML handling (so `/hearts/` resolves to
`/hearts/index.html` without any rewriting).

For a one-off deploy from your machine:

```bash
pnpm install
pnpm run build
pnpm exec wrangler deploy        # or: pnpm run cf:deploy
```

For continuous deployment via Cloudflare's git integration
(*Workers & Pages → Create → Workers → Connect to git*), set:

- **Build command:** `pnpm run build`
- **Deploy command:** `pnpm exec wrangler deploy`
- **Root directory:** *(leave blank — project is at repo root)*

The build pipeline picks up `wrangler.toml` automatically; the
"root directory not found" error in the Cloudflare build log
specifically means that setting is pointed at a path that doesn't
exist in the repo.

## Alpine artwork

The 52 faces, card backs, table, controls, and launcher icons are included in
the repository. Normal builds work offline with the installed dependencies.
To redraw the artwork, install DejaVu Sans and DejaVu Serif, Pillow 9.1+
and Sharp 0.35.5, then run the following from the repository root.

```sh
node scripts/alpine.cjs
python3 scripts/make_icons.py
```

All hosts share the layout in `desktop/board.js`. Coordinates use
a 900 × 700 design grid. The game scales uniformly to keep cards proportional.

## Automatic desktop updates

Every push to main runs the desktop and web checks. GitHub Actions publishes
a release named `v1.3.<workflow run number>` after the checks pass. The
workflow skips publishing superseded revisions. There is no manual tag step.
Run numbers include PR builds, so version numbers may skip.

Install a current [Windows installer or macOS ZIP](https://github.com/meesvandongen/klondike/releases/latest)
once. Builds through v1.3.143 need one manual upgrade to enable native updates.
Packaged apps check GitHub at startup and every 30 minutes. The check sends
no game data and needs no GitHub credentials. A compatible new bundle is
cached for the next launch. An offline launch uses the last working local
copy. Development and smoke runs never poll.

The release job signs the manifest using GitHub Actions OIDC and Sigstore.
The client checks the certificate issuer, exact main workflow identity,
transparency evidence, game, platform, host compatibility and bundle SHA-256.
The verifier uses the public trust roots shipped in the app. A failed trial
restores the previous version. To roll back a release, revert its changes
on main to publish a newer signed build.

For a compatible host, clients download only the game bundle. Changes to
the runtime, host code, verifier, packaging configuration or launcher icon
change the host fingerprint automatically. Windows and macOS then download
the matching installer or ZIP in the background. The signed manifest binds
each package to a game, platform, CPU architecture, release, size and digest.
At next startup the app checks the signature and package again offline before
handing off to the Windows NSIS installer or replacing the macOS app and
relaunching. The app never requests extra privileges to replace a Mac app.
Move the app to a writable Applications folder before using native updates.

A failed native handoff is not retried on every startup. If necessary, install
the latest release manually. The bundle trial rollback described above does
not roll back a completed native installation. Linux builds currently receive
compatible bundle updates only. Run `pnpm run test:updates` for local checks.
