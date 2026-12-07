import { PanelOverlap } from './PanelOverlap';
import React from 'react';
import { ArrowDown, ArrowRight, Lock, Printer, X } from 'lucide-react';
import {
  type ArtworkInfo,
  type ArtworkPlacement,
  type PanelPlanSummary,
  type Unit,
  type ZoneMetrics,
  type ZoneSplits,
  convertFromCm,
  formatDimension,
  formatNumber,
} from '../utils/muralMath';

interface PrintableGuideModalProps {
  open: boolean;
  onClose: () => void;
  wallWidthCm: number;
  wallHeightCm: number;
  unit: Unit;
  aspectDecimalLabel: string;
  aspectIntegerLabel: string | null;
  splits: ZoneSplits;
  zoneMetrics: ZoneMetrics;
  plan: PanelPlanSummary;
  overlapCm: number;
  trimBleedCm: number;
  artwork: ArtworkInfo | null;
  placement: ArtworkPlacement | null;
  areaLocked: boolean;
}

export const PrintableGuideModal: React.FC<PrintableGuideModalProps> = ({
  open,
  onClose,
  wallWidthCm,
  wallHeightCm,
  unit,
  aspectDecimalLabel,
  aspectIntegerLabel,
  splits,
  zoneMetrics,
  plan,
  overlapCm,
  trimBleedCm,
  artwork,
  placement,
  areaLocked,
}) => {
  if (!open) return null;

  const displayW = formatDimension(convertFromCm(wallWidthCm, unit), unit);
  const displayH = formatDimension(convertFromCm(wallHeightCm, unit), unit);
  const wallRatio = wallWidthCm / wallHeightCm;

  const formatPanelDim = (cmVal: number) => {
    const inUnit = convertFromCm(cmVal, unit);
    if (unit === 'cm') return `${formatNumber(cmVal, 'cm')} cm`;
    return `${formatNumber(inUnit, unit)} ${unit} (${cmVal.toFixed(1)} cm)`;
  };

  const instructions: string[] = [
    `Verify the wall surface is clean, dry, primed, and matches the locked dimensions of ${displayW} × ${displayH} (${plan.wallAreaSqM.toFixed(2)} m²).`,
    plan.orientationMode === 'horizontal'
      ? `Snap a horizontal laser or chalk level line across the wall width at ${formatNumber(plan.panels[0]?.coverHeightCm ?? wallHeightCm, 'cm')} cm from the ceiling to keep Landscape Panel P1 perfectly level.`
      : plan.orientationMode === 'mixed'
        ? `Mark the horizontal composition zone lines on the wall (${zoneMetrics.topPct}% Top / ${zoneMetrics.middlePct}% Middle / ${zoneMetrics.bottomPct}% Base) with a laser level before hanging mixed horizontal and vertical panels.`
        : `Snap a vertical plumb line ${formatNumber(plan.panels[0]?.coverWidthCm ?? wallWidthCm, 'cm')} cm from the left starting corner so Vertical Drop P1 hangs straight.`,
    `Lay out all ${plan.panelCount} numbered panels (P1–P${plan.panelCount}) in order on a clean floor to verify artwork continuity and ${overlapCm > 0 ? `${overlapCm} cm overlap per panel edge` : 'butt-joint edges'} before applying adhesive.`,
    plan.orientationMode === 'horizontal'
      ? 'Hang panels from top to bottom (P1 downward), smoothing air pockets outward from center with a soft felt squeegee.'
      : plan.orientationMode === 'mixed'
        ? 'Install full-width horizontal band panels first along the laser zone line, then hang vertical drops aligning key horizon features across the zone seam.'
        : 'Hang panels sequentially from left to right (P1 → P' +
          plan.panelCount +
          '), aligning middle focal horizon features across each vertical seam.',
    overlapCm > 0
      ? `Each panel has ${overlapCm} cm allowance per edge (${overlapCm * 2} cm where two untrimmed panels meet). Align the panel layout at each seam and trim ${trimBleedCm} cm perimeter bleed cleanly with a sharp snap-off blade.`
      : `Butt adjacent panel edges flush without stretching and trim the ${trimBleedCm} cm outer bleed cleanly at ceiling, baseboard, and side returns.`,
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Printable Wallpaper Applying Guide"
      className="print-only-container fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex justify-center items-start"
    >
      <div className="w-full max-w-[960px] bg-white rounded-xl border border-[#E4E4E0] shadow-xl overflow-hidden my-auto">
        {/* Modal Action Toolbar (hidden when printing) */}
        <div className="no-print sticky top-0 z-20 bg-white border-b border-[#E4E4E0] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#18181B] truncate">
              Wallpaper Applying Guide Preview
            </h2>
            {areaLocked && (
              <span className="inline-flex items-center gap-1 text-xs font-mono text-[#16A34A] whitespace-nowrap">
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Area Locked
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-[#2563EB] text-white text-xs sm:text-sm font-medium hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close printable guide"
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E4E4E0] text-[#52525B] hover:text-[#18181B] hover:bg-[#F4F4F2] transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Document Content */}
        <div className="printable-guide-sheet p-5 sm:p-8 space-y-6 bg-white text-[#18181B]">
          {/* Title & Project Spec Header */}
          <div className="border-b-2 border-[#18181B] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-[#52525B]">
                MuralGrid Production & Installation Sheet
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight mt-0.5">
                {artwork ? artwork.name : 'Custom Wall Mural Project'}
              </h1>
            </div>
            <div className="text-xs font-mono tabular-nums text-[#52525B] sm:text-right">
              <div>
                Wall: <strong className="text-[#18181B]">{displayW} × {displayH}</strong> ({wallWidthCm.toFixed(0)} × {wallHeightCm.toFixed(0)} cm)
              </div>
              <div>
                Area: <strong className="text-[#18181B]">{plan.wallAreaSqM.toFixed(2)} m²</strong> · Ratio {aspectDecimalLabel}
                {aspectIntegerLabel ? ` (${aspectIntegerLabel})` : ''}
              </div>
            </div>
          </div>

          {/* Production Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border border-[#E4E4E0] rounded-lg p-3.5 bg-[#FAF9F6] text-xs">
            <div>
              <div className="text-[#71717A]">Material</div>
              <div className="font-semibold mt-0.5">{plan.materialName}</div>
              <div className="font-mono tabular-nums text-[#52525B]">
                {plan.rollWidthCm} cm material · {plan.printWidthCm} cm printable · {plan.rollLengthM} m roll{plan.rollLengthEstimated ? ' (estimate)' : ''}
              </div>
            </div>
            <div>
              <div className="text-[#71717A]">Panel Layout Mix</div>
              <div className="font-semibold capitalize mt-0.5">{plan.orientationMode} Panels</div>
              <div className="font-mono tabular-nums text-[#52525B]">
                {plan.panelCount} panels ({plan.verticalCount}V / {plan.horizontalCount}H)
              </div>
            </div>
            <div>
              <div className="text-[#71717A]">Roll Consumption</div>
              <div className="font-mono tabular-nums font-semibold mt-0.5">
                {plan.rollsNeeded} {plan.rollsNeeded === 1 ? 'roll' : 'rolls'} ({plan.usedLinearM} m used)
              </div>
              <div className="font-mono tabular-nums text-[#52525B]">
                {plan.leftoverLinearM} m roll surplus · {plan.rollWastePct}% waste
              </div>
            </div>
            <div>
              <div className="text-[#71717A]">Seam & Bleed Spec</div>
              <div className="font-mono tabular-nums font-semibold mt-0.5">
                {overlapCm} cm overlap per edge · {trimBleedCm} cm bleed
              </div>
              <div className="font-mono tabular-nums text-[#52525B]">
                {plan.seamCount} internal {plan.seamCount === 1 ? 'seam' : 'seams'}
              </div>
            </div>
          </div>

          {/* Visual Scaled Panel Map */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-semibold text-[#18181B]">
                Wall Elevation & Panel Hanging Map
              </span>
              <span className="font-mono tabular-nums text-[#52525B]">
                Zones: Top {zoneMetrics.topPct}% ({formatDimension(zoneMetrics.topHeight, unit)}) ·
                Mid {zoneMetrics.middlePct}% ({formatDimension(zoneMetrics.middleHeight, unit)}) ·
                Base {zoneMetrics.bottomPct}% ({formatDimension(zoneMetrics.bottomHeight, unit)})
              </span>
            </div>

            <div className="w-full flex justify-center border border-[#E4E4E0] rounded-lg p-3 sm:p-4 bg-[#FAF9F6]">
              <div
                className="relative bg-white border-2 border-[#18181B] w-full max-w-[680px]"
                style={{ aspectRatio: `${wallRatio}` }}
              >
                <div className="absolute inset-0 overflow-hidden">
                  {artwork && placement && (
                    <img
                      src={artwork.src}
                      alt={artwork.name}
                      referrerPolicy="no-referrer"
                      style={{
                        position: 'absolute',
                        width: `${placement.widthPct}%`,
                        height: `${placement.heightPct}%`,
                        left: `${placement.leftPct}%`,
                        top: `${placement.topPct}%`,
                        maxWidth: 'none',
                        maxHeight: 'none',
                        opacity: 0.72,
                      }}
                    />
                  )}
                </div>

                {/* Zone Reference Hairlines */}
                <div
                  className="absolute inset-x-0 border-t border-dashed border-[#2563EB] pointer-events-none"
                  style={{ top: `${splits.topEndPct}%` }}
                />
                <div
                  className="absolute inset-x-0 border-t border-dashed border-[#2563EB] pointer-events-none"
                  style={{ top: `${splits.bottomStartPct}%` }}
                />

                {/* Panel Cuts & Numbering */}
                {plan.panels.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      left: `${p.leftPct}%`,
                      top: `${p.topPct}%`,
                      width: `${p.widthPct}%`,
                      height: `${p.heightPct}%`,
                    }}
                    className="absolute border border-[#18181B]/70 flex flex-col items-center justify-center p-1 text-center bg-white/15"
                  >
                    <PanelOverlap panel={p} />
                    <div className="relative inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/95 border border-[#18181B]/25 text-[10px] sm:text-xs font-mono font-semibold text-[#18181B] shadow-2xs">
                      <span>{p.id}</span>
                      {p.orientation === 'vertical' ? (
                        <ArrowDown className="w-3 h-3 text-[#52525B]" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="w-3 h-3 text-[#0D9488]" aria-hidden="true" />
                      )}
                    </div>
                    <span className="mt-0.5 px-1 rounded bg-white/90 text-[9px] font-mono tabular-nums text-[#52525B] hidden sm:inline">
                      {p.coverWidthCm.toFixed(0)}×{p.coverHeightCm.toFixed(0)} cm
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Panel Cut & Hanging Schedule Table */}
          <div className="space-y-2">
            <h3 className="font-display text-sm font-semibold text-[#18181B]">
              Panel Cut & Hanging Schedule
            </h3>
            <div className="overflow-x-auto border border-[#E4E4E0] rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-[#E4E4E0] text-[#52525B]">
                    <th className="py-2 px-3 font-medium">Panel</th>
                    <th className="py-2 px-3 font-medium">Orientation</th>
                    <th className="py-2 px-3 font-medium">Zone</th>
                    <th className="py-2 px-3 font-medium text-right">Wall Pos (X, Y)</th>
                    <th className="py-2 px-3 font-medium text-right">Net Coverage</th>
                    <th className="py-2 px-3 font-medium text-right">Cut Size (incl. bleed)</th>
                    <th className="py-2 px-3 font-medium text-right">Roll Length</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0EC] font-mono tabular-nums">
                  {plan.panels.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 px-3 font-semibold text-[#18181B]">{p.id}</td>
                      <td className="py-2 px-3 font-sans capitalize">
                        {p.orientation === 'vertical' ? 'Vertical Drop' : 'Horizontal Landscape'}
                      </td>
                      <td className="py-2 px-3 font-sans text-[#52525B]">{p.zoneLabel}</td>
                      <td className="py-2 px-3 text-right">
                        {p.xCm.toFixed(1)}, {p.yCm.toFixed(1)} cm
                      </td>
                      <td className="py-2 px-3 text-right">
                        {formatPanelDim(p.coverWidthCm)} × {formatPanelDim(p.coverHeightCm)}
                      </td>
                      <td className="py-2 px-3 text-right text-[#18181B]">
                        {p.cutWidthCm.toFixed(1)} × {p.cutHeightCm.toFixed(1)} cm
                      </td>
                      <td className="py-2 px-3 text-right">{p.rollLengthUsedM.toFixed(2)} m</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Step-by-Step Wallpaper Applying Guide */}
          <div className="space-y-2 pt-1">
            <h3 className="font-display text-sm font-semibold text-[#18181B]">
              Wallpaper Applying Instructions
            </h3>
            <ol className="space-y-1.5 text-xs sm:text-[13px] text-[#3F3F46] list-decimal list-inside">
              {instructions.map((step, i) => (
                <li key={i} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
