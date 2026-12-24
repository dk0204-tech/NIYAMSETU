import { useMemo } from 'react';
import { MorphField } from '@/components/shared/Cinematic';

/**
 * PathwayAtlas — a cinematic morph between the Telangana Shops and
 * Establishments journey stages the deterministic ruleset can select. The artwork is generated locally as SVG
 * data URLs, so the band works offline and never makes a network request.
 */
function buildCover({
  index,
  kicker,
  title,
  sub,
  accent,
}: {
  index: string;
  kicker: string;
  title: string;
  sub: string;
  accent: string;
}) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="520" viewBox="0 0 1600 520">
  <defs>
    <radialGradient id="g" cx="50%" cy="42%" r="72%">
      <stop offset="0" stop-color="${accent}" stop-opacity="0.34"/>
      <stop offset="0.5" stop-color="${accent}" stop-opacity="0.1"/>
      <stop offset="1" stop-color="#060809" stop-opacity="0"/>
    </radialGradient>
    <pattern id="p" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M64 0H0V64" fill="none" stroke="#f3f1ea" stroke-opacity="0.065"/>
    </pattern>
    <linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0b0d0f"/>
      <stop offset="1" stop-color="#070809"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="520" fill="url(#s)"/>
  <rect width="1600" height="520" fill="url(#g)"/>
  <rect width="1600" height="520" fill="url(#p)"/>
  <text x="1540" y="430" text-anchor="end" font-family="Georgia, 'Times New Roman', serif" font-size="380" fill="#f3f1ea" fill-opacity="0.05">${index}</text>
  <circle cx="800" cy="258" r="176" fill="none" stroke="${accent}" stroke-opacity="0.26"/>
  <circle cx="800" cy="258" r="262" fill="none" stroke="${accent}" stroke-opacity="0.13"/>
  <circle cx="800" cy="258" r="350" fill="none" stroke="${accent}" stroke-opacity="0.06"/>
  <text x="800" y="112" text-anchor="middle" font-family="ui-monospace, 'Courier New', monospace" font-size="19" letter-spacing="6" fill="#a9aea7">${kicker}</text>
  <text x="800" y="272" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="116" fill="#f3f1ea">${title}</text>
  <text x="800" y="338" text-anchor="middle" font-family="ui-monospace, 'Courier New', monospace" font-size="24" fill="${accent}">${sub}</text>
  <line x1="672" y1="372" x2="928" y2="372" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const SLIDES = [
  {
    image: buildCover({
      index: '01',
      kicker: 'SECTION 3 / REGISTRATION',
      title: 'Registration',
      sub: 'Tailoring shop · Section 3 applies',
      accent: '#c8f065',
    }),
    caption: 'Registration — Section 3 applies to the tailoring establishment',
  },
  {
    image: buildCover({
      index: '02',
      kicker: 'G.O.Rt.No.383 / PARTIAL EXEMPTION',
      title: 'Up to 10',
      sub: 'Partial only · registration retained',
      accent: '#6fd6f7',
    }),
    caption: 'Partial exemption up to ten employees — registration provisions retained',
  },
  {
    image: buildCover({
      index: '03',
      kicker: 'G.O.Ms.No.8 / PROCEDURE',
      title: 'Intimation',
      sub: 'Self-registration · instant online service',
      accent: '#e7b45a',
    }),
    caption: 'Self-registration on intimation — issued instantly through the online service',
  },
  {
    image: buildCover({
      index: '04',
      kicker: 'SPECIAL PATHWAYS',
      title: 'Human review',
      sub: 'Conflict · Local check · Other state',
      accent: '#ff7061',
    }),
    caption: 'Human review — conflicts, local trade licence check and other states',
  },
];

export function PathwayAtlas() {
  const items = useMemo(() => SLIDES, []);
  return (
    <div className="relative mb-4 h-[210px] overflow-hidden rounded-card border border-line sm:h-[250px] lg:h-[280px]">
      <MorphField
        items={items}
        transition="melt"
        intensity={0.5}
        aberration={0.4}
        drift={0.4}
        duration={1.2}
        autoplay
        autoplayDelay={5.5}
        radius={16}
        overlayColor="#060708"
        showCaptions
        showControls
        showIndicators
      />
      <span className="pointer-events-none absolute left-5 top-4 z-10 rounded-full border border-line bg-bg/55 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-ink2 backdrop-blur">
        Pathway atlas · demo
      </span>
    </div>
  );
}
