import { lazy, Suspense } from 'react';

/**
 * Lazy entry points for the React Bits visual layers. Each effect is split
 * into its own chunk so the app shell stays light, and nothing loads until
 * a stage that needs it is rendered.
 */
type VisualProps = Record<string, any>;

const Balatro = lazy(() => import('./Balatro').then((m) => ({ default: m.default })));
const NeonGlyphs = lazy(() => import('./NeonGlyphs').then((m) => ({ default: m.default })));
const AeroShards = lazy(() => import('./AeroShards').then((m) => ({ default: m.default })));
const MorphSlider = lazy(() => import('./MorphSlider').then((m) => ({ default: m.default })));

export function PaintField(props: VisualProps) {
  return (
    <Suspense fallback={null}>
      <Balatro {...(props as any)} />
    </Suspense>
  );
}

export function GlyphField(props: VisualProps) {
  return (
    <Suspense fallback={null}>
      <NeonGlyphs {...(props as any)} />
    </Suspense>
  );
}

export function ShardField(props: VisualProps) {
  return (
    <Suspense fallback={null}>
      <AeroShards {...(props as any)} />
    </Suspense>
  );
}

export function MorphField(props: VisualProps) {
  return (
    <Suspense fallback={<div className="h-full w-full bg-[#0c0c0e]" />}>
      <MorphSlider {...(props as any)} />
    </Suspense>
  );
}
