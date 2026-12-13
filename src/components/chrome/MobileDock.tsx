"use client";

import { AnimatePresence, m as motion, motionValue } from "motion/react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { pad2, tileLabel, visibleTiles } from "@/config/tiles";
import { track } from "@/lib/analytics";
import { innerProgress, jumpToTile, sequenceTiles, useTileStore } from "@/store/tiles";
import { useOnceTrue } from "@/lib/hooks";
import { CtaButton } from "../ui/CtaButton";
import { useSiteMode } from "../ui/SiteMode";
import { useThemeAt } from "./useThemeAt";

const FULL = motionValue(1);
const Sheet = dynamic(() => import("../ui/Sheet").then((mod) => mod.Sheet), { ssr: false });

/**
 * Bottom glass dock with story-style segments (§6.6), on every section including the hero,
 * where it is the only CTA below 1024px. Slides in once as the hero copy reveals.
 */
export function MobileDock() {
  const active = useTileStore((s) => s.activeIndex);
  const mode = useSiteMode();
  const sections = visibleTiles(mode);
  const theme = useThemeAt("bottom");
  const [sheet, setSheet] = useState(false);
  const sheetLoaded = useOnceTrue(sheet);
  const activeId = sections[active].id;

  return (
    <div className="dock-wrap" data-theme={theme}>
      <motion.div
        className="dock glass"
        initial={{ y: 90, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 360, damping: 34, delay: 0.5 }}
      >
        <button
          type="button"
          className="dock-nav"
          onClick={() => setSheet(true)}
          aria-label={`Section ${active + 1} of ${sections.length}: ${tileLabel(sections[active], mode)}. Show all sections`}
        >
          <span className="dock-segs" aria-hidden="true">
            {sections.map((t, k) => (
              <span key={t.id} className="dock-seg" data-state={k < active ? "passed" : k === active ? "active" : "upcoming"}>
                {k === active && (
                  <motion.span
                    className="dock-seg-fill"
                    style={{ scaleX: sequenceTiles.has(activeId) ? innerProgress[activeId] : FULL }}
                  />
                )}
              </span>
            ))}
          </span>
          <span className="dock-label" aria-hidden="true">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={active}
                className="absolute inset-0 truncate"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
              >
                {tileLabel(sections[active], mode)}
              </motion.span>
            </AnimatePresence>
          </span>
        </button>
        <CtaButton tile="dock" size="sm" short className="h-10 rounded-[12px] px-4" />
      </motion.div>

      {sheetLoaded && (
      <Sheet open={sheet} onOpenChange={setSheet} title="Sections">
        <ul className="-mx-2 grid gap-0.5 pb-1">
          {sections.map((t, k) => (
            <li key={t.id}>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[16px] text-ink transition-colors hover:bg-white/5"
                aria-current={k === active ? "true" : undefined}
                onClick={() => {
                  setSheet(false);
                  track("pill_nav", { to: t.id, from: "dock" });
                  window.setTimeout(() => jumpToTile(k), 220);
                }}
              >
                <span className="font-mono text-[12px] text-ink-3">{pad2(k + 1)}</span>
                <span className={k === active ? "font-semibold" : ""}>{tileLabel(t, mode)}</span>
                {k === active && <span className="ml-auto h-1.5 w-5 rounded-full bg-accent" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
      )}
    </div>
  );
}
