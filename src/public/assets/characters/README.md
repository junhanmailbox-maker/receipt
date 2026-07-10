# Acorn Ledger — Character Assets Brief (Phase 2-2)

**Where to put them:** this exact folder → `src/public/assets/characters/`
**One flat folder. No subfolders.** Filenames must match exactly (case-sensitive).

**File specs (all 10):**
- Format: **PNG with transparent background**
- Shape: **square** (e.g. 512×512; 256×256 minimum)
- Style: one consistent friendly **squirrel** mascot family; each holds/wears a
  prop that hints at the profession. Keep it centered with a little padding.
- Displayed small (hero ~72px, card ~64px) — so ~256–512px source is plenty.

**Fallback:** if a file is missing, the app automatically shows
`/assets/squirrel-acorn.png`. So you can drop these in anytime — no code change.

---

## The 10 files

| Filename | Profession card | Default name | What the squirrel should convey |
|---|---|---|---|
| `artist.png` | Artist / Musician | Melody | Microphone or headphones; musical/performer vibe |
| `creator.png` | Content Creator | Pixel | Smartphone on a mini tripod + ring light; "recording" pose |
| `designer.png` | Designer / Freelancer | Nib | Stylus/pen + tablet or laptop; creative-desk vibe |
| `photographer.png` | Photographer / Videographer | Flash | DSLR camera in paws or around the neck |
| `fitness.png` | Fitness Trainer / Coach | Coach | Whistle + a small dumbbell; sporty headband/towel |
| `real-estate.png` | Real Estate Agent | Casa | Blazer + a little "For Sale" sign or house keys |
| `consultant.png` | Consultant / Contractor | Sage | Business attire + briefcase or clipboard; glasses |
| `seller.png` | Online Seller | Cart | Shipping boxes + packing tape (or a small cart) |
| `beauty.png` | Beauty Professional | Glow | Makeup brush or scissors + hand mirror; glam sparkle |
| `general.png` | General Self-Employed | Acorn | Friendly default squirrel holding an acorn or a receipt |

---

## Quick checklist
- [ ] 10 PNGs, transparent, square, consistent style
- [ ] Named exactly as the table above
- [ ] Placed directly in `src/public/assets/characters/`
- [ ] Hard-refresh the app → each card/hero shows its image (no code change needed)

*(These filenames are wired in `src/public/presets.js` under each preset's `image`.
If you rename a file, update it there too.)*
