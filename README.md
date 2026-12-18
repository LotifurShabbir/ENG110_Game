# The Unseen Atlas · অদৃশ্য মানচিত্র

An interactive watercolor storybook across five literary realms, built for an English multimedia project.
It uses only vanilla HTML, CSS and ES modules, with Canvas 2D, SVG and Web Audio. There are no frameworks, no build step, and no image or audio files: every illustration and sound is generated in code. Only the Google Fonts stylesheet is loaded from outside.

| Chapter | Realm | Texts | Virtue |
| --- | --- | --- | --- |
| I | Asteroid B 612 | *The Little Prince* | Care |
| II | Joradighi Field | *Birpurush* · *Baburam Shapure* | True Courage |
| III | Paradise Labyrinth | *The Blazing World* · *Khichuri* | Insight |
| IV | Kitchen of Memories | *Chickpea to Cook* · *The Settler’s Cookbook* | Transformation |
| V | The Midnight Supper | *Inviting a Friend to Supper* · *Song of Myself* | Connection |

## Run it locally

The game uses ES modules, so browsers will not load it from `file://`. Serve the folder over HTTP instead:

```bash
cd ENG110_Game
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Any static server works. For example, `npx serve .` does the same job.

## Deploy

The site is just static files: `index.html`, `styles/` and `js/`.

### Vercel

1. Push the folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import that repository.
3. Set **Framework Preset** to **Other**. Leave **Build Command** empty, and set **Output Directory** to `.` (the repository root).
4. Deploy.

Or deploy from the command line inside the folder with `npx vercel` and accept the defaults. Run `npx vercel --prod` to publish.

### GitHub Pages

1. Push the folder to a GitHub repository, with `index.html` at the root.
2. Go to **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, then pick `main` and `/ (root)`.
3. The site appears at `https://<user>.github.io/<repository>/` after a minute or so.

All paths are relative, so the game works from a repository sub-path without changes.

## Playing

- **Atlas:** click a star to enter a realm. Each chapter ends by collecting a virtue and unlocking its page in the Reflective Codex (key **J**).
- **Demo Mode:** the **Unlock All (Demo Mode)** switch opens every realm and Codex page, which is handy for presentations.
- **Real stakes:** every chapter can be lost. If you fail, the **Chapter Failed** card offers an instant **Retry Chapter** or a return to the Atlas.
  - **Chapter I:** the baobabs crack the planet 5 times, or the rose loses all 4 petals.
  - **Chapter II:** three dacoits reach Mother’s palanquin. If you struck the snake, a single breach in the final wave is enough.
  - **Chapter III:** you lose all 3 hearts of focus to magnified fleas. Two runes, visible only through the telescope, unseal the pedestals: the Fire-rune in the south-west nook and the Star-rune beside the east sea-bridge, behind a wall that only exists while the lens is up.
  - **Chapter IV:** the pot boils over after 3 mistakes. In the kitchen, 3 wrong pans burn a dish and it starts again.
  - **Chapter V:** you wrongly dismiss 2 friends, the Moderation needle crosses the red line, or the 25-second feast runs out.
- **Finale:** finishing Chapter V shows a **Personal Reflection Card** built from your own saved choices. Reopen it any time from the Atlas’s virtue tray.
- **Saving:** progress lives in your browser’s `localStorage` under the key `unseen-atlas:v1`. Clear site data to start over.
- **Desktop only:** on phones, touch-only tablets, or any window narrower than 900 px, a parchment notice ("Best Played on PC or Laptop") covers the game and pauses it. Widening the window removes it and the game continues.
- **Sound:** press **M**. **Esc** returns to the Atlas from any chapter.

## Project layout

```
index.html          page shell, HUD, control strip
styles/main.css     paper / watercolor UI, modals, Codex, per-level DOM
js/main.js          boot, state, game loop, scene router, retry
js/ui.js            HUD, control strip, briefing, complete / failed cards, reflection card
js/art.js           palette, watercolor washes, ink strokes, shared characters
js/audio.js         Web Audio synth: ambiences and sound effects
js/codex.js         the Reflective Codex (quotes, themes, “Your Journey” notes)
js/hub.js           intro ledger and the constellation Atlas
js/levels/base.js   shared level scaffolding: timers, banners, touch pads, fail / complete
js/levels/level1-5.js  the five realms
```
# ENG110_Game
