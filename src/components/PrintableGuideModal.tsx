import krearteLogo from '../assets/images/krearte-logo.webp';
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

const GUIDE_TEXT = {
  id: {
    preview: "Pratinjau Panduan Pemasangan Wallpaper",
    guide: "Panduan Produksi dan Pemasangan",
    locked: "Ukuran terkunci",
    language: "Bahasa PDF",
    print: "Cetak / Simpan PDF",
    close: "Tutup panduan cetak",
    untitled: "Proyek Mural",
    wall: "Dinding",
    area: "Luas",
    ratio: "Rasio",
    material: "Bahan",
    printable: "area cetak",
    rollLength: "panjang rol",
    estimate: "estimasi",
    layout: "Susunan Panel",
    vertical: "Panel Vertikal",
    mixed: "Panel Campuran",
    panels: "panel",
    rollUsage: "Kebutuhan Rol",
    roll: "rol",
    rolls: "rol",
    used: "terpakai",
    surplus: "sisa rol",
    waste: "limbah",
    seamSpec: "Sambungan dan Lebihan Potong",
    overlap: "overlap per sisi",
    bleed: "lebihan potong",
    seam: "sambungan antarpanel",
    seams: "sambungan antarpanel",
    map: "Peta Dinding dan Urutan Panel",
    zones: "Zona",
    top: "Atas",
    middle: "Tengah",
    bottom: "Bawah",
    schedule: "Daftar Potong dan Pemasangan Panel",
    panel: "Panel",
    orientation: "Orientasi",
    zone: "Zona",
    position: "Posisi (X, Y)",
    coverage: "Ukuran Bersih",
    cut: "Ukuran Potong",
    length: "Panjang Rol",
    verticalDrop: "Vertikal",
    horizontalDrop: "Horizontal",
    fullHeight: "Sepanjang Tinggi Dinding",
    instructions: "Langkah Pemasangan Wallpaper",
  },
  en: {
    preview: "Wallpaper Installation Guide Preview",
    guide: "Production and Installation Guide",
    locked: "Dimensions locked",
    language: "PDF language",
    print: "Print / Save PDF",
    close: "Close printable guide",
    untitled: "Mural Project",
    wall: "Wall",
    area: "Area",
    ratio: "Ratio",
    material: "Material",
    printable: "printable",
    rollLength: "roll length",
    estimate: "estimate",
    layout: "Panel Layout",
    vertical: "Vertical Panels",
    mixed: "Mixed Panels",
    panels: "panels",
    rollUsage: "Roll Consumption",
    roll: "roll",
    rolls: "rolls",
    used: "used",
    surplus: "roll surplus",
    waste: "waste",
    seamSpec: "Seams and Trim Allowance",
    overlap: "overlap per edge",
    bleed: "trim allowance",
    seam: "internal seam",
    seams: "internal seams",
    map: "Wall Elevation and Panel Hanging Map",
    zones: "Zones",
    top: "Top",
    middle: "Middle",
    bottom: "Bottom",
    schedule: "Panel Cut and Hanging Schedule",
    panel: "Panel",
    orientation: "Orientation",
    zone: "Zone",
    position: "Wall Pos (X, Y)",
    coverage: "Net Coverage",
    cut: "Cut Size",
    length: "Roll Length",
    verticalDrop: "Vertical Drop",
    horizontalDrop: "Horizontal Landscape",
    fullHeight: "Full Height Drop",
    instructions: "Wallpaper Installation Instructions",
  },
} as const;

interface PrintableGuideModalProps {
  open: boolean;
  projectName: string;
  language: 'id' | 'en';
  onLanguageChange: (language: 'id' | 'en') => void;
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
  projectName,
  language,
  onLanguageChange,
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

  const t = GUIDE_TEXT[language];
  const zoneNames: Record<string, string> = { Top: t.top, Middle: t.middle, Bottom: t.bottom };
  const formatZone = (label: string) => {
    if (label === 'Full Height Drop') return t.fullHeight;
    if (language === 'en') return label;
    return t.zone + ' ' + label.split(' + ').map((name) =>
      zoneNames[name.replace(/ Zone$/, '')] ?? name
    ).join(' + ');
  };

  const displayW = formatDimension(convertFromCm(wallWidthCm, unit), unit);
  const displayH = formatDimension(convertFromCm(wallHeightCm, unit), unit);
  const wallRatio = wallWidthCm / wallHeightCm;

