// The homepage is 9 full-screen tiles (§6.1). Order here = order on the page.

export type TileTheme = "hero" | "light" | "dark" | "midnight";

export const tiles = [
  { id: "intro", label: "Intro", theme: "hero" },
  { id: "use-cases", label: "Use cases", theme: "dark" },
  { id: "same-data", label: "Same data", theme: "light" },
  { id: "how-it-works", label: "How it works", theme: "dark" },
  { id: "safety", label: "Safety", theme: "light" },
  { id: "features", label: "Features", theme: "dark" },
  { id: "pricing", label: "Pricing", theme: "light" },
  { id: "faq", label: "FAQ", theme: "dark" },
  { id: "get-morphic", label: "Get Morphic", theme: "midnight" },
] as const satisfies readonly { id: string; label: string; theme: TileTheme }[];

export type TileId = (typeof tiles)[number]["id"];
export type TileDef = (typeof tiles)[number];

const WAITLIST_TILES: readonly TileDef[] = tiles.filter((t) => t.id !== "pricing");

/**
 * The sections actually on the page, in order. Normal mode: all nine. Waitlist mode: no
 * Pricing, so the later sections move up. Everything that counts sections, numbers them
 * (`data-tile`) or jumps to one uses this list. `tileIndex()` stays the full-list index.
 */
export function visibleTiles(mode: "normal" | "waitlist"): readonly TileDef[] {
  return mode === "waitlist" ? WAITLIST_TILES : tiles;
}

/** Waitlist mode renames the last section; every other label is the same in both modes. */
const WAITLIST_LABELS: Partial<Record<TileId, string>> = { "get-morphic": "Join the waitlist" };

export function tileLabel(tile: { id: TileId; label: string }, mode: "normal" | "waitlist"): string {
  return (mode === "waitlist" && WAITLIST_LABELS[tile.id]) || tile.label;
}

/** Floating chrome (logo, glass pill, dock) only needs light vs dark ink. */
export function chromeTheme(theme: TileTheme): "light" | "dark" {
  return theme === "hero" || theme === "light" ? "light" : "dark";
}

export const tileIndex = (id: TileId) => tiles.findIndex((t) => t.id === id);
export const pad2 = (n: number) => String(n).padStart(2, "0");
