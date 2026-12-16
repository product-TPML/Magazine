# Vartasetu Magazine — design mocks

Backend-free, prompt-editable mocks of the magazine UI (Sudha + Mayura), for the
product team to redesign. Changes come back as tracked diffs that engineering
stitches into the real apps case by case.

**Start here:** [`DESIGN-STANDARDS.md`](DESIGN-STANDARDS.md) — tokens, typography,
colour, the design contract. Read it before changing anything.

---

## Run it

From the repo root:

```powershell
npx serve .
```

Open the printed URL, then browse to a screen, e.g.
`…/screens/flipbook-reader/index.html`. (Needs internet once, for the Kannada
webfonts.) Or just double-click a screen's `index.html`.

---

## Layout

```
tokens.css              ← THE source of truth: colours, type, spacing, radius
base.css                ← shared primitives (reset, Kannada type rules, buttons)
mock.css                ← mock-harness styling only (state switcher) — not production
DESIGN-STANDARDS.md     ← the rules to share with the product team
shared/                 ← shared header/footer (added as screens need them)
screens/
  flipbook-reader/      ← one screen's folder (every screen follows this shape)
    index.html          ·  the screen (same markup/classes as production)
    flipbook-reader.css ·  this screen's component styles (consumes tokens.css)
    mock.js             ·  mock-only state switching
    assets/             ·  placeholder page art
  …22 more screen folders (see CATALOG.md)
```

Every screen links, in order: `tokens.css` → `base.css` → `<screen>.css` →
`mock.css`.

---

## Screen catalogue

The full, authoritative list — every screen × its states × what it maps to —
lives in [`CATALOG.md`](CATALOG.md). **24 screens** (23 built · 1 planned) +
12 cross-cutting behaviours + 5 shared components, covering reading + commerce +
account + static/marketing. Admin is out of scope.

Status: the build-out is essentially complete — 23 of 24 screens are built and
live on GitHub Pages.

| Group | Built |
|---|---|
| A. Reading (R1–R11) | ✅ all 11 |
| B. Flipbook (F1–F3) | ✅ all 3 |
| C. Commerce (C1–C2) | ✅ both |
| D. Account (D1–D5) | ✅ all 5 |
| E. Static (S2–S3) | ✅ both |

The one screen not yet built is **S1** (root / marketing landing, bare domain).
One built screen — **D4** Privacy centre — is published but not linked from the
gallery `index.html`; the full listing is preserved as `index-detailed.html`.

> The subscription page is **one** combined screen (`C1`, `/magazine/sumy`), not
> per-title — both brand walls route there. See DESIGN-STANDARDS § 5.

---

## How a change flows back

1. Product team prompts changes against a screen (tokens for look, screen CSS for
   component detail), commits on a branch, opens a PR here.
2. **A per-PR preview appears automatically** — a GitHub Action publishes a full
   rendered copy of the site and posts the link as a comment on the PR (see
   below), so anyone can click and review the actual screen without cloning.
3. Engineering reviews the diff and stitches it into the real app per
   DESIGN-STANDARDS § 8 (a token change → `theme.ts` + flipbook `:root`; a screen
   CSS change → that component's CSS).
4. The web-edition **Render-assertions CI** catches Kannada-layout breakage
   (e.g. the 11.5px floor) before anything ships.

### PR previews
Every pull request gets its own live URL:
`https://digital-tpml.github.io/vartasetu-design-mocks/pr-preview/pr-<N>/`
— posted as a sticky comment on the PR, refreshed on each push, and removed when
the PR closes. Production (the site root) and previews are both served from the
`gh-pages` branch; `master` stays the clean source. Workflows:
`.github/workflows/deploy.yml` (production) + `pr-preview.yml` (previews).

## Mock-only files — do not port back
`mock.css`, every `mock.js`, and `assets/` exist only to drive the static
harness. The `<tpml-auth>` sign-in is shown as a placeholder button; its internals
are out of scope (shared, SRI-pinned component).
