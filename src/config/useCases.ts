// src/config/useCases.ts — the carousel. Swapping a placeholder for a real video = set `video`.
//
// ─── Adding a video ──────────────────────────────────────────────────────────────────────
// • Drop the 16:9 source file in /assets and add it to scripts/encode-usecase-videos.sh.
// • Run the script. It writes three widths (`<id>-960.mp4`, `-1280.mp4`, `-1920.mp4`) and a
//   poster (`<id>.jpg`) into /public/videos. Same origin, so ambient mode can read frames.
// • /videos/* is cached as immutable, so give a changed video a new id or file name.
// ─────────────────────────────────────────────────────────────────────────────────────────

export type UseCase = {
  id: string;
  title: string; // "Pick your seat in 3D"
  outcome: string; // one line under the title
  prompt: string; // a shortened version of the prompt typed in the video
  siteType: string; // "on an airline booking site"
  /** `src` is the path without the width suffix: "/videos/seat-map" → /videos/seat-map-960.mp4 … */
  video?: { src: string; poster: string; spedUp?: boolean };
  ambient: [string, string]; // fallback glow colors (and placeholder gradient)
};

/**
 * The encoded widths, smallest first, each with the viewports it serves. The browser takes the
 * first `<source>` whose media query matches when the video loads: phones, tablets and small
 * laptops, then everything wider.
 */
export const videoWidths: { width: number; media?: string }[] = [
  { width: 960, media: "(max-width: 767px)" },
  { width: 1280, media: "(max-width: 1279px)" },
  { width: 1920 },
];

export const videoSources = (src: string) => videoWidths.map(({ width, media }) => ({ src: `${src}-${width}.mp4`, media }));

export const useCases: UseCase[] = [
  {
    id: "seat-map",
    title: "Pick your seat in 3D",
    outcome: "Fly over the cabin and hover any seat for its price.",
    prompt: "Turn the seat map into a 3D plane. Hover a seat to see its price.",
    siteType: "on an airline booking site",
    video: { src: "/videos/seat-map", poster: "/videos/seat-map.jpg" },
    ambient: ["#0EA5E9", "#7C3AED"],
  },
  {
    id: "video-course",
    title: "Turn YouTube into a course",
    outcome: "Real videos become a curriculum, with saved notes and a tutor.",
    prompt: "I want to learn data science. Build a course and save my notes.",
    siteType: "on a video site",
    video: { src: "/videos/video-course", poster: "/videos/video-course.jpg" },
    ambient: ["#DC2626", "#7C3AED"],
  },
  {
    id: "crm-copilot",
    title: "Your CRM, with a co-pilot",
    outcome: "Ask your dashboard questions, swipe through deals, and log follow-ups.",
    prompt: "Show my top deals as cards. Swipe right to follow up.",
    siteType: "on a CRM dashboard",
    video: { src: "/videos/crm-copilot", poster: "/videos/crm-copilot.jpg" },
    ambient: ["#0284C7", "#6366F1"],
  },
  {
    id: "inbox-zero",
    title: "Swipe to inbox zero",
    outcome: "One email at a time, with a reply ready to send.",
    prompt: "Swipeable cards. Left to archive, right to reply.",
    siteType: "in an email inbox",
    video: { src: "/videos/inbox-zero", poster: "/videos/inbox-zero.jpg" },
    ambient: ["#2563EB", "#0EA5E9"],
  },
];
