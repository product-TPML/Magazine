# Vartasetu Magazine — Design Standards

The shared rules behind every mock in this repo. Read this before changing any
design so there's no ambiguity when the updated designs come back to engineering.

Two magazines share this system: **Sudha** (ಸುಧಾ, weekly) and **Mayura** (ಮಯೂರ,
monthly). They use **identical** layout, spacing and components — only the brand
tokens differ. A third neutral **House** theme (`sumy`) is used for brand-shared
pages (the combined subscription page).

---

## 1. Tokens are the source of truth — edit `tokens.css`

Every colour, type family, size, space and radius is a CSS variable defined once
in [`tokens.css`](tokens.css). Screens **consume** tokens; they never redefine
them. Change a value in `tokens.css` and it moves across every screen at once.

**Do not hardcode colours or sizes in a screen.** If you need a value that isn't
a token, add a token (and tell engineering) rather than pasting a hex.

### Theming model
- **Brand** is set by a `data-pub` attribute: `su`, `my`, or `sumy` (House).
- `data-pub` normally lives on `<html>` (whole page = one brand). It can also sit
  on **any wrapper** — that's how one page shows a Sudha card and a Mayura card
  side by side (see §5).
- **Light / dark** is three-state: default light; dark under the OS setting;
  and a manual toggle (`data-theme`) that beats the OS. Design **both** themes —
  don't leave dark to chance.

---

## 2. Typography

| Role | Token | Family | Used for |
|---|---|---|---|
| Headline | `--headline` | Prajavani Headline | editorial headlines |
| Display | `--display` | Prajavani Text | labels, kickers, prices, UI chrome |
| Serif | `--serif` | Prajavani Text | running prose |
| Sans | `--sans` | Prajavani Text | UI / body default |

Both brands use the same families. The Prajavani fonts load from the Prajavani CDN
(`https://fea.assettype.com/tpml/assets/…woff2`, `@font-face` in `tokens.css`);
Noto Sans Kannada is the fallback.

**Hard rules (engineering + CI enforce these):**
- **11.5px Kannada floor** (`--fs-min`). No Kannada text smaller than 11.5px. The
  web-edition CI check *"Render assertions"* **rejects** anything below it, so a
  design that goes smaller will not ship. Latin-only runs (numerals, %, mono) are
  exempt.
- **Prose line-height stays open** — `--lh-prose` (1.75). Kannada needs the air.
- **Headline = Prajavani Headline, labels = Prajavani Text.** Keep that contrast;
  don't set labels in the headline face.

Type scale: `--fs-xs 12 · --fs-sm 13 · --fs-base 14.5 · --fs-md 16.5 · --fs-lg 20
· --fs-xl 27` (px). Line-heights: `--lh-tight 1.2 · --lh-ui 1.4 · --lh-prose 1.75`.

---

## 3. Colour — the token vocabulary

Semantic, not literal. Design against the *role*, not the hex.

