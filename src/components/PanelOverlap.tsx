import type { MuralPanel } from '../utils/muralMath';

export function PanelOverlap({ panel }: { panel: MuralPanel }) {
  if (panel.overlapCm === 0) return null;

  const x = (panel.overlapCm / panel.coverWidthCm) * 100;
  const y = (panel.overlapCm / panel.coverHeightCm) * 100;
  return (
    <div
      aria-hidden="true"
      data-overlap-edge={panel.overlapCm}
      className="pointer-events-none absolute border border-violet-600 bg-violet-400/15"
      style={{
        left: `-${x}%`,
        right: `-${x}%`,
        top: `-${y}%`,
        bottom: `-${y}%`,
      }}
    />
  );
}
