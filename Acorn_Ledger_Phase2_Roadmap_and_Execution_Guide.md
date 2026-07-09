# Acorn Ledger — Phase 2 Roadmap & Execution Guide

> Purpose: This document defines the product direction and implementation sequence for Acorn Ledger Phase 2, so a future assistant/developer can continue the work without needing the original conversation context.
>
> Phase 1 baseline: Acorn Ledger is already a mobile-first receipt OCR expense app for a personal LLC / artist-style business. It supports receipt image upload/camera capture, server-side OCR, parsing, editable receipt cards, Business Purpose auto-fill, and Excel export. Phase 1 has no login, no database, no persistent storage, English OCR only, and Google Drive is wired but not active.

---

## 1. Product Direction

Acorn Ledger should evolve from a simple receipt OCR tool into a lightweight, personalized expense-prep app for self-employed people, creators, freelancers, and small LLC owners.

The core value should remain:

> Turn messy receipts into tax-ready expense records quickly.

The product should feel friendly, low-friction, and slightly playful through an Acorn/Squirrel character system, but monetization should be based on real utility:

- persistent receipt history
- reliable OCR/parsing
- job-specific categories
- job-specific Business Purpose suggestions
- export-ready bookkeeping data
- usage capacity
- backup/integration options

The character/gamification layer should support motivation and retention, but it should not become the main product.

---

## 2. Recommended Phase 2 Sequence

Do not jump directly to payment or a full SaaS rewrite. Build the product in small, stable layers.

### Phase 2-1 — IndexedDB Persistence

Goal: Make the app feel like a real app by preserving receipt data across refresh/reopen.

Add client-side persistence using IndexedDB only.

Do not add:

- server database
- login/auth
- Supabase/Firebase
- cloud sync
- payment

Required behavior:

- Save parsed receipt rows locally.
- Restore saved receipts on app load.
- Persist user edits.
- Allow deleting one receipt.
- Allow clearing all saved receipts.
- Preserve thumbnails if they already exist in frontend state.
- Export should work using restored data.
- If IndexedDB fails, app should continue in session-only mode.

Suggested storage:

```text
DB name: acorn-ledger
Store name: receipts
Key path: id
Version: 1
```

Suggested frontend utility:

```text
src/public/storage.js
```

Suggested functions:

```js
initReceiptStore();
getAllReceipts();
saveReceipt(receipt);
saveReceipts(receipts);
deleteReceipt(id);
clearReceipts();
```

Acceptance criteria:

- Upload and parse receipts.
- Refresh browser.
- Same receipt cards are restored.
- Edit a field, refresh, and the edit remains.
- Delete one receipt, refresh, and it stays deleted.
- Clear all saved receipts, refresh, and the app is empty.
- Existing Excel export still works.

---

### Phase 2-2 — Onboarding + Job Profile Presets

Goal: Make the app feel personalized and expandable beyond the original artist-only use case.

On first app use, show a simple onboarding flow:

1. Ask the user to choose their work type / profession.
2. Save the selected profession locally.
3. Load the matching category set and Business Purpose defaults.
4. Assign or suggest a matching Acorn/Squirrel character style.
5. Ask the user to name the character.
6. Show the selected character in the hero banner.

Recommended initial profession options:

1. Artist / Musician
2. Content Creator / Influencer
3. Designer / Freelancer
4. Photographer / Videographer
5. Fitness Trainer / Coach
6. Real Estate Agent
7. Consultant / Contractor
8. Online Seller / Small Shop Owner
9. Beauty / Hair / Makeup Professional
10. General LLC / Self-employed

Important product rule:

Profession selection should not only change the character image. It should also influence actual bookkeeping usefulness:

- default categories
- category order
- Business Purpose sentence map
- example descriptions
- onboarding copy
- possibly parsing/category inference keywords

Suggested stored user profile:

```js
{
  professionId,
  professionLabel,
  characterId,
  characterName,
  createdAt,
  updatedAt
}
```

Suggested storage:

- Can use IndexedDB `settings` store, or localStorage for small profile settings.
- Prefer IndexedDB if already implemented for receipts.

Acceptance criteria:

- First-time user sees onboarding.
- Returning user skips onboarding.
- Selected profession persists after refresh.
- Character name persists after refresh.
- Hero banner reflects the chosen character.
- Receipt categories / Business Purpose defaults reflect the profession preset.

---

### Phase 2-3 — Character Hero Banner + Progress Layer

Goal: Add lightweight emotional engagement without turning the app into a full game.

Concept:

- User has an Acorn/Squirrel character.
- The character appears in the top hero banner.
- As the user processes receipts, progress is visually reflected.

Possible visual directions:

- Squirrel working at a desk.
- Processed receipt papers stack up beside the desk.
- Acorns are earned when receipts are processed.
- Hero banner changes by progress state.

