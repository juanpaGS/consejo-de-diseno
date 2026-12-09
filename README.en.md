# Consejo de Diseño — a design council

[Español](README.md) · **English**

[![CI](https://github.com/juanpaGS/consejo-de-diseno/actions/workflows/ci.yml/badge.svg)](https://github.com/juanpaGS/consejo-de-diseno/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/demo-live-ff3d00.svg)](https://juanpags.github.io/consejo-de-diseno/laboratorio/?demo=brujula)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)
![W3C DTCG tokens](https://img.shields.io/badge/tokens-W3C%20DTCG-6b4fbb.svg)

**A council of AI designer agents, each with a distinct artistic voice, that debate each other and
hand you several authored design proposals — with motion, scene transitions and
micro-interactions — for any website, app or software.** Backed by an open, searchable atlas of
design concepts.

> **Native in Spanish, on purpose.** The agents, the knowledge base and the lab speak Spanish:
> there are very few serious open-source design tools in Spanish. Every knowledge entry also has an
> English name (`nombre_en`) and bilingual search tags, and the code, formats and tokens follow
> international standards. This page is a guide in English.

![A sample website in three directions from the council, the before/after slider and the colour-blindness simulation](docs/demo.gif)

## Try it in 30 seconds

- **In your browser, nothing to install:** open the [live demo](https://juanpags.github.io/consejo-de-diseno/laboratorio/?demo=brujula),
  pick a sample website and see three design directions applied to it, side by side.
- **With any website (yours too), in one command:**
  ```bash
  git clone https://github.com/juanpaGS/consejo-de-diseno && python3 consejo-de-diseno/herramientas/servidor.py --abrir
  ```
  Paste a URL in **Exprés** and press *Rediseñar* (redesign). Only Python 3 is needed; no dependencies.
- **In Claude Code:** `/plugin marketplace add juanpaGS/consejo-de-diseno` (details below).

Then use **Comparar** for a before/after slider, **Ver como** ("see as") to view it with colour
blindness, low vision or 200 % zoom, and **Llevártelo** ("take it with you") to export the tokens.

---

## Why it exists

Interface generators tend to produce the same page: centred hero, Inter, purple gradient and three
cards. This repository does the opposite:

- **Several proposals, several points of view.** 11 artistic voices (Swiss, cinematic, brutalist,
  Japanese minimalist, pop maximalist, 3D spatial, handmade, retrofuturist, haute couture, data
  poet and playful) propose in parallel. Each one has **hard rules** — what it avoids, what it
  requires, its easing, durations, density, maximum radius and signature move — so the proposals
  really differ.
- **A "Yes, and…" debate.** Each voice reads the others, admires, builds on them and proposes
  blends. Nobody throws ideas away: that is where hybrids come from.
- **No design is ever rejected.** Each proposal explains *why it works* and *how to take it to its
  best version*. No list of "cons".
- **Complete design, in motion.** Typography, colour (hex), layout, iconography, animations, scene
  transitions, micro-interactions, a signature interaction and a calm version
  (`prefers-reduced-motion`), with implementable code.
- **A contract, not just prose.** Every proposal ends with a `consejo-de-diseno/propuesta@1` JSON
  block with W3C (DTCG) design tokens, validated for WCAG AA contrast. The lab applies it to your
  page and exports it to CSS, Tailwind v4 and Figma Variables from a single tested generator.
- **See it live.** A lab applies any style, typeface, palette, layout, animation, transition,
  effect or interaction to a demo website, instantly: 57 of the atlas's 65 styles and all 31 layouts
  are playable, each style with its own combination of pieces. `python3 herramientas/cobertura.py`
  lists what is not playable yet.
- **Your own page, redesigned.** The lab restyles *your* real page or app from the inside (in an
  isolated frame), not a template: three directions side by side, a before/after slider, and a
  simulator for colour blindness, low vision and 200 % zoom.
- **Learn from websites famous for their design.** 78 sites with their visual DNA explained, a
  preview of that DNA in the lab and a prompt to adapt it to your project — always with original
  content, never their brand.
- **Use it from any agent, or live.** Its own MCP server (search, entry, analyse a website, export
  tokens) and a live council in the lab with Ollama on your machine or with Claude, which can also read
  a screenshot of your site and start from it.
- **Measured, not promised.** 20 fixed briefs and deterministic metrics (WCAG contrast, OKLab colour
  divergence between proposals, default-UI clichés, valid ids) that block CI. The public table
  ["Council vs a plain prompt"](ejemplos/RESULTADOS.md) compares both with the same model and briefs,
  and the **voice battle** puts three proposals side by side in a shareable link.

## What's inside

```
agents/                  14 agents (11 artistic voices + strategist, motion engineer, creative director)
skills/consejo-de-diseno Council orchestration (brief → proposals → debate → synthesis)
skills/adaptar-estilo    Adapts the DNA of a famous website to your project, with original content
skills/personalizar-proyecto  Changes an existing project (code, URL, screenshots or a lab plan)
skills/estilo-*          10 skills, one per style family
commands/                /disenar · /personalizar · /buscar-diseno · /estilo-de
conocimiento/            JSON atlas: styles, motion, transitions, interactions, effects, typography,
                         colour, layout, product types, glossary, fonts and famous sites (553 entries)
herramientas/            search, website analysis, local server, validators, proposal contract,
                         cache versioning, demo recorder and generators
explorador/              Browsable visual atlas (static HTML)
laboratorio/             The lab: live preview, import, your content, fine tuning, accessibility
                         review and export (+ tokens.js, the single token generator)
docs/                    Council rules, proposal format and JSON Schema, examples, roadmap
evals/                   20 fixed briefs, deterministic metrics, API generator and LLM judge
ejemplos/                Reproducible runs (manifest, proposals) and the results table
```

## Usage

### In one command
```bash
pipx install git+https://github.com/juanpaGS/consejo-de-diseno   # or: uv tool install git+https://…
consejo buscar "cinematic transition"
consejo laboratorio                                  # http://localhost:8000/laboratorio/
consejo leer app/globals.css                         # read and measure your theme (and its colour-blindness fix)
consejo aplicar propuesta.json app/globals.css       # diff over your theme; --escribir to save it
consejo guardian --base origin/main                  # reviews the design of what your branch changes
consejo config-mcp                                   # configuration for your MCP client
```
The knowledge base, the voices and the lab ship inside the package. No dependencies: Python 3.10+ and,
for tokens, Node.

### As a Claude Code plugin
```bash
/plugin marketplace add juanpaGS/consejo-de-diseno
/plugin install consejo-de-diseno@consejo-de-diseno
```
Then, inside any project (prompts work in English too; the council answers in your language):
```
/disenar booking app for a ceramics studio in Oaxaca, I want it to feel handmade
/personalizar improve the design of this app and make it more accessible
/buscar-diseno cinematic transitions
```

### With any other agent (Codex, Cursor, Gemini CLI, Copilot…)
Clone the repo and point your agent to [`AGENTS.md`](AGENTS.md): it describes the process and the
roles in plain text. Agents are Markdown and the knowledge base is JSON, with no dependencies.

### As an MCP server (Claude Desktop, Cursor, Codex or any MCP client)
The plugin registers it automatically. In other clients, add to their configuration (with the command installed):
```json
{"mcpServers": {"consejo-de-diseno": {"command": "consejo-mcp"}}}
```
or, from a clone, `{"command": "python3", "args": ["/path/to/consejo-de-diseno/herramientas/mcp_servidor.py"]}`.

- **Tools:** `buscar` (hybrid search over the 553 entries), `ficha` (the full entry for an id),
  `analizar_web` (visual DNA of a public website), `exportar_tokens` (DTCG, CSS, Tailwind v4 or Figma
  Variables with AA contrast) and `aplicar_tokens`: a **diff** over your project's CSS variables
  (`:root`, `.dark`, `[data-theme]`), Tailwind v4 `@theme`, a v3 `tailwind.config` or SCSS. It recognises
  each variable by name (`--background`, `--primary`, `--card`, `--muted-foreground`, `--ring`, `--radius`…),
  keeps its format (hex, shadcn HSL channels, `oklch()`) and gives dark blocks the dark palette. It never
  writes: your agent applies the diff. `leer_tokens` goes the other way: it reads the theme you already
  have (a DTCG tokens file too), measures it and tells you how it holds up for each kind of vision;
  `revisar_accesibilidad` measures a palette with protanopia, deuteranopia, tritanopia and no colour, and
  returns the minimal fix, already measured again.
- **Prompts:** `consejo` (the full process) and each voice (`minimalista-ma`, `alta-costura-editorial`…).
- **Resources:** every entry as `consejo://ficha/{id}` plus the contract documents (`consejo://doc/…`).

### Design guardian for your PRs
An Action that reviews the new lines of each PR (unnamed colours, AA contrast, visible focus, motion with
a reduced version, text under 12 px, images without `alt`, default typography), summarises it on the PR
and annotates each line. With `tokens`, it suggests the closest token for each colour.
```yaml
on: pull_request
permissions: { contents: read, pull-requests: write }
jobs:
  guardian:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: juanpaGS/consejo-de-diseno@main
        with:
          tokens: design/proposal.json   # optional
          comentar: "true"               # optional: posts the report as a PR comment
          estricto: "false"              # "true" to fail on accessibility improvements
```
Locally: `consejo guardian --base origin/main` or `python3 herramientas/guardian.py src/`.

### Search concepts from the terminal
```bash
python3 herramientas/buscar.py "cinematic transition"
python3 herramientas/buscar.py luxury --categoria estilo --limite 5
python3 herramientas/buscar.py --agente retrofuturista
```

### The lab
**Live council.** In ① Empezar, three voices really propose for your brief with an AI model: with
[Ollama](https://ollama.com) everything happens on your machine, offline and without keys; with Claude,
your key stays only in the local server's memory (never on disk or in the browser) and is forgotten when
it stops (`pip install anthropic`). Upload a **screenshot** of your site or app and the council reads it
(palette, typography, what already works), proposes three directions from it, paints them on your page
and compares contrast and colour with the original. **Voz a voz** (voice by voice) mode makes one call per
voice so small models don't repeat the same palette.

```bash
python3 herramientas/servidor.py --abrir          # opens http://localhost:8000/laboratorio/
python3 herramientas/servidor.py --abrir brujula  # starts with a sample site in three directions
python3 herramientas/servidor.py --proyecto ~/my-site --proyecto ~/my-app/dist   # your unpublished projects
```
The server only listens on your machine and lets the lab read websites by URL (browsers don't
allow it directly). Without it, everything else works the same — that is what GitHub Pages serves.

| Tab | What you do |
|---|---|
| ① Empezar (start) | A single entry point: "I already have a site or app" or "Starting from scratch". **Exprés:** paste a URL, your page's code (or use the *Copiar mi página* bookmarklet, which also works on the public demo) or pick a sample, and see your page in three directions side by side. Or choose what you are designing (32 project types) and how it should feel, and get three proposals with their "Yes, and…" debate. |
| ② Importar (import) | Bring your website (URL), a project folder from your computer (read in the browser; nothing leaves it), pasted HTML/CSS or images: palette, fonts, radii, motion and, if it's yours, its copy. |
| ③ Contenido (content) | Templates per project type and editing of every text; upload your photos. |
| ④ Diseño (design) | Style, palette, typography, layout, animation, transition, effects, interactions and the DNA of 78 famous sites. |
| ⑤ Ajustes finos (fine tuning, pro mode) | Exact colours, radius, type scale, density, shadows, borders and any Google Font. |
| ⑥ Revisar (review) | **0–100 quality seal** with its breakdown; **audit of your redesigned page** (contrast of every text, images, buttons, fields, headings, language and touch targets); live WCAG contrast, reading size, motion and mobile checks with one-click fixes; **see it as** someone with protanopia, deuteranopia, tritanopia, achromatopsia, low vision or at 200 % zoom. |
| ⑦ Llevártelo (export) | **Llevar a mi IA** ("take it to my AI") in one click and a **full link** to the design (settings and texts in the `#hash`). Also: change plan (Markdown), prompts for your AI, tokens with light and dark modes in CSS, DTCG JSON, Tailwind v4 and Figma Variables, the proposal `.json` (re-importable) and saved projects. |

Your page runs **isolated**: it never shares an origin with the lab, and the design reaches it via
`postMessage` to a small engine running inside it. Details in [SECURITY.md](SECURITY.md).

### Adapt the style of a famous website
```
/estilo-de Stripe for my architecture studio's website
```
> **Ethics:** the *visual language* is adapted (techniques, rhythm, typography, motion), never the
> brand: no logos, copy, images or code from the reference sites.
>
> **No affiliation:** the sites and brands mentioned belong to their owners. This project is not
> related to or endorsed by them; they are cited for educational reference only.

## The council

| Voice | Point of view |
|---|---|
| `tipografo-suizo` | Grid, rigour, type as image |
| `director-cinematico` | Scroll as film, scenes and cuts |
| `brutalista-digital` | Raw web material, anti-template, character |
| `minimalista-ma` | Silence, air, wabi-sabi |
| `maximalista-pop` | Colour, collage, energy |
| `arquitecto-espacial` | 3D, WebGL, depth, immersion |
| `artesano-organico` | Handmade, paper, folk art |
| `retrofuturista` | Y2K, cyber, terminal, glitch |
| `alta-costura-editorial` | Editorial luxury, serifs, photography |
| `poeta-de-datos` | Data, generative, systems |
| `jugueton-ludico` | Play, physics, characters |

Support: `estratega-de-concepto` (brief), `ingeniero-de-movimiento` (motion tokens and code),
`director-creativo` (synthesis).

## Does it work? Evaluations

The council is measured with [`evals/`](evals): 20 fixed briefs and metrics that don't judge taste,
only what can be checked. The first run (5 briefs, 3 proposals each, same model in both conditions)
is in [ejemplos/RESULTADOS.md](ejemplos/RESULTADOS.md): the council falls into fewer clichés
(genericity 0.07 vs 0.23), all its accents are visible on the background and every concept it cites
exists in the knowledge base; the plain prompt, on the other hand, varies colour more across its
three proposals. It is a small sample: it shows a trend, not a conclusion.

```bash
python3 evals/ejecutar.py                                    # measure ejemplos/ and rebuild the table
pip install anthropic && ant auth login                      # only to generate or judge (or ANTHROPIC_API_KEY)
python3 evals/generar.py --condicion consejo --salida ejemplos/2027-01-consejo
python3 evals/juez.py ejemplos/2026-12-consejo ejemplos/2026-12-plano   # blind LLM judge (non-blocking)
```

The **voice battle** ([`laboratorio/batalla.html`](laboratorio/batalla.html)) shows three proposals
side by side with their contrast, divergence and the clichés they avoid. From the Exprés flow,
*Compartir batalla* (share battle) creates a link with everything inside the `#hash` (compressed, no server).

## Before and after, measured

The same capture does three jobs: a **gallery** you can show, a **test** the CI repeats and the
**judge's input** for the evaluations.

<p><img src="https://juanpags.github.io/consejo-de-diseno/galeria/brujula/antes.png" alt="Academia Brújula, a sample website, as it is" width="49%">
<img src="https://juanpags.github.io/consejo-de-diseno/galeria/brujula/2.png" alt="The same website with one of the council's three directions" width="49%"></p>

- **[Before/after gallery](https://juanpags.github.io/consejo-de-diseno/galeria/)**: every sample website as it is and with the three directions, captured
  on every deploy by `node herramientas/capturar.mjs`. The figures come from the rendered page, with the same
  review as «Revisar tu página» (review your page): how much of its text reaches AA and, if some doesn't,
  how much «Reforzar contraste» (boost contrast) improves it.
- **In the CI**, Playwright checks that each direction renders exactly as proposed (background, text and
  typeface) and that choosing another column doesn't carry over the previous one's adjustments.
- **The judge sees what you see:** `python3 evals/juez.py … --capturas` gives Claude the capture of each
  applied proposal, as well as its JSON.

**Assisted, verifiable accessibility.** In «Revisar» (review), your palette is measured with the same
simulations as «Ver como» (see as): text contrast, accent contrast and how far the accent stands apart from
the text for each kind of vision. If one needs it, it proposes the minimal fix (lightness only: the hue
stays), applies it and measures again. It is the same calculation in the browser, in the evaluations (new
row «accent distinguishable with colour blindness»: council 100 %, plain prompt 60 %) and in MCP, so your
agent proposes and the measurement decides.

## Community: come back and share it

No server: what you share travels in the link and what is yours stays in your browser.

| | What it is |
|---|---|
| **Postcard** | A 1200×630 PNG of your design (or the whole battle, with its votes), ready for any chat or social network. In «Llevártelo», Exprés, the battle and the tournament. |
| **Battle votes** | Vote, pass the link on, and everyone adds theirs. If the link forked, paste another one of the same battle and they merge: each person counts once. |
| **[Weekly tournament](laboratorio/torneo.html)** | Eight voices with real proposals, seven duels and your champion. The week sets the bracket (the same for everyone) and the ranking rebuilds from the brackets in the link. |
| **[Your album](explorador/#album)** | Every piece you try in the lab sticks to the atlas album; the missing ones are one click away. |
| **[Workshop «your entry in 10 minutes»](explorador/taller.html)** | Five steps, a live preview and the same rules as `validar.py`; the entry comes out as an issue, JSON or PR. |

The logic (votes, ISO week, bracket, album and entry rules) lives in [`laboratorio/comunidad.js`](laboratorio/comunidad.js)
and is tested in `tests/comunidad.test.mjs`.

## Quality and security

```bash
python3 herramientas/validar.py --estricto      # knowledge base, agents, skills and examples
python3 -m unittest discover -s tests -v        # Python tests (no dependencies)
node --test tests/*.test.mjs                    # token generator tests (node:test)
python3 herramientas/contrato.py docs/ejemplos/*.json   # validate council proposals
python3 evals/ejecutar.py --comprobar           # council metrics within thresholds
```
[CI](.github/workflows/ci.yml) runs all of it on every change and checks that generated files and
hashed cache versions are up to date. [Pages](.github/workflows/pages.yml) publishes the demo and
records the GIF with Playwright. [E2E](.github/workflows/e2e.yml) opens the lab in a real browser:
axe accessibility, keyboard-only navigation, the express flow, the shared battle with votes, the
tournament, the workshop and a visual
regression screenshot (`tests/e2e/`). Threat model: [SECURITY.md](SECURITY.md). What comes next:
[roadmap](docs/hoja-de-ruta.md) (in Spanish).

## Contributing

Know a style, an animation technique or a website famous for its design that is missing? Add it: the
[workshop](explorador/taller.html) walks you through it. See [CONTRIBUTING.md](CONTRIBUTING.md) and [`conocimiento/ESQUEMA.md`](conocimiento/ESQUEMA.md).
Contributions in English are welcome; entries keep Spanish content plus `nombre_en`.

## License

[MIT](LICENSE). Brands, works and sites cited as references belong to their authors and are
mentioned for educational reference only.
