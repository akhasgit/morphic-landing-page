import { Fragment } from "react";
import { site } from "@/config/site";
import { cssVars } from "@/lib/css";
import { Ph } from "@/components/ui/Ph";
import { StoreLink } from "@/components/ui/StoreLink";
import { WaitlistEyebrow } from "@/components/ui/WaitlistEyebrow";
import { getSiteMode } from "@/lib/site-mode";
import { HeroCtas } from "./HeroCtas";
import { HeroDemo } from "./HeroDemo";
import { HeroField } from "./HeroField";
import { RotatingLine } from "./RotatingLine";
import "./hero.css";

const H1 = "Tell any website how to look.";

/**
 * Tile 01 — Intro (§7.1). The H1 and copy are static HTML (the LCP element).
 * The copy is two blocks around the demo: side by side on desktop, and stacked
 * headline → demo → description below 1024px, where the dock carries the CTA.
 */
export async function IntroTile() {
  const words = H1.split(" ");
  const waitlist = (await getSiteMode()) === "waitlist";
  return (
    <>
      <HeroField />
      <div className="tile-content hero-content">
        <div className="hero-grid">
          <div className="hero-copy hero-copy-top">
            <div className="reveal" style={cssVars({ i: 0 })}>
              {waitlist ? (
                <WaitlistEyebrow />
              ) : (
                <StoreLink tile="intro-eyebrow" className="hero-eyebrow glass">
                  <span className="live-dot" aria-hidden="true" />
                  Now on the Chrome Web Store <span aria-hidden="true">→</span>
                </StoreLink>
              )}
            </div>

            <h1 className="h1-hero hero-h1 reveal" style={cssVars({ i: 1 })}>
              {words.map((w, i) => (
                <Fragment key={i}>
                  <span className="intro-word" style={cssVars({ w: i })}>
                    {w}
                  </span>
                  {i < words.length - 1 ? " " : ""}
                </Fragment>
              ))}
            </h1>

            <p className="hero-line reveal" style={cssVars({ i: 2 })}>
              <RotatingLine />
            </p>
          </div>

          <div className="hero-demo-col reveal intro-fade" style={cssVars({ i: 3, d: "880ms" })}>
            <HeroDemo />
          </div>

          <div className="hero-copy hero-copy-bottom">
            <p className="body-copy hero-body reveal" style={cssVars({ i: 3 })}>
              Morphic is a Chrome extension that rebuilds the page you&rsquo;re on into the interface you describe — using the site&rsquo;s
              real, live data. Undo anything. Flip back to the original in one click.
            </p>

            <div className="reveal" style={cssVars({ i: 4 })}>
              <HeroCtas />
            </div>

            <p className="hero-micro reveal" style={cssVars({ i: 5 })}>
              {waitlist ? "Free to join · " : "Free plan · No credit card · "}
              <Ph value={site.supportedBrowsers} />
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