Recommended terminology:

Use “acorns” or “receipt stack” instead of “coin” or “virtual money.” Avoid anything that sounds like real cryptocurrency or financial rewards.

Example progress copy:

```text
3 receipts processed → +3 acorns
```

or

```text
Today's cleanup: 3 receipts
Your desk is getting cleaner.
```

Recommended implementation:

Do not start with complex animation. Use PNG state swaps.

Example states:

```text
0 receipts: empty desk
1–5 receipts: small paper stack
6–15 receipts: larger organized stack
16–30 receipts: acorn box / productive desk
30+ receipts: clean desk / happy character
```

Track simple progress values:

```js
{
  totalReceiptsProcessed,
  todayReceiptsProcessed,
  totalAcorns,
  lastProcessedDate
}
```

Acceptance criteria:

- Hero banner uses selected character.
- Receipt count increases after successful parse.
- Progress is restored after refresh.
- Visual state changes based on receipt count.
- The progress system does not block OCR, review, edit, or export.

---

### Phase 2-4 — Free Usage Limit UI

Goal: Prepare monetization by introducing understandable usage limits before payment is added.

Suggested starting rule:

```text
Free users can OCR up to 5 receipts per day.
```

Important caveat:

If the app still has no login/server-side usage tracking, this limit is only a local soft limit and can be bypassed by clearing browser data or using another device. That is acceptable for an early prototype, but not enough for real paid monetization.

Recommended behavior:

- Show daily usage count.
- Example: `3/5 free receipts used today`.
- Before OCR, check whether the selected number of files exceeds today’s remaining free quota.
- Allow user to continue only up to remaining free count.
- Show a paywall placeholder or upgrade message after limit.

Suggested stored usage:

```js
{
  date: 'YYYY-MM-DD',
  receiptsProcessedToday: 3
}
```

Recommended UX:

- Do not block review/export of already processed receipts.
- Only limit new OCR processing.
- Keep copy clear and non-aggressive.

Example copy:

```text
You've used your 5 free receipt scans for today.
Upgrade to process more receipts.
```

Acceptance criteria:

- User sees remaining daily free scans.
- OCR is limited after 5 successful receipt parses per day.
- Existing saved receipts remain accessible.
- Export remains available for existing receipts.
- Limit resets the next day.

---

### Phase 2-5 — Login, Server Usage Tracking, and Payment

Goal: Convert the app into a real monetizable product.

Do not start here until the product experience is stable.

Payment requires more infrastructure than the current Phase 1 app.

Needed components:

- user account/login
- server-side database
- subscription/payment provider
- payment status check
- server-side OCR quota enforcement
- receipt usage tracking
- privacy policy / terms
- data deletion policy
- secure handling of uploaded receipts

Possible payment model:

#### Free

- 5 OCR scans/day
- local storage
- basic Excel export
- basic profession presets

#### Pro

- higher or unlimited OCR scan limit
- saved receipt history
- Excel with thumbnails
- Google Drive backup/export
- more profession presets
- editable category/purpose templates
- CSV / Google Sheets-friendly export

Potential provider:

- Stripe for subscription/payment

Important:

Payment should not be added only to unlock more OCR scans. Paid value should come from:

- saving time
- preserving records
- better export
- backup
- tax-ready organization
- profession-specific customization

---

## 3. Monetization Positioning

The product should not be positioned as a generic OCR utility.

Better positioning:

> A receipt cleanup app for self-employed people that turns receipts into tax-ready records for your type of work.

Possible short message:

```text
Receipts are annoying.
Acorn Ledger turns them into tax-ready records for your kind of work.
```

Korean product framing:

```text
영수증 정리를 귀찮은 회계 일이 아니라,
내 직업에 맞는 세금 준비 루틴으로 바꿔주는 앱.
```

Main reasons users may pay:

- process more receipts
- avoid losing data
- export clean bookkeeping sheets
- keep receipt thumbnails
- use job-specific categories
- auto-fill Business Purpose text
- back up to Google Drive
- prepare for tax/CPA handoff

---

## 4. Character / Gamification Design Principles

The character system should be charming but lightweight.

Do:

- Use PNG assets for character variations.
- Let users name their character.
- Show character in hero banner.
- Show receipt processing progress visually.
- Use acorns / paper stacks / clean desk metaphors.
- Make progress feel satisfying.

Do not:

- Make it feel like cryptocurrency.
- Overcomplicate with levels, shops, inventory, or quests too early.
- Let character work distract from OCR/review/export.
- Require animation for MVP.
- Make payment feel like a game reward system.

Recommended asset structure:

