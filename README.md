# Advanced Mathematics for High School — Preparing for Oxbridge (free online edition)

A fully static website: no build step, no server-side code. Every page is plain
HTML + one shared stylesheet; mathematics renders in the browser via KaTeX
(loaded from the cdnjs CDN).

## Contents
- index.html            — home, about the tests, Initial Aptitude Test, syllabus map
- numbers.html          — Topic 1 (book Ch. 2)
- algebra.html          — Topic 2 (book Ch. 3)
- sequences.html        — Topic 3 (book Ch. 4)
- functions.html        — Topic 4 (book Ch. 5)
- geometry.html         — Topic 5 (NEW chapter, incl. 3D geometry)
- differentiation.html  — Topic 6 (book Ch. 6)
- integration.html      — Topic 7 (book Ch. 7, COMPLETED: definite integrals, FTC,
                          areas, trapezium rule, solids of revolution + new problems)
- counting.html         — Topic 8 (NEW: TMUA underpinning knowledge)
- logic.html            — Topic 9 (NEW: TMUA Paper 2)
- complex.html          — Extension (book Ch. 8)
- mechanics.html        — Extension, STEP (NEW chapter)
- statistics.html       — Extension, STEP (NEW chapter)
- exam-papers.html      — past-paper links and study method
- mat-database.html     — searchable Oxford MAT question database (see below)
- tmua-database.html    — separate searchable TMUA question database (see below)
- assess.html          — Assess: tutor tests and TMUA/MAT mock papers (see below)
- mock-paper-1.html     — original mock, TMUA Paper 1 (applications), 20 Q + solutions
- mock-paper-2.html     — original mock, TMUA Paper 2 (reasoning), 20 Q + solutions
- styles.css

## MAT questions database
`mat-database.html` indexes **349 questions from 25 Oxford MAT papers** — every
published test from 2007 to 2025, both specimen papers, and the four "Extra"
papers — filterable by topic, year, question type and degree stream, and
searchable across both the question text and its official solution. Each entry
shows the question as a cropped image, reveals the official solution inline, and
deep-links to the exact page of the source PDF.

    mat/papers/    the 67 source PDFs from maths.ox.ac.uk (paper, solutions, feedback)
    mat/img/       one cropped PNG per question and per solution
    mat/data/      questions.json + questions.js (what the page loads),
                   overrides.json (hand-checked topics), and the intermediate
                   segments.json / solutions.json / tags.json
    tools/mat/     the pipeline that generates all of the above

**Regenerating** (needs Python with PyMuPDF — `pip install pymupdf`):

    cd tools/mat
    python fetch.py       # download the source PDFs (skips what it already has)
    python segment.py     # split each paper into questions
    python solutions.py   # locate each question's official solution
    python render.py      # crop the question and solution images
    python tag.py         # auto-tag topics, then apply mat/data/overrides.json
    python build_db.py    # write questions.json + questions.js
    python make_page.py   # wrap bodies/mat-database.html in the site shell

**Adding next year's paper**: add a row to `tools/mat/manifest.py`, then re-run
the pipeline. Only 2018 needs special handling — its question pages carry no text
layer, so its layout is pinned by hand in `segment.py` (`MAP_2018`).

**Fixing a topic tag**: edit `mat/data/overrides.json` and re-run `tag.py` and
`build_db.py`. Topic ids are listed in `tools/mat/taxonomy.py`. Or use the
in-browser editor below, which writes the same file.

### Editing tags from the browser
The **Editor** button on the database page asks for a password, then puts an
*Edit tags* control on every question. Picking topics stages changes locally;
**Publish to GitHub** commits `mat/data/overrides.json` straight to this repo,
and everyone sees the new tags once the site redeploys.

The page reads `overrides.json` at load and layers it over the tags baked into
`questions.js`, so a published edit takes effect on the next deploy **without**
re-running the Python pipeline. Both paths read the same file, so the two stay
in step; re-running `tag.py` + `build_db.py` simply bakes the current overrides
back in.

