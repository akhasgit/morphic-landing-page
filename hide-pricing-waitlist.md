# Hide pricing while waitlist mode is on

Status: **plan only.** Nothing below has been changed.

When waitlist mode is on, the live site should not offer pricing. Normal mode stays as it is: the Pricing link, the pricing section, and the scroll through it all remain.

## What disappears in waitlist mode

| Place | Now | Waitlist mode |
|---|---|---|
| Top bar | **Pricing** link in `FloatingChrome.tsx` | Hidden. **Manage account** is already hidden. |
| Footer | **Pricing** link in `SiteFooter.tsx`, on the homepage and on `/privacy` and `/terms` | Hidden |
| Homepage scroll | Pricing is section 7 of 9 (`src/app/page.tsx`, tile id `pricing`) | The section is not in the page. Scrolling goes from Features to FAQ. |

Do not only set `display: none` on the section. The side dots, the mobile section list, the section counter, and the ink color of the top bar all count sections by position. A hidden section would still take a slot, or removing it without updating those counts would point the labels and colors at the wrong sections. A `#pricing` link would land on FAQ.

## How to do it

Add one list of the sections that are actually on the page:

```ts
// src/config/tiles.ts
export function visibleTiles(mode: "normal" | "waitlist") {
  return mode === "waitlist" ? tiles.filter((t) => t.id !== "pricing") : tiles;
}
```

Normal mode returns all 9. Waitlist mode returns 8, with pricing gone and the later sections moved up.

Every place that counts or jumps to a section uses that list, and the homepage renders only those sections. The `data-tile` number on each section is its place in the visible list, starting at 0. These are the places:

| File | Change |
|---|---|
| `src/app/page.tsx` | Render one `<Tile>` per `visibleTiles(mode)`, not nine hard-coded ones. Read the mode with `getSiteMode()`. |
| `src/components/tiles/Tile.tsx` | Look up the section from the visible list, not `tiles[index]`. |
| `src/components/tiles/TileController.tsx` | The section id for the URL hash and analytics comes from the visible list. |
| `src/components/chrome/ProgressPill.tsx` | Dot count, positions, counter (`01 / 08` in waitlist mode), and click targets use the visible list. |
| `src/components/chrome/MobileDock.tsx` | Segment count, "Section n of 8", and the section sheet use the visible list. |
| `src/components/chrome/useThemeAt.ts` | The ink color under the top bar and dock comes from the visible section at that scroll position. |
| `src/components/chrome/FloatingChrome.tsx` | Do not render the Pricing link in waitlist mode. Do not call `jumpToTile` for pricing. |
| `src/components/ui/SiteFooter.tsx` | Omit the Pricing link in waitlist mode, the same way Manage account is already omitted. |
| `src/store/tiles.ts` | `jumpToTile` already finds `section[data-tile="n"]`. Callers must pass the visible index. If the section is missing, it already does nothing. |

`tileIndex("pricing")` stays as the index in the full list. Do not use it while waitlist mode is on.

## What stays

- `src/components/tiles/pricing/**` stays in the repo. Normal mode still renders it.
- `/account` billing stays reachable by URL. This only removes the marketing pricing section and its links.
- The FAQ text stays. It does not link to `#pricing`.
- The waitlist switch, signup storage, and `/4dm1n` are unchanged.

## Landing on `#pricing`

If someone opens `/#pricing` or `/#pricing` from an old footer link while waitlist mode is on, there is no element with that id. On load, if the hash is `#pricing` and the mode is waitlist, replace the URL with `/` so the page stays on Intro instead of jumping to a missing section.

## Check

With waitlist mode on:

- The homepage scroll has 8 sections. Features is followed by FAQ, then the last section.
- The side dots and the mobile section sheet have no Pricing row. The counter reads `01 / 08`.
- The top bar and the footer have no Pricing link.
- The top bar ink still flips correctly on the dark and light sections after FAQ.
- Opening `/#pricing` stays on Intro.

With waitlist mode off, the page matches today: 9 sections, Pricing between Features and FAQ, and the Pricing links work.