```text
src/public/assets/characters/
  artist-squirrel.png
  creator-squirrel.png
  designer-squirrel.png
  photographer-squirrel.png
  fitness-squirrel.png
  real-estate-squirrel.png
  consultant-squirrel.png
  seller-squirrel.png
  beauty-squirrel.png
  general-squirrel.png

src/public/assets/hero-states/
  desk-empty.png
  desk-small-stack.png
  desk-medium-stack.png
  desk-large-stack.png
  desk-clean-success.png
```

---

## 5. Data Model Suggestions

### Receipt Row

Keep the existing receipt row shape as much as possible.

Suggested persisted row:

```js
{
  id,
  date,
  category,
  description,
  amount,
  businessPurpose,
  rawText,
  sourceName,
  thumbnail,
  ok,
  stage,
  error,
  createdAt,
  updatedAt
}
```

### User Profile

```js
{
  professionId,
  professionLabel,
  characterId,
  characterName,
  onboardingCompleted,
  createdAt,
  updatedAt
}
```

### Progress

```js
{
  totalReceiptsProcessed,
  todayReceiptsProcessed,
  totalAcorns,
  lastProcessedDate,
  updatedAt
}
```

### Usage Limit

```js
{
  date,
  freeLimit,
  usedToday,
  remainingToday
}
```

---

## 6. Developer Guardrails

When implementing future phases, follow these rules:

- Preserve existing OCR and export behavior unless explicitly improving them.
- Keep changes small and phase-specific.
- Do not redesign the whole app without instruction.
- Keep the app mobile-first.
- Keep the app single-user until payment/login phase.
- Avoid new heavy frameworks.
- Prefer vanilla JS and small utilities.
- Make every new feature degrade gracefully.
- Use clear console logs with the existing `[acorn:...]` style if present.
- Never break export.
- Never block the user from editing OCR results manually.

---

## 7. Immediate Next Command Template

Use this when starting the next implementation task with Claude/Codex:

```text
Please read `PRD-phase1.md` and `Acorn_Ledger_Phase2_Roadmap_and_Execution_Guide.md` first.

We are implementing Phase 2-1 only: IndexedDB persistence.

Do not add login, server DB, payment, Supabase, Firebase, or a new framework.

Please create a small frontend IndexedDB storage layer, restore receipts on app load, auto-save parsed rows and edits, support deleting one receipt, support clearing all saved receipts, and make sure existing Excel export still works with restored receipts.

Before coding, provide:
1. the files you will modify,
2. a short implementation plan,
3. risks,
4. manual QA checklist.
```

---

## 8. Later Command Template — Onboarding / Profession Presets

Use this after IndexedDB persistence is stable:

```text
Please read `PRD-phase1.md` and `Acorn_Ledger_Phase2_Roadmap_and_Execution_Guide.md` first.

We are implementing Phase 2-2 only: onboarding and profession presets.

Add a first-time onboarding flow where the user selects their profession, gets a matching character, names the character, and the app saves this profile locally.

The profession selection should also affect category defaults and Business Purpose defaults. Do not only change the character image.

Do not add payment, login, server DB, or a new frontend framework.

Before coding, provide:
1. proposed profession preset data structure,
2. files to modify,
3. implementation plan,
4. manual QA checklist.
```

---

## 9. Later Command Template — Hero Banner / Progress

Use this after onboarding is stable:

```text
Please read `PRD-phase1.md` and `Acorn_Ledger_Phase2_Roadmap_and_Execution_Guide.md` first.

We are implementing Phase 2-3 only: character hero banner and receipt progress layer.

Use saved character/profile data. Show the selected character in the hero banner. Track processed receipt count and acorn/progress count. Update the hero banner using simple PNG state changes, not complex animation.

Do not add payment, login, server DB, or a full game system.

Before coding, provide:
1. asset path plan,
2. progress data structure,
3. files to modify,
4. manual QA checklist.
```

---

## 10. Later Command Template — Usage Limit

Use this after persistence + onboarding + hero progress are stable:

```text
Please read `PRD-phase1.md` and `Acorn_Ledger_Phase2_Roadmap_and_Execution_Guide.md` first.

We are implementing Phase 2-4 only: local free usage limit UI.

Add a soft local daily OCR limit of 5 receipts per day. Track usage locally. Show remaining free scans. Prevent new OCR after the daily limit, but do not block access to saved receipts or export.

This is a local prototype limit only. Do not add payment, login, server DB, Stripe, Supabase, Firebase, or cloud sync yet.

Before coding, provide:
1. usage data structure,
2. exact OCR flow interception point,
3. files to modify,
4. manual QA checklist.
```

---

## 11. Summary for Future Assistant

If asked what to do next, prioritize in this order:

1. IndexedDB persistence
2. onboarding + profession presets
3. character naming + hero banner
4. receipt progress / acorn count
5. local usage limit UI
6. server login/database/payment only after product loop is stable

The product should stay simple, useful, and tax/export focused. The squirrel/acorn layer should make the receipt cleanup process feel more enjoyable, not replace the core utility.
