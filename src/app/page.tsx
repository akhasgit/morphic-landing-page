import type { ReactNode } from "react";
import { FloatingChrome } from "@/components/chrome/FloatingChrome";
import { MobileDock } from "@/components/chrome/MobileDock";
import { ProgressPill } from "@/components/chrome/ProgressPill";
import { JsonLd } from "@/components/JsonLd";
import { FaqTile } from "@/components/tiles/faq/FaqTile";
import { FeaturesTile } from "@/components/tiles/features/FeaturesTile";
import { GetMorphicTile } from "@/components/tiles/getmorphic/GetMorphicTile";
import { HowItWorksTile } from "@/components/tiles/howitworks/HowItWorksTile";
import { IntroTile } from "@/components/tiles/intro/IntroTile";
import { PricingTile } from "@/components/tiles/pricing/PricingTile";
import { SafetyTile } from "@/components/tiles/safety/SafetyTile";
import { SameDataTile } from "@/components/tiles/samedata/SameDataTile";
import { Tile } from "@/components/tiles/Tile";
import { TileController } from "@/components/tiles/TileController";
import { UseCasesTile } from "@/components/tiles/usecases/UseCasesTile";
import { visibleTiles, type TileId } from "@/config/tiles";
import { getSiteMode } from "@/lib/site-mode";

// Each section's content, by tile id. The page renders only the visible ones, in order.
const SECTIONS: Record<TileId, ReactNode> = {
  intro: <IntroTile />,
  "use-cases": <UseCasesTile />,
  "same-data": <SameDataTile />,
  "how-it-works": <HowItWorksTile />,
  safety: <SafetyTile />,
  features: <FeaturesTile />,
  pricing: <PricingTile />,
  faq: <FaqTile />,
  "get-morphic": <GetMorphicTile />,
};

/** The homepage: full-screen snapping tiles (§6). Nine normally; eight in waitlist mode (no Pricing). */
export default async function Home() {
  const mode = await getSiteMode();
  return (
    <>
      <JsonLd mode={mode} />
      <TileController />
      <FloatingChrome />
      <ProgressPill />
      <MobileDock />
      <main className="tile-stack">
        {visibleTiles(mode).map((t, index) => (
          <Tile key={t.id} index={index}>
            {SECTIONS[t.id]}
          </Tile>
        ))}
      </main>
      <noscript>
        <style>{`.reveal{opacity:1!important;transform:none!important}`}</style>
      </noscript>
    </>
  );
}
