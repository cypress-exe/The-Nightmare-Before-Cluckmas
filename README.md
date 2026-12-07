# The Nightmare Before Cluckmas

A story-driven browser game about a chicken family whose Cluckmas Eve photo is interrupted when a
portal opens in the sky and jellyfish drones carry off Jane, the family's youngest (an egg). You play as Dad,
who follows Mum through the portal into **Jellyfish Central**, a dark lair lit only by torches. He has a
jetpack with very little fuel left and has to get his family back before Christmas. There is more
than one ending.

**Play it now at [cluckmas.club](https://cluckmas.club/).**

The story, music, sound effects, art and sprites were all made by people. Every character and
background was drawn by hand in MS Paint.

## Built with

| Tool | Used for |
|---|---|
| [Phaser 3](https://phaser.io/) (3.80) | Game engine: scenes, rendering, input, audio, tweens |
| [Vite](https://vitejs.dev/) (5.x) | Dev server with hot reload, and production builds |
| Plain JavaScript (ES modules) | All game code. There is no TypeScript. |

## Running it locally

### Prerequisites

- [Node.js](https://nodejs.org/) **18 or newer** (includes npm)
- Git
- A modern desktop browser. The game uses the keyboard, so it is not designed for mobile.

### Steps

```powershell
git clone https://github.com/cypress-exe/The-Nightmare-Before-Cluckmas.git
cd The-Nightmare-Before-Cluckmas
npm install
npm run dev
```

Vite prints a local URL, usually **http://localhost:5173**. Open it in your browser. The page reloads
by itself when you save changes under `src/`.

### npm scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the Vite dev server with hot reload |
| `npm run build` | Builds a production bundle into `dist/` |
| `npm run preview` | Serves the built `dist/` folder locally, to check a build before deploying |
| `npm test` | Runs the unit tests in `tests/` |

`vite.config.js` sets `base: "./"`, so the contents of `dist/` can be served from any folder on any
static web host.

## How to play

| Key | Action |
|---|---|
| `←` `→` / `A` `D` | Walk |
| `E` / `Enter` | Interact when a prompt appears (`Space` also works outside Jellyfish Central) |
| `W` / `↑` | Jump, or climb up a ladder (in Jellyfish Central) |
| `S` / `↓` | Climb down a ladder |
| `Space` (hold) | Fire the jetpack (in Jellyfish Central) |
| `F` | Toggle fullscreen (`Esc` exits) |

### Jumping to a scene (for development)

The number keys jump straight to a story scene, so you can test a scene without playing through
everything before it:

## Updating the art

The art is drawn in layers and saved as `.paint` files in `art-source/`. The game loads the PNGs and
JSON exported from them into `public/assets/`. Those exports are committed, so **you only need this
step if you change the art.**

```powershell
pip install pillow
python tools/export_paint.py                          # export everything
python tools/export_paint.py Jellyfish_Central Dad    # export only these files
```

When you add a layer in the paint app, also add its name to the layer lists at the top of
`tools/export_paint.py`, in layer order. The comments in that file explain how characters, items,
portals, scenes and large tiled scenes are exported.

## Credits

| Who | Role |
|---|---|
| Dirk Thayer | Programming |
| Caleigh Catanese | Art |
| Dylan Lavante | Story · Music |
| Thomas Crutcher | DevOps · Music |