| Token | Role |
|---|---|
| `--accent` | the **voice**: links, kickers, section names, active nav. Brand hue in light; a warm/light variant in dark (brand hue can't carry text on near-black). |
| `--fill` / `--on-fill` | **button / tag** ground + its text. Brand hue, both modes. |
| `--gold` | decorative rule — section rules, card borders, CTA underlines. |
| `--ink` / `--body` / `--muted` | headline text / prose text / secondary text. |
| `--surface` / `--surface-2` | page background / raised control & card surface. |
| `--surround` / `--surround-2` | flipbook reading-room gutter / its controls. |
| `--line` | hairline borders. |
| `--panel` / `--panel-ink` / `--panel-accent` | the fixed "cream-island" (hero, byline tab, pull-quote) — **same value in light and dark** so it holds across themes. |
| `--accent-rgb` | the R,G,B shadows/scrims are built from (used at many alphas). |

### Brand palettes (light)
| | Sudha | Mayura | House (sumy) |
|---|---|---|---|
| accent | `#A5232A` maroon | `#176B69` teal | `#8A6410` deep gold |
| fill | `#A5232A` | `#176B69` | `#3A2E22` warm charcoal |
| gold | `#C8922F` | `#C08A2E` | `#C8922F` |
| surface | `#FAF7F0` | `#F5F3EE` | `#FAF6EE` |
| bar | `#6E1318` | `#0F3D3B` | `#241C17` |

Sudha and Mayura values come from the Product Team reader. In dark mode the
header `bar` and `fill` keep the brand hue, and `accent` switches to a lighter
tint for text (Sudha `#E78282`, Mayura `#86C9BF`). The gold
Subscribe call-to-action uses the shared `--cta-gold-*` tokens.

Dark variants and the exact values live in `tokens.css`. (House colours are a
**placeholder** warm-neutral + gold set — swap if an official house identity exists.)

---

## 4. Spacing, radius, elevation
- Spacing scale (px): `--sp-1 4 · 2 8 · 3 12 · 4 16 · 5 22 · 6 28 · 7 40 · 8 60`.
- Radius: `--r-sm 4 · --r-md 8 · --r-lg 14 · --r-pill 999`.
- Tap targets ≥ **44px**.
- Elevation: `--shadow-card`, `--shadow-float` (tinted with `--accent-rgb`).

---

## 5. Serving both brands on one page (the /magazine/sumy pattern)

The combined subscription page is **brand-neutral House chrome** with
**brand-scoped cards** inside it. Because tokens cascade, you scope a brand by
wrapping a region:

```html
<html data-pub="sumy">            <!-- House: neutral shell -->
  …
  <section data-pub="su"> …Sudha plan card (maroon)… </section>
  <section data-pub="my"> …Mayura plan card (cyan)… </section>
  <aside>                … Bundle card (House gold) … </aside>
```

Each card reads its own `--accent` / `--fill` / `--gold` from its wrapper — no
duplicated CSS. The page sells **Sudha**, **Mayura**, and the **bundle** (both
titles — the backend already grants both via the `bundle` plan). Entry: both
title walls link here with `?from=su|my` to emphasise the card the reader came from.

---

## 6. Accessibility
- Every text/background pair ≥ **WCAG AA**. The dark palettes are already verified;
  keep new combinations AA.
- Visible keyboard focus (`:focus-visible`, 2px `--accent` outline) — don't remove it.
- Respect `prefers-reduced-motion` (animations collapse to near-zero).

---

## 7. Known drift (being reconciled)

The two codebases had slightly different values for the "same" token. `tokens.css`
canonicalises to the **web-edition** (`theme.ts`, design-brief-aligned) set; the
flipbook (`emagazine/src/styles.css`) is being brought to match. Deltas:

| token | web-edition (canonical) | flipbook (old) |
|---|---|---|
| Sudha accent | `#7A1320` | `#7B1220` |
| Sudha bar | `#5E0F18` | `#5A0C17` |
| Sudha gold | `#C8922F` | `#C08A2E` |
| Sudha ink | `#24160F` | `#17120F` |
| Sudha reading-room | `--surface #FAF5EC` | `--surround #ece5db` |

Also still **hardcoded** in component CSS and worth promoting to tokens: the
util-bar backgrounds (`#2B1014` su / `#0A2C3C` my) and the flipbook page-gate dark
ground (`#14100E`).

---

## 8. What you edit vs what ports back (the design contract)

| You change… | Porting back to the app |
|---|---|
| A **token** (`tokens.css`) | Engineering updates `web-edition/src/lib/theme.ts` (palette) + the flipbook `:root`. One place, benefits every screen. |
| A **screen's component look** (`screens/<x>/<x>.css`) | Copied back into that component's CSS. ~Seamless (same class names). |
| **Structure** (reorder/add elements in a screen's `index.html`) | Engineering mirrors it into the React/Astro component. |
| **New behaviour / flow** | Re-built in code. Sketch it here; engineering implements. |

**Off-limits** (don't restyle internals): the `<tpml-auth>` sign-in component
(shared, SRI-pinned), and anything that is data rather than design.