  const formatPanelDim = (cmVal: number) => {
    const inUnit = convertFromCm(cmVal, unit);
    if (unit === 'cm') return `${formatNumber(cmVal, 'cm')} cm`;
    return `${formatNumber(inUnit, unit)} ${unit} (${cmVal.toFixed(1)} cm)`;
  };

  const instructions = language === 'id' ? [
    `Pastikan permukaan dinding bersih, kering, sudah diberi primer, dan sesuai ukuran ${displayW} × ${displayH} (${plan.wallAreaSqM.toFixed(2)} m²).`,
    plan.orientationMode === 'mixed'
      ? `Tandai batas zona horizontal dengan laser level sebelum pemasangan (atas ${zoneMetrics.topPct}%, tengah ${zoneMetrics.middlePct}%, bawah ${zoneMetrics.bottomPct}%).`
      : `Buat garis acuan vertikal ${formatNumber(plan.panels[0]?.coverWidthCm ?? wallWidthCm, 'cm')} cm dari sisi kiri agar panel P1 terpasang lurus.`,
    `Susun ${plan.panelCount} panel sesuai nomor di lantai yang bersih. Periksa kesinambungan gambar${overlapCm > 0 ? ` dan pastikan ada overlap ${overlapCm} cm di tiap sisi panel` : ''} sebelum memasang.`,
    plan.orientationMode === 'mixed'
      ? 'Pasang panel horizontal mengikuti garis zona, lalu pasang panel vertikal dengan menyelaraskan gambar di setiap sambungan.'
      : `Pasang panel dari kiri ke kanan (P1 hingga P${plan.panelCount}) sambil menyelaraskan gambar di setiap sambungan.`,
    overlapCm > 0
      ? `Overlap ${overlapCm} cm per sisi menghasilkan ${overlapCm * 2} cm area tumpang tindih pada sambungan sebelum dipotong. Rapikan lebihan potong ${trimBleedCm} cm di tepi dinding.`
      : `Rapatkan tepi panel yang bersebelahan tanpa menarik material, lalu rapikan lebihan potong ${trimBleedCm} cm di tepi dinding.`,
  ] : [
    `Verify the wall surface is clean, dry, primed, and matches the locked dimensions of ${displayW} × ${displayH} (${plan.wallAreaSqM.toFixed(2)} m²).`,
    plan.orientationMode === 'mixed'
      ? `Mark the horizontal composition zone lines on the wall (${zoneMetrics.topPct}% Top / ${zoneMetrics.middlePct}% Mid / ${zoneMetrics.bottomPct}% Base) with a laser level before hanging mixed horizontal and vertical panels.`
      : `Snap a vertical plumb line ${formatNumber(plan.panels[0]?.coverWidthCm ?? wallWidthCm, 'cm')} cm from the left starting corner so Vertical Drop P1 hangs straight.`,
    `Lay out all ${plan.panelCount} numbered panels (P1–P${plan.panelCount}) in order on a clean floor to verify artwork continuity and ${overlapCm > 0 ? `${overlapCm} cm overlap per panel edge` : 'butt-joint edges'} before applying adhesive.`,
    plan.orientationMode === 'mixed'
      ? 'Install full-width horizontal band panels first along the laser zone line, then hang vertical drops aligning key horizon features across the zone seam.'
      : `Hang panels sequentially from left to right (P1 → P${plan.panelCount}), aligning middle focal horizon features across each vertical seam.`,
    overlapCm > 0
      ? `Each panel has ${overlapCm} cm allowance per edge (${overlapCm * 2} cm where two untrimmed panels meet). Align the panel layout at each seam and trim ${trimBleedCm} cm perimeter bleed cleanly with a sharp snap-off blade.`
      : `Butt adjacent panel edges flush without stretching and trim the ${trimBleedCm} cm outer bleed cleanly at ceiling, baseboard, and side returns.`,
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.preview}
      lang={language}
      className="print-only-container fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex justify-center items-start"
    >
      <div className="w-full max-w-[960px] bg-white rounded-xl border border-[#E4E4E0] shadow-xl overflow-hidden my-auto print:m-0 print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
        {/* Modal Action Toolbar (hidden when printing) */}
        <div className="no-print sticky top-0 z-20 bg-white border-b border-[#E4E4E0] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#18181B] truncate">
              {t.preview}
            </h2>
            {areaLocked && (
              <span className="inline-flex items-center gap-1 text-xs font-mono text-[#16A34A] whitespace-nowrap">
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                {t.locked}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="print-language" className="text-xs font-medium">{t.language}</label>
            <select
              id="print-language"
              value={language}
              onChange={(event) => onLanguageChange(event.target.value === 'en' ? 'en' : 'id')}
              className="min-h-[40px] rounded-md border border-[#D4D4CE] bg-white px-2 text-sm"
            >
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
            </select>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-[#2563EB] text-white text-xs sm:text-sm font-medium hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>{t.print}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E4E4E0] text-[#52525B] hover:text-[#18181B] hover:bg-[#F4F4F2] transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Document Content */}
        <div className="printable-guide-sheet p-5 sm:p-8 space-y-6 bg-white print:space-y-4 text-[#18181B]">
          {/* Title & Project Spec Header */}
          <div className="border-b-2 border-[#18181B] pb-4 print:break-inside-avoid print:pb-2 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <img src={krearteLogo} alt="" width={76} height={48} className="h-auto w-[76px] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0B3B54]">Krearte Mural Grid</p>
                <p className="text-xs text-[#52525B]">{t.guide}</p>
                <h1 className="mt-1 break-words font-display text-xl font-bold tracking-tight sm:text-2xl">
                  {projectName || t.untitled}
                </h1>
              </div>
            </div>
            <div className="text-xs font-mono tabular-nums text-[#52525B] sm:text-right">
              <div>
                {t.wall}: <strong className="text-[#18181B]">{displayW} × {displayH}</strong> {unit !== 'cm' && ` (${wallWidthCm.toFixed(0)} × ${wallHeightCm.toFixed(0)} cm)`}
              </div>
              <div>
                {t.area}: <strong className="text-[#18181B]">{plan.wallAreaSqM.toFixed(2)} m²</strong> · {t.ratio} {aspectDecimalLabel}
                {aspectIntegerLabel ? ` (${aspectIntegerLabel})` : ''}
              </div>
            </div>
          </div>

          {/* Production Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print:break-inside-avoid border border-[#E4E4E0] rounded-lg p-3.5 bg-[#FAF9F6] text-xs">
            <div>
              <div className="text-[#71717A]">{t.material}</div>
              <div className="font-semibold mt-0.5">{plan.materialName}</div>
              <div className="font-mono tabular-nums text-[#52525B]">
                {plan.rollWidthCm} cm {t.material.toLowerCase()} · {plan.printWidthCm} cm {t.printable} · {plan.rollLengthM} m {t.rollLength}{plan.rollLengthEstimated ? ` (${t.estimate})` : ''}
              </div>
            </div>
            <div>
              <div className="text-[#71717A]">{t.layout}</div>
              <div className="font-semibold capitalize mt-0.5">{plan.orientationMode === 'vertical' ? t.vertical : t.mixed}</div>
              <div className="font-mono tabular-nums text-[#52525B]">
                {plan.panelCount} {t.panels} ({plan.verticalCount}V / {plan.horizontalCount}H)
              </div>
            </div>
            <div>
              <div className="text-[#71717A]">{t.rollUsage}</div>
              <div className="font-mono tabular-nums font-semibold mt-0.5">
                {plan.rollsNeeded} {plan.rollsNeeded === 1 ? t.roll : t.rolls} ({plan.usedLinearM} m {t.used})
              </div>
              <div className="font-mono tabular-nums text-[#52525B]">
                {plan.leftoverLinearM} m {t.surplus} · {plan.rollWastePct}% {t.waste}
              </div>
            </div>
            <div>
              <div className="text-[#71717A]">{t.seamSpec}</div>
              <div className="font-mono tabular-nums font-semibold mt-0.5">
                {overlapCm} cm {t.overlap} · {trimBleedCm} cm {t.bleed}
              </div>
              <div className="font-mono tabular-nums text-[#52525B]">
                {plan.seamCount} {plan.seamCount === 1 ? t.seam : t.seams}
              </div>
            </div>
          </div>

          {/* Visual Scaled Panel Map */}
          <div className="space-y-2 print:break-inside-avoid">
            <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
              <span className="font-display font-semibold text-[#18181B]">
                {t.map}
              </span>
              <span className="font-mono tabular-nums text-[#52525B]">
                {t.zones}: {t.top} {zoneMetrics.topPct}% ({formatDimension(zoneMetrics.topHeight, unit)}) ·
                {t.middle} {zoneMetrics.middlePct}% ({formatDimension(zoneMetrics.middleHeight, unit)}) ·
                {t.bottom} {zoneMetrics.bottomPct}% ({formatDimension(zoneMetrics.bottomHeight, unit)})
              </span>
            </div>

            <div className="w-full flex justify-center border border-[#E4E4E0] rounded-lg p-3 sm:p-4 bg-[#FAF9F6]">
              <div
                className="relative bg-white border-2 border-[#18181B] w-full max-w-[680px] print:max-w-[480px]"
                style={{ aspectRatio: `${wallRatio}` }}
              >
                <div className="absolute inset-0 overflow-hidden">
                  {artwork && placement && (
                    <img
                      src={artwork.src}
                      alt={projectName || t.untitled}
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

                {plan.orientationMode === 'mixed' && (
                  <>
                    <div
                      className="absolute inset-x-0 border-t border-dashed border-[#52525B]/60 pointer-events-none"
                      style={{ top: `${splits.topEndPct}%` }}
                    />
                    <div
                      className="absolute inset-x-0 border-t border-dashed border-[#52525B]/60 pointer-events-none"
                      style={{ top: `${splits.bottomStartPct}%` }}
                    />
                  </>
                )}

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
                        <ArrowDown className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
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
              {t.schedule}
            </h3>
            <div className="overflow-x-auto print:overflow-visible border border-[#E4E4E0] rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-[#E4E4E0] text-[#52525B]">
                    <th className="py-2 px-3 print:py-1.5 print:px-2 font-medium">{t.panel}</th>
                    <th className="py-2 px-3 print:py-1.5 print:px-2 font-medium">{t.orientation}</th>
                    <th className="py-2 px-3 print:py-1.5 print:px-2 font-medium">{t.zone}</th>
                    <th className="py-2 px-3 print:py-1.5 print:px-2 font-medium text-right">{t.position}</th>
                    <th className="py-2 px-3 print:py-1.5 print:px-2 font-medium text-right">{t.coverage}</th>
                    <th className="py-2 px-3 print:py-1.5 print:px-2 font-medium text-right">{t.cut}</th>
                    <th className="py-2 px-3 print:py-1.5 print:px-2 font-medium text-right">{t.length}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0EC] font-mono tabular-nums">
                  {plan.panels.map((p) => (
                    <tr key={p.id} className="print:break-inside-avoid">
                      <td className="py-2 px-3 print:py-1.5 print:px-2 font-semibold text-[#18181B]">{p.id}</td>
                      <td className="py-2 px-3 print:py-1.5 print:px-2 font-sans capitalize">
                        {p.orientation === 'vertical' ? t.verticalDrop : t.horizontalDrop}
                      </td>
                      <td className="py-2 px-3 print:py-1.5 print:px-2 font-sans text-[#52525B]">{formatZone(p.zoneLabel)}</td>
                      <td className="py-2 px-3 print:py-1.5 print:px-2 text-right">
                        {p.xCm.toFixed(1)}, {p.yCm.toFixed(1)} cm
                      </td>
                      <td className="py-2 px-3 print:py-1.5 print:px-2 text-right">
                        {formatPanelDim(p.coverWidthCm)} × {formatPanelDim(p.coverHeightCm)}
                      </td>
                      <td className="py-2 px-3 print:py-1.5 print:px-2 text-right text-[#18181B]">
                        {p.cutWidthCm.toFixed(1)} × {p.cutHeightCm.toFixed(1)} cm
                      </td>
                      <td className="py-2 px-3 print:py-1.5 print:px-2 text-right">{p.rollLengthUsedM.toFixed(2)} m</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Step-by-Step Wallpaper Applying Guide */}
          <div className="space-y-2 pt-1 print:break-inside-avoid">
            <h3 className="font-display text-sm font-semibold text-[#18181B]">
              {t.instructions}
            </h3>
            <ol className="space-y-1.5 text-xs sm:text-[13px] text-[#3F3F46] list-decimal list-inside">
              {instructions.map((step, i) => (
                <li key={i} className="leading-relaxed print:break-inside-avoid">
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
