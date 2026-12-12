# UI audit (Phase 0)

Screenshots of every page at 1440 px and 390 px (`node scripts/screenshots.js <dir> --width=…`), reviewed as a judge
watching a 2-minute demo would. Prioritised: P1 = hurts the demo or looks broken, P2 = looks unfinished, P3 = polish.

## P1: must fix
1. **Mobile manufacturer console overflows horizontally** (390 px): the passport detail card and long TAR ids push
   past the screen edge; the header wraps onto three lines.
2. **Verification result is not the hero on the verify page.** The green banner competes with three equally loud stat
   tiles; "N of N versions" is buried in a sentence. It is the single most important message.
3. **Tamper test has no clear before/after.** It shows two long hashes, but not *what* was changed; a viewer cannot
   see at a glance "kgCO2e 38.5 → 28.5". No one-click way to demo it.
4. **Create form misleads:** non-wood materials (steel, oil finish) show grey placeholders "Juglans regia",
   "Tree-felling permit", "Kosovo Forest Agency" that read like filled-in values. Every material row shows two
   legality-document rows, which makes the form very long (3,500 px).
5. **No feedback during the 4–5 s registration** beyond a small grey line next to the button; nothing explains why it
   takes time. Errors when Docker/Registry is down are raw technical messages.

## P2: looks unfinished
6. **No dashboard overview** in the console: no count of passports, versions, verified state, or system health
   summary beyond two small pills.
7. **Raw hex everywhere:** TAR id, checksum and profile id wrap into 3-line hex blocks; no truncation or copy button.
8. **Version history sits below a large event form**, so the product's story is hidden; it is a plain table.
9. **Inconsistent header**: different subtitle and nav on each page; health pills only on one page.
10. **Emoji icons** in the role tabs render differently per OS and clash with the rest of the UI.
11. **Font**: falls back to the OS font (Inter is named but never loaded); monospace also varies by OS.
12. **Role tabs cut off on mobile** ("Re…" for Recycler) with no visual hint that they scroll.
13. **No inline validation**: required fields only via the browser tooltip; material shares can add up to anything.
14. **No printable / PDF passport.**

## P3: polish
15. Footer text small and low-contrast; long sentence.
16. Focus states rely on browser defaults; tabs are not keyboard/ARIA tabs; no skip link.
17. Version list on verify page repeats three long hashes per version; details are good but visually dense.
18. Stat tiles on mobile wrap their labels into two lines each.
19. Not-found page is functional but plain; lookup page lists passports with raw ids.

## Fix plan (Phase 1)
Design tokens + self-hosted Inter / JetBrains Mono, one shared header, SVG icon set; console dashboard KPIs, copyable
truncated ids, version timeline above the event form, grouped form with inline validation and a registration progress
overlay; verify page with a hero verification banner, version timeline, "How was this verified?" panel, tamper test
with one-click "simulate tampering" and a field-level before/after diff; printable passport page; `npm run demo`;
keyboard-accessible tabs, focus rings, skip link; mobile layout fixed at 390 px.