Two things to be clear about, because this is a static site with no backend:

- **The password is not a security control.** It is checked in the browser and
  held as a digest (`PW_DIGEST` in `bodies/mat-database.html`), so the plaintext
  is not in the repo — but anyone can read the code and bypass the gate. That is
  acceptable, because unlocking on its own changes nothing anyone else can see.
  To change it, run the page's own `cyrb53` helper over the new password with
  seed `PW_SEED`, put the result in `PW_DIGEST`, and re-run `make_page.py`.
- **Publishing is what is actually protected.** It needs a GitHub personal
  access token with `Contents: write` on this repo, which you paste at publish
  time. It is sent only to `api.github.com` and is never written into the
  repository. You may optionally keep it in the browser's `localStorage` — only
  do that on a device you control, and revoke the token if you lose the device.

If you would rather not use a token at all, **Download overrides.json** saves
the updated file for you to commit by hand.

The MAT papers, solutions and examiner reports remain the copyright of the
University of Oxford and are mirrored here for educational use, with every entry
linking back to the official source.

## TMUA questions database

`tmua-database.html` contains **360 questions and 360 official worked solutions**
from every PDF paper on the [UAT-UK preparation archive](https://esat-tmua.ac.uk/tmua-preparation-materials/):
Paper 1 and Paper 2 for 2016–2023, plus both early specimen papers. The 2016
papers are practice papers. No unreleased computer-based papers are implied.

Each entry has a question crop, a hidden correct answer and worked-solution crop,
and page links to both the local PDFs and their official sources. Search indexes
the question and solution text. Filters cover paper number, series, year and
topic; questions sort numerically (Q1, Q2, …, Q20). Share a filtered URL or an
individual link such as `tmua-database.html#2023-p1-Q13`.

All initial topic assignments were reviewed against the questions and their
worked solutions, including separate tags for statistics, functions and plane/solid
geometry. Topic links lead to the corresponding teaching chapters.

The **Editor** uses the same password and workflow as MAT, with independent
`tmua-tag-edits` / `tmua-gh-token` browser storage and `tmua/data/overrides.json`.
Publishing or downloading TMUA tag edits never changes the MAT overrides.
As with MAT, the password only reveals local controls; GitHub write access is
required to publish. A token is requested at publish time, with optional local
storage. The static database works from disk with its baked tags; fetching live
overrides requires an HTTP server.

    tmua/papers/    45 official PDFs: 18 papers, 18 worked answers, 9 answer keys
    tmua/img/       720 question and solution PNGs, including stitched continuations
    tmua/data/      questions.json / questions.js, overrides.json, segments.json,
                    sources.json (source URLs, PDF page counts and SHA-256 hashes)
    tools/tmua/     manifest.json, glyph_map.json and the regeneration/check scripts

**Regenerating** (Python 3.10+ and PyMuPDF, `pip install pymupdf`), from the repo root:

```sh
python tools/tmua/fetch.py
python tools/tmua/segment.py
python tools/tmua/build_db.py
python tools/tmua/make_page.py
python tools/tmua/validate.py
```

For topic edits only, change `tmua/data/overrides.json` and run
`python tools/tmua/build_db.py --skip-render`. Browser publishing loads overrides
directly, so no rebuild is needed for a deployed tag correction.

The importer fails if a paper lacks its expected 20 question/solution markers or
answer keys. It excludes covers, blank pages and publisher contact pages, repairs
missing font Unicode mappings in older PDFs for text search, and renders the
original PDF artwork for faithful notation and diagrams. Extracted text is a search
index, not a mathematical transcription. The crop renderer and core topic vocabulary
are reused from `tools/mat`; TMUA source files and generated data stay separate.

`validate.py` checks the complete inventory, PDF checksums, every image and page
link, topic IDs, and explicit worked-answer conclusions against the answer keys.
To run the browser regression checks, install Playwright (`npm install --no-save
playwright`) and Chrome, serve the repo with `python -m http.server 8765`, then run
`node tools/tmua/test_browser.cjs`. These exercise desktop/mobile search, filters,
permalinks, solutions and tag editing; GitHub publishing is mocked and sends no
real writes. Set `TMUA_BASE_URL` to use another local server.

To add newly released materials, extend `tools/tmua/manifest.json` with verified
official URLs, inspect the source layout and update the inventory assertions in
`validate.py`. `glyph_map.json` stores only character mappings for the older
Cambria Math/Arial glyph IDs; no font software is distributed. The papers and
worked answers retain their original copyright notices and attribution.

## Practice Arena and mock papers
The Arena and Assess use the same questions in `practice-bank.js`, including
`abstract-functions.js`, `practice-extra.js` and `practice-sets.js`. The two
mixed-topic worksheets open in order at `practice.html?set=targeted` (32 questions)
and `practice.html?set=challenge` (20 questions on arguments and counterexamples).
They also contribute to random rounds by topic. Tag logic and proof questions
with `t: "logic"` to keep them out of Paper 1.

On `assess.html`, tutors can write a test or generate random mocks.

- **TMUA** — Generate Paper 1, Paper 2 or both. Each paper has 20 questions
  worth one mark each and lasts 75 minutes. Each paper uses all three sources.
  The generator reserves the required questions, picks a source with equal
  probability for each remaining slot, then randomises their order. TMUA
  questions keep their original number from the corresponding paper. MAT
  multiple-choice parts match the position (a for 1–2 through j for 19–20).
  Generating both at once prevents repeats across the 40 questions.
  Only Paper 2 draws from logic and proof, including two guaranteed Arena
  logic questions. The filter also covers MAT reasoning questions filed under
  other topics and the site's algorithms and games category.
- **MAT mock (Maths stream)** — Q1 (a)–(j) plus long Q2–Q5, 150 minutes.
  Both generators skip MAT multiple-choice questions without a readable
  answer key and the cropped diagram in 2017 Q1(d).

The tutor sends a **student link** that carries the questions (image paths, not
images) but no answers or solutions. The student works against a timer, and answers
autosave on their device. On submission the student gets a code to send back. The
tutor pastes the code in: multiple choice marks itself, and written answers are
marked by hand next to the official solution.

**Download PDF** saves a blank A4 question paper from the saved assessment,
editor or student-link screen. Students can select **Start & download PDF**
or download the paper during or after the attempt. Starting either way starts
the timer on timed papers. The PDF uses the student copy, so it leaves out
keys, solutions, names and submitted answers. It is generated in the browser
using the same PDF libraries as the whiteboard. Internet access is needed to
load the libraries and question images. Students submit answers on the site.

There is no backend. Tests, keys and marks live in the tutor's browser
(`localStorage`), so **Download backup** regularly. Timings come from the student's
own clock, so this suits tutoring, not high-stakes exams. Students who browse the
TMUA/MAT databases on this site can find the same questions there.

Edit `bodies/assess.html`, then run `python tools/assess/make_page.py` to rebuild
`assess.html` and the nav link on every page. The page runs self-checks in the
console on load.

## Deploying (pick one — all free)
**Vercel** (you already use it for Placing Jade News): `vercel deploy` from this
folder, or drag-and-drop the folder at vercel.com/new.
**GitHub Pages**: push this folder to a repo, Settings → Pages → deploy from branch.
**Netlify**: drag-and-drop the folder at app.netlify.com/drop.

## Editing
Each page's content lives between the <main> tags. Maths is written in LaTeX:
inline \( ... \), display \[ ... \] or $$ ... $$. The source bodies and the
build script (build.py, which injects the shared sidebar/header/footer) are in
the accompanying source folder if you prefer regenerating pages over editing
them directly.
