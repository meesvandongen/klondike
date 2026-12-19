# Solitaire Suite

Six classic card games — **Klondike**, **FreeCell**, **Spider** (1-suit), **TriPeaks**, **Pyramid** and **Hearts** — built with [Lynxtron](https://lynxjs.org/lynxtron/) on desktop and SolidJS on the web. The desktop games share an illustrated alpine deck and a twilight mountain table. The web edition retains its classic felt theme.

Each variant ships as its own executable (Klondike.exe / FreeCell.app / etc.) with its own icon and identifier, and the whole suite is also published as a single static web bundle.

## Web variants

| Variant   | Mechanic           | Notes                                                   |
|-----------|--------------------|---------------------------------------------------------|
| Klondike  | Drag, click-to-act | Guaranteed-winnable deals via built-in solver           |
| FreeCell  | Drag, click-to-act | 4 free cells, near-100% solvable random deals           |
| Spider    | Drag, click-to-act | 1-suit (8 sequences of Spades), stock deals 10 at once  |
| TriPeaks  | Click only         | Chain consecutive ranks (A↔K wraps) for bonus points    |
| Pyramid   | Click only         | Pair cards summing to 13; 3 stock recycles              |
| Hearts    | Click only         | Trick-taking against 3 AI opponents; avoid hearts + Q♠  |

## Shared base

The web frontend lives under `src/`. A `src/shared/` directory provides the reusable infrastructure used by every variant:

- `deck.ts`        — suits, ranks, glyphs, deck builder
- `Card.tsx`       — Solid card component + SVG face-card art
- `drag.ts`        — pointer-capture-based drag/drop manager (used by drag-based games)
- `Modal.tsx`      — Vista-style dialog
- `menu.ts`        — web menu action dispatch
- `hotkeys.ts`     — `F2`, `Ctrl/Cmd+Z`, `H`, `Ctrl/Cmd+A` mapping + Escape/Enter modal handling
- `stats.ts`       — per-game localStorage stats
- `Status.tsx`     — status-bar (score / time / moves)
- `Overlay.tsx`    — "dealing…" overlay
- `styles.css`     — shared Vista board / card / modal / status styling
- `utils.ts`       — `formatTime`, `cssVarPx`, `shuffle`, `clone`

Each variant directory (`src/<game>/`) contains only the game-specific bits:

- `game.ts`  — rules engine (state, moves, win, undo, hint, auto-complete)
- `solver.ts` — *Klondike only*, used for winnable-deal verification
- `ai.ts` — *Hearts only*, passing + play heuristics for the bots
- `main.tsx` — wires rendering, drag/click, dialogs and menu to the engine
- `index.html`, `styles.css` — board layout overrides

## Native desktop

The Lynxtron main process opens a LynxWindow with a ReactLynx bundle. The desktop
renderer uses Lynx views and text directly. Each game shares its TypeScript
rules with the web client. No browser, web server or WebView is needed.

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

Set `GAME` to klondike (default), freecell, spider, tripeaks, pyramid or hearts.
In PowerShell use `$env:GAME = "spider"` before running the command.
The bundle goes to `desktop/build` and packaged artifacts to `desktop/release`.
The build generates electron-builder.yml for Lynxtron Builder.

Select a card and then its destination. Select the same card again to try an
automatic move. In Pyramid select pairs totaling 13 or single kings. In TriPeaks
select an exposed card adjacent in rank to the waste. In Hearts select three
cards to pass and play one legal card per trick.

The desktop interface uses default game settings and click controls. Dragging,
keyboard shortcuts, statistics and the options dialogs remain web features.

Run `pnpm run dev` for the web client.

## Building the web bundle

```bash
pnpm run build
```

Writes a static site to `dist/` — open `dist/index.html` for the
landing page, or any `dist/<game>/index.html` directly.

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

The two desktop hosts share the layout in `desktop/board.js`. Coordinates use
a 900 × 700 design grid. The game scales uniformly to keep cards proportional.

## CI

GitHub Actions builds each game on macOS and Windows and uploads app ZIPs
and NSIS installers. Tags starting with v publish the desktop artifacts.
A separate Linux job checks and builds the web client.
