import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FlipHorizontal2,
  Grid,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  Plus,
  Printer,
  Ruler,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  type ArtworkInfo,
  type ArtworkPlacement,
  type ExtensionMode,
  type FitMode,
  type MaterialSpec,
  type PanelOrientationMode,
  type PanelPlanSummary,
  type PlannerView,
  type Unit,
  type ZoneMetrics,
  type ZoneSplits,
  UNIT_LABELS,
  calculateAreaSqFeet,
  calculateAreaSqMeters,
  clampZoneSplits,
  convertUnit,
  formatDimension,
  formatNumber,
} from '../utils/muralMath';

export type MobileControlTab = 'dimensions' | 'zones' | 'panels' | 'artwork' | 'extensions';

export interface AiPanelRecommendation {
  recommendedMaterialId: string;
  recommendedOrientation: PanelOrientationMode;
  headline: string;
  reasoning: string;
  installationTip: string;
}

interface PlannerControlsProps {
  unit: Unit;
  onUnitChange: (nextUnit: Unit) => void;
  widthInput: string;
  heightInput: string;
  onWidthInputChange: (val: string) => void;
  onHeightInputChange: (val: string) => void;
  dimensionError?: string;
  wallWidth: number;
  wallHeight: number;
  aspectDecimalLabel: string;
  aspectIntegerLabel: string | null;
  onApplyPresetWall: (wCm: number, hCm: number) => void;
  areaLocked: boolean;
  onToggleAreaLock: () => void;

  splits: ZoneSplits;
  zoneMetrics: ZoneMetrics;
  onSplitsChange: (next: ZoneSplits) => void;

  materials: MaterialSpec[];
  selectedMaterialId: string;
  onSelectMaterial: (id: string) => void;
  onAddMaterial: (mat: Omit<MaterialSpec, 'id'>) => void;
  orientationMode: PanelOrientationMode;
  onOrientationModeChange: (mode: PanelOrientationMode) => void;
  overlapCm: number;
  overlapDisabled: boolean;
  onOverlapChange: (cm: number) => void;
  trimBleedCm: number;
  onTrimBleedChange: (cm: number) => void;
  activePlan: PanelPlanSummary;
  showPanelOverlay: boolean;
  onTogglePanelOverlay: () => void;
  onRequestAiSuggestion: () => void;
  aiLoading: boolean;
  aiError: string | null;
  aiSuggestion: AiPanelRecommendation | null;
  onApplyAiSuggestion: () => void;
  onOpenPrintGuide: () => void;

  artwork: ArtworkInfo | null;
  placement: ArtworkPlacement | null;
  artworkAspectLabel: string | null;
  uploadError: string | null;
  onUploadClick: () => void;
  onFileDrop: (file: File) => void;
  onLoadSample: () => void;
  onClearArtwork: () => void;
  fitMode: FitMode;
  onFitModeChange: (mode: FitMode) => void;

  activeView: PlannerView;
  onViewChange: (view: PlannerView) => void;
  extensionWidthPct: number;
  onExtensionWidthChange: (pct: number) => void;
  extensionMode: ExtensionMode;
  onExtensionModeChange: (mode: ExtensionMode) => void;
  seamZoom: 1 | 2 | 4;
  onSeamZoomChange: (zoom: 1 | 2 | 4) => void;
  seamPanYPct: number;
  onSeamPanYChange: (val: number) => void;
  showSeamLine: boolean;
  onToggleSeamLine: () => void;
  seamDeltaLabel: string | null;
}

const WALL_PRESETS_CM = [
  { label: '360 × 240 cm', w: 360, h: 240 },
  { label: '480 × 270 cm', w: 480, h: 270 },
  { label: '600 × 300 cm', w: 600, h: 300 },
  { label: '240 × 360 cm', w: 240, h: 360 },
];

const ZONE_PRESETS: Array<{ label: string; topEndPct: number; bottomStartPct: number }> = [
  { label: '25 / 50 / 25', topEndPct: 25, bottomStartPct: 75 },
  { label: '33 / 34 / 33', topEndPct: 33.3, bottomStartPct: 66.7 },
  { label: '40 / 40 / 20', topEndPct: 40, bottomStartPct: 80 },
  { label: '20 / 45 / 35', topEndPct: 20, bottomStartPct: 65 },
];

export const PlannerControls: React.FC<PlannerControlsProps> = ({
  unit,
  onUnitChange,
  widthInput,
  heightInput,
  onWidthInputChange,
  onHeightInputChange,
  dimensionError,
  wallWidth,
  wallHeight,
  aspectDecimalLabel,
  aspectIntegerLabel,
  onApplyPresetWall,
  areaLocked,
  onToggleAreaLock,
  splits,
  zoneMetrics,
  onSplitsChange,
  materials,
  selectedMaterialId,
  onSelectMaterial,
  onAddMaterial,
  orientationMode,
  onOrientationModeChange,
  overlapCm,
  overlapDisabled,
  onOverlapChange,
  trimBleedCm,
  onTrimBleedChange,
  activePlan,
  showPanelOverlay,
  onTogglePanelOverlay,
  onRequestAiSuggestion,
  aiLoading,
  aiError,
  aiSuggestion,
  onApplyAiSuggestion,
  onOpenPrintGuide,
  artwork,
  placement,
  artworkAspectLabel,
  uploadError,
  onUploadClick,
  onFileDrop,
  onLoadSample,
  onClearArtwork,
  fitMode,
  onFitModeChange,
  activeView,
  onViewChange,
  extensionWidthPct,
  onExtensionWidthChange,
  extensionMode,
  onExtensionModeChange,
  seamZoom,
  onSeamZoomChange,
  seamPanYPct,
  onSeamPanYChange,
  showSeamLine,
  onToggleSeamLine,
  seamDeltaLabel,
}) => {
  const [mobileTab, setMobileTab] = useState<MobileControlTab>('dimensions');
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [showAddMat, setShowAddMat] = useState(false);
  const [newMatName, setNewMatName] = useState('');
  const [newMatWidthCm, setNewMatWidthCm] = useState('120');
  const [newMatLengthM, setNewMatLengthM] = useState('20');
  const [matFormError, setMatFormError] = useState<string | null>(null);

  const materialGroups = new Map<string, MaterialSpec[]>();
  for (const material of materials) {
    const group = material.category ?? 'Custom';
    const entries = materialGroups.get(group) ?? [];
    entries.push(material);
    materialGroups.set(group, entries);
  }
  const areaSqM = calculateAreaSqMeters(wallWidth, wallHeight, unit);
  const areaSqFt = calculateAreaSqFeet(wallWidth, wallHeight, unit);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileDrop(file);
    }
  };

  const handleMiddleAdjust = (newMiddlePct: number) => {
    if (areaLocked) return;
    const clampedMiddle = Math.max(5, Math.min(90, newMiddlePct));
    const center = (splits.topEndPct + splits.bottomStartPct) / 2;
    let nextTop = center - clampedMiddle / 2;
    let nextBottom = center + clampedMiddle / 2;
    if (nextTop < 5) {
      nextBottom += 5 - nextTop;
      nextTop = 5;
    }
    if (nextBottom > 95) {
      nextTop -= nextBottom - 95;
      nextBottom = 95;
    }
    onSplitsChange(clampZoneSplits({ topEndPct: nextTop, bottomStartPct: nextBottom }));
  };

  const handleCreateMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number.parseFloat(newMatWidthCm);
    const l = Number.parseFloat(newMatLengthM);
    if (!newMatName.trim()) {
      setMatFormError('Enter a material name.');
      return;
    }
    if (!Number.isFinite(w) || w < 20 || w > 320) {
      setMatFormError('Roll width must be between 20 and 320 cm.');
      return;
    }
    if (!Number.isFinite(l) || l < 2 || l > 100) {
      setMatFormError('Roll length must be between 2 and 100 m.');
      return;
    }
    setMatFormError(null);
    onAddMaterial({
      name: newMatName.trim(),
      rollWidthCm: Number(w.toFixed(1)),
      rollLengthM: Number(l.toFixed(1)),
      finishNote: 'Custom shop roll',
    });
    setNewMatName('');
    setShowAddMat(false);
  };

  const sectionVisible = (tab: MobileControlTab) =>
    mobileTab === tab ? 'block' : 'hidden lg:block';

  return (
    <aside
      aria-label="Mural layout controls"
      className="no-print bg-white border border-[#E4E4E0] rounded-xl overflow-hidden flex flex-col"
    >
      {/* Mobile Control Group Selector */}
      <div className="lg:hidden grid grid-cols-5 border-b border-[#E4E4E0] bg-[#FAF9F6]">
        {(
          [
            { id: 'dimensions', label: 'Wall', icon: Ruler },
            { id: 'zones', label: 'Zones', icon: Layers },
            { id: 'panels', label: 'Panels', icon: Grid },
            { id: 'artwork', label: 'Art', icon: Upload },
            { id: 'extensions', label: 'Edges', icon: FlipHorizontal2 },
          ] as Array<{
            id: MobileControlTab;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
          }>
        ).map((item) => {
          const Icon = item.icon;
          const active = mobileTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMobileTab(item.id)}
              className={`min-h-[48px] px-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium border-b-2 transition-colors ${
                active
                  ? 'border-[#2563EB] text-[#2563EB] bg-white'
                  : 'border-transparent text-[#52525B]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="divide-y divide-[#E4E4E0]">
        {/* SECTION 1: Wall Dimensions & Area Lock */}
        <div className={`p-4 sm:p-5 space-y-4 ${sectionVisible('dimensions')}`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#18181B]">Wall Dimensions</h2>
            <div className="flex items-center gap-0.5 p-0.5 bg-[#F4F4F2] rounded-lg border border-[#E4E4E0]">
              {(['cm', 'm', 'in', 'ft'] as Unit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onUnitChange(u)}
                  className={`px-2.5 min-h-[30px] text-xs font-mono rounded-md transition-colors ${
                    unit === u
                      ? 'bg-white text-[#18181B] font-semibold shadow-2xs'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="wall-width-input"
                className="block text-xs font-medium text-[#52525B] mb-1.5"
              >
                Width ({UNIT_LABELS[unit]})
              </label>
              <input
                id="wall-width-input"
                type="text"
                inputMode="decimal"
                disabled={areaLocked}
                value={widthInput}
                onChange={(e) => onWidthInputChange(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4D4CE] bg-white disabled:bg-[#F4F4F2] disabled:text-[#71717A] font-mono text-sm tabular-nums text-[#18181B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              />
            </div>

            <div>
              <label
                htmlFor="wall-height-input"
                className="block text-xs font-medium text-[#52525B] mb-1.5"
              >
                Height ({UNIT_LABELS[unit]})
              </label>
              <input
                id="wall-height-input"
                type="text"
                inputMode="decimal"
                disabled={areaLocked}
                value={heightInput}
                onChange={(e) => onHeightInputChange(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4D4CE] bg-white disabled:bg-[#F4F4F2] disabled:text-[#71717A] font-mono text-sm tabular-nums text-[#18181B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              />
            </div>
          </div>

          {dimensionError && (
            <div
              role="alert"
              className="flex items-start gap-2 text-xs text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{dimensionError}</span>
            </div>
          )}

          {/* Quick Wall Presets */}
          <div className="space-y-1.5">
            <span className="block text-xs text-[#71717A]">Common wall formats</span>
            <div className="grid grid-cols-2 gap-1.5">
              {WALL_PRESETS_CM.map((preset) => {
                const displayW = formatNumber(convertUnit(preset.w, 'cm', unit), unit);
                const displayH = formatNumber(convertUnit(preset.h, 'cm', unit), unit);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={areaLocked}
                    onClick={() => onApplyPresetWall(preset.w, preset.h)}
                    className="min-h-[36px] px-2.5 rounded-lg border border-[#E4E4E0] bg-[#FAF9F6] hover:bg-[#F4F4F2] disabled:opacity-50 text-xs font-mono tabular-nums text-[#18181B] transition-colors text-left truncate"
                  >
                    {displayW} × {displayH} {unit}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Summary Specs + Area Lock Control */}
          <div className="pt-2 border-t border-[#F0F0EC] grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-[#71717A]">Aspect Ratio</div>
              <div className="font-mono tabular-nums font-medium text-[#18181B] mt-0.5">
                {aspectDecimalLabel}
                {aspectIntegerLabel ? ` (${aspectIntegerLabel})` : ''}
              </div>
            </div>
            <div>
              <div className="text-[#71717A]">Surface Area</div>
              <div className="font-mono tabular-nums font-medium text-[#18181B] mt-0.5">
                {areaSqM.toFixed(2)} m² · {areaSqFt.toFixed(1)} ft²
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleAreaLock}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-lg border text-xs font-medium transition-colors ${
                areaLocked
                  ? 'border-[#16A34A]/40 bg-[#F0FDF4] text-[#15803D]'
                  : 'border-[#D4D4CE] bg-white text-[#18181B] hover:bg-[#F4F4F2]'
              }`}
            >
              {areaLocked ? (
                <>
                  <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Area Locked (Unlock)</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lock Wall Area</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenPrintGuide}
              disabled={!activePlan.installationAllowed}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-lg bg-[#18181B] text-white text-xs font-medium hover:bg-[#27272A] transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print Guide</span>
            </button>
          </div>
        </div>

        {/* SECTION 2: Composition Zones (Top / Middle / Bottom) */}
        <div className={`p-4 sm:p-5 space-y-4 ${sectionVisible('zones')}`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#18181B]">
              Composition Zones
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#52525B]">
              {areaLocked ? 'Locked · ' : ''}Total {formatDimension(wallHeight, unit)}
            </span>
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="zone-top-slider" className="font-medium text-[#18181B]">
                  Top Zone
                </label>
                <span className="font-mono tabular-nums text-[#52525B]">
                  {zoneMetrics.topPct}% · {formatDimension(zoneMetrics.topHeight, unit)}
                </span>
              </div>
              <input
                id="zone-top-slider"
                type="range"
                disabled={areaLocked}
                min={5}
                max={Math.max(5, Number((splits.bottomStartPct - 5).toFixed(1)))}
                step={0.5}
                value={splits.topEndPct}
                onChange={(e) =>
                  onSplitsChange(
                    clampZoneSplits({
                      topEndPct: Number.parseFloat(e.target.value),
                      bottomStartPct: splits.bottomStartPct,
                    })
                  )
                }
                className="studio-slider w-full disabled:opacity-50"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="zone-middle-slider" className="font-medium text-[#18181B]">
                  Middle Zone
                </label>
                <span className="font-mono tabular-nums text-[#52525B]">
                  {zoneMetrics.middlePct}% · {formatDimension(zoneMetrics.middleHeight, unit)}
                </span>
              </div>
              <input
                id="zone-middle-slider"
                type="range"
                disabled={areaLocked}
                min={5}
                max={90}
                step={0.5}
                value={zoneMetrics.middlePct}
                onChange={(e) => handleMiddleAdjust(Number.parseFloat(e.target.value))}
                className="studio-slider w-full disabled:opacity-50"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="zone-bottom-slider" className="font-medium text-[#18181B]">
                  Bottom Zone
                </label>
                <span className="font-mono tabular-nums text-[#52525B]">
                  {zoneMetrics.bottomPct}% · {formatDimension(zoneMetrics.bottomHeight, unit)}
                </span>
              </div>
              <input
                id="zone-bottom-slider"
                type="range"
                disabled={areaLocked}
                min={5}
                max={Math.max(5, Number((95 - splits.topEndPct).toFixed(1)))}
                step={0.5}
                value={zoneMetrics.bottomPct}
                onChange={(e) => {
                  const newBottomPct = Number.parseFloat(e.target.value);
                  onSplitsChange(
                    clampZoneSplits({
                      topEndPct: splits.topEndPct,
                      bottomStartPct: 100 - newBottomPct,
                    })
                  );
                }}
                className="studio-slider w-full disabled:opacity-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {ZONE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                disabled={areaLocked}
                onClick={() =>
                  onSplitsChange(
                    clampZoneSplits({
                      topEndPct: p.topEndPct,
                      bottomStartPct: p.bottomStartPct,
                    })
                  )
                }
                className="min-h-[34px] px-2.5 rounded-lg border border-[#E4E4E0] bg-[#FAF9F6] hover:bg-[#F4F4F2] disabled:opacity-50 text-xs font-mono tabular-nums text-[#18181B] transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* SECTION 3: Panel Mix, Material Lengths & AI Advisor */}
        <div className={`p-4 sm:p-5 space-y-4 ${sectionVisible('panels')}`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#18181B]">
              Panel Mix & Materials
            </h2>
            <button
              type="button"
              onClick={onTogglePanelOverlay}
              className={`text-xs font-medium whitespace-nowrap ${
                showPanelOverlay ? 'text-[#2563EB]' : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              {showPanelOverlay ? 'Overlay On' : 'Show on Canvas'}
            </button>
          </div>

          {/* Panel Orientation Mode */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#52525B]">Panel Orientation</span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F4F2] rounded-lg border border-[#E4E4E0]">
              {(
                [
                  { id: 'vertical', label: 'Vertical' },
                  { id: 'mixed', label: 'Mixed Mix' },
                ] as Array<{ id: PanelOrientationMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onOrientationModeChange(m.id)}
                  className={`min-h-[34px] px-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    orientationMode === m.id
                      ? 'bg-white text-[#18181B] shadow-2xs'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Overlap & Bleed */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label htmlFor="overlap-select" className="block text-[#52525B] mb-1">
                Overlap per Edge
              </label>
              <select
                id="overlap-select"
                disabled={overlapDisabled}
                value={overlapCm}
                onChange={(e) => onOverlapChange(Number.parseFloat(e.target.value))}
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#D4D4CE] bg-white font-mono text-xs text-[#18181B]"
              >
                <option value={0}>0 cm (No overlap)</option>
                <option value={1.5}>1.5 cm per edge</option>
                <option value={2}>2.0 cm per edge</option>
                <option value={3}>3.0 cm per edge</option>
              </select>
            </div>
            <div>
              <label htmlFor="bleed-select" className="block text-[#52525B] mb-1">
                Edge Trim Bleed
              </label>
              <select
                id="bleed-select"
                value={trimBleedCm}
                onChange={(e) => onTrimBleedChange(Number.parseFloat(e.target.value))}
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#D4D4CE] bg-white font-mono text-xs text-[#18181B]"
              >
                <option value={0}>0 cm (Exact)</option>
                <option value={2}>2.0 cm bleed</option>
                <option value={3}>3.0 cm bleed</option>
              </select>
            </div>
          </div>

          {/* Material Roll Catalog with Live Roll Usage */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#52525B]">Materials & Roll Lengths</span>
              <button
                type="button"
                onClick={() => setShowAddMat((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[#2563EB] font-medium hover:underline"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{showAddMat ? 'Cancel' : 'Add Material'}</span>
              </button>
            </div>

            {showAddMat && (
              <form
                onSubmit={handleCreateMaterial}
                className="p-3 rounded-lg border border-[#D4D4CE] bg-[#FAF9F6] space-y-2.5 text-xs"
              >
                <input
                  type="text"
                  placeholder="Material name (e.g. Silk Vinyl)"
                  value={newMatName}
                  onChange={(e) => setNewMatName(e.target.value)}
                  className="w-full min-h-[36px] px-2.5 rounded-md border border-[#D4D4CE] bg-white text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-[#52525B] mb-0.5">
                      Roll Width (cm)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={newMatWidthCm}
                      onChange={(e) => setNewMatWidthCm(e.target.value)}
                      className="w-full min-h-[36px] px-2.5 rounded-md border border-[#D4D4CE] bg-white font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#52525B] mb-0.5">
                      Roll Length (m)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={newMatLengthM}
                      onChange={(e) => setNewMatLengthM(e.target.value)}
                      className="w-full min-h-[36px] px-2.5 rounded-md border border-[#D4D4CE] bg-white font-mono text-xs"
                    />
                  </div>
                </div>
                {matFormError && <p className="text-[#DC2626] text-[11px]">{matFormError}</p>}
                <button
                  type="submit"
                  className="w-full min-h-[36px] rounded-md bg-[#18181B] text-white text-xs font-medium hover:bg-[#27272A]"
                >
                  Save Material
                </button>
              </form>
            )}

            <label htmlFor="material-select" className="sr-only">Wallpaper Material</label>
            <select
              id="material-select"
              value={selectedMaterialId}
              onChange={(event) => onSelectMaterial(event.target.value)}
              className="block w-full min-w-0 min-h-[42px] rounded-lg border border-[#D4D4CE] bg-white px-2.5 text-xs text-[#18181B]"
            >
              {[...materialGroups].map(([category, entries]) => (
                <optgroup key={category} label={category}>
                  {entries.map((material) => (
                    <option key={material.id} value={material.id}>{material.name}</option>
                  ))}
                  {category === 'Non Woven Wallpaper' && (
                    <option disabled>Linen — While Stock Last (width unconfirmed)</option>
                  )}
                </optgroup>
              ))}
            </select>
            <p className="text-xs text-[#52525B]">
              Material {activePlan.rollWidthCm} cm · Printable {activePlan.printWidthCm} cm
              {' · '}{activePlan.rollLengthM} m roll{activePlan.rollLengthEstimated ? ' (estimate)' : ''}
            </p>
            {activePlan.installationAllowed ? (
              <p className="text-xs text-[#52525B]">
                {activePlan.panelCount} panels ({activePlan.verticalCount}V/{activePlan.horizontalCount}H)
                {' · '}{activePlan.rollsNeeded} {activePlan.rollsNeeded === 1 ? 'roll' : 'rolls'}
                {' · '}{activePlan.rollWastePct}% waste
              </p>
            ) : (
              <p role="alert" className="text-xs text-[#B91C1C]">
                Gold Metallic requires a single unjoined panel. Choose a fitting orientation, smaller wall, or another material.
              </p>
            )}
          </div>

          {/* Active Material Summary + AI Optimizer Button */}
          <div className="pt-2 border-t border-[#F0F0EC] space-y-2.5">
            {activePlan.installationAllowed && (
              <div className="text-xs font-mono tabular-nums text-[#52525B] flex items-center justify-between">
                <span>Used length: {activePlan.usedLinearM} m</span>
                <span>Surplus: {activePlan.leftoverLinearM} m</span>
              </div>
            )}

            <button
              type="button"
              onClick={onRequestAiSuggestion}
              disabled={aiLoading}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-3.5 rounded-lg bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Analyzing rolls & area...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Suggest Most Effective Panel Mix</span>
                </>
              )}
            </button>

            {aiError && (
              <div
                role="alert"
                className="flex items-start gap-2 text-xs text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{aiError}</span>
              </div>
            )}

            {aiSuggestion && (
              <div className="p-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF]/60 space-y-2 text-xs">
                <div className="font-display font-semibold text-[#18181B]">
                  {aiSuggestion.headline}
                </div>
                <p className="text-[#3F3F46] leading-relaxed">{aiSuggestion.reasoning}</p>
                <p className="text-[11px] text-[#52525B]">
                  <strong className="text-[#18181B]">Installer note:</strong>{' '}
                  {aiSuggestion.installationTip}
                </p>
                <div className="pt-1 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[#1D4ED8] capitalize">
                    {materials.find((m) => m.id === aiSuggestion.recommendedMaterialId)?.name ??
                      aiSuggestion.recommendedMaterialId}{' '}
                    · {aiSuggestion.recommendedOrientation}
                  </span>
                  <button
                    type="button"
                    onClick={onApplyAiSuggestion}
                    className="px-3 min-h-[32px] rounded-md bg-[#18181B] text-white text-[11px] font-medium hover:bg-[#27272A] whitespace-nowrap"
                  >
                    Apply Mix
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenPrintGuide}
              disabled={!activePlan.installationAllowed}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-3.5 rounded-lg border border-[#D4D4CE] bg-[#FAF9F6] hover:bg-[#F4F4F2] text-xs font-medium text-[#18181B] transition-colors"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Preview Printable Wallpaper Applying Guide</span>
            </button>
          </div>
        </div>

        {/* SECTION 4: Reference Mural Upload & Fit Audit */}
        <div className={`p-4 sm:p-5 space-y-4 ${sectionVisible('artwork')}`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#18181B]">
              Reference Mural
            </h2>
            {artwork && (
              <button
                type="button"
                onClick={onClearArtwork}
                className="inline-flex items-center gap-1 text-xs text-[#52525B] hover:text-[#DC2626] min-h-[32px] px-1.5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            )}
          </div>

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-xl border border-dashed p-3.5 text-center transition-colors ${
              isDraggingFile
                ? 'border-[#2563EB] bg-[#2563EB]/5'
                : 'border-[#D4D4CE] bg-[#FAF9F6]'
            }`}
          >
            <p className="text-xs font-medium text-[#18181B] truncate">
              {artwork ? artwork.name : 'Drop PNG, JPG, or WEBP mural here'}
            </p>
            <p className="text-[11px] text-[#71717A] mt-0.5">
              Viewed proportionally without accidental crop or stretch
            </p>
            <div className="mt-3 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onUploadClick}
                className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] transition-colors"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{artwork ? 'Replace File' : 'Select Image'}</span>
              </button>
              {(!artwork || !artwork.isSample) && (
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="px-3 min-h-[38px] rounded-lg bg-white border border-[#D4D4CE] text-[#18181B] text-xs font-medium hover:bg-[#F4F4F2] transition-colors"
                >
                  Sample Mural
                </button>
              )}
            </div>
          </div>

          {uploadError && (
            <div
              role="alert"
              className="flex items-start gap-2 text-xs text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{uploadError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#52525B]">Proportion Fit Mode</span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F4F4F2] rounded-lg border border-[#E4E4E0]">
              {(
                [
                  { id: 'contain', label: 'No Crop' },
                  { id: 'align-width', label: 'Fit Width' },
                  { id: 'align-height', label: 'Fit Height' },
                ] as Array<{ id: FitMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onFitModeChange(m.id)}
                  className={`min-h-[34px] px-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    fitMode === m.id
                      ? 'bg-white text-[#18181B] shadow-2xs'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {artwork && placement && (
            <div className="pt-2 border-t border-[#F0F0EC] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#71717A]">Artwork Ratio</span>
                <span className="font-mono tabular-nums text-[#18181B]">
                  {artworkAspectLabel} ({artwork.naturalWidth}×{artwork.naturalHeight} px)
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#71717A]">Printed Scale on Wall</span>
                <span className="font-mono tabular-nums text-[#18181B]">
                  {formatDimension(placement.physicalWidth, unit)} ×{' '}
                  {formatDimension(placement.physicalHeight, unit)}
                </span>
              </div>

              <div className="flex items-start gap-2 pt-1">
                {placement.isExactMatch ? (
                  <>
                    <CheckCircle2
                      className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span className="text-[#18181B]">
                      Exact aspect match with target wall proportions.
                    </span>
                  </>
                ) : placement.isFullyContained ? (
                  <>
                    <Maximize2
                      className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span className="text-[#52525B]">
                      {placement.horizontalDelta > 0.05
                        ? `100% visible · ${formatDimension(
                            placement.horizontalDelta / 2,
                            unit
                          )} unfilled margin per side (inspect Extensions).`
                        : `100% visible · ${formatDimension(
                            placement.verticalDelta / 2,
                            unit
                          )} unfilled margin top/bottom.`}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle
                      className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span className="text-[#52525B]">
                      {placement.horizontalDelta < -0.05
                        ? `Proportional overhang: ${formatDimension(
                            Math.abs(placement.horizontalDelta) / 2,
                            unit
                          )} beyond each side.`
                        : `Proportional overhang: ${formatDimension(
                            Math.abs(placement.verticalDelta) / 2,
                            unit
                          )} beyond top/bottom.`}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* SECTION 5: Seamless Left/Right Extensions & Seam Check */}
        <div className={`p-4 sm:p-5 space-y-4 ${sectionVisible('extensions')}`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#18181B]">
              Seamless Edge Inspection
            </h2>
            {activeView === 'composition' && (
              <button
                type="button"
                onClick={() => onViewChange('extensions')}
                className="text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap"
              >
                Open Extensions View
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#52525B]">Edge Continuation Mode</span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F4F2] rounded-lg border border-[#E4E4E0]">
              <button
                type="button"
                onClick={() => onExtensionModeChange('tile')}
                className={`min-h-[36px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  extensionMode === 'tile'
                    ? 'bg-white text-[#18181B] shadow-2xs'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                Seamless Wrap
              </button>
              <button
                type="button"
                onClick={() => onExtensionModeChange('mirror')}
                className={`min-h-[36px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  extensionMode === 'mirror'
                    ? 'bg-white text-[#18181B] shadow-2xs'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                Mirrored Edge
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="ext-width-slider" className="font-medium text-[#18181B]">
                Left & Right Wing Width
              </label>
              <span className="font-mono tabular-nums text-[#52525B]">
                {extensionWidthPct}% ({formatDimension((wallWidth * extensionWidthPct) / 100, unit)})
              </span>
            </div>
            <input
              id="ext-width-slider"
              type="range"
              min={15}
              max={100}
              step={5}
              value={extensionWidthPct}
              onChange={(e) => onExtensionWidthChange(Number.parseInt(e.target.value, 10))}
              className="studio-slider w-full"
            />
          </div>

          <div className="pt-2 border-t border-[#F0F0EC] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#18181B]">Seam Loupe Zoom</span>
              <div className="flex items-center gap-1 p-0.5 bg-[#F4F4F2] rounded-lg border border-[#E4E4E0]">
                {([1, 2, 4] as Array<1 | 2 | 4>).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => {
                      onSeamZoomChange(z);
                      if (activeView !== 'seam') onViewChange('seam');
                    }}
                    className={`px-2.5 min-h-[30px] text-xs font-mono rounded-md transition-colors ${
                      seamZoom === z
                        ? 'bg-white text-[#18181B] font-semibold shadow-2xs'
                        : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {z}×
                  </button>
                ))}
              </div>
            </div>

            {seamZoom > 1 && (
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="seam-pan-slider" className="text-[#52525B]">
                    Vertical Seam Scan
                  </label>
                  <span className="font-mono tabular-nums text-[#52525B]">
                    {seamPanYPct.toFixed(0)}%
                  </span>
                </div>
                <input
                  id="seam-pan-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={seamPanYPct}
                  onChange={(e) => onSeamPanYChange(Number.parseFloat(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="toggle-seam-guide"
                className="text-xs text-[#52525B] cursor-pointer select-none"
              >
                Show red center seam guide
              </label>
              <input
                id="toggle-seam-guide"
                type="checkbox"
                checked={showSeamLine}
                onChange={onToggleSeamLine}
                className="w-4 h-4 accent-[#2563EB] rounded cursor-pointer"
              />
            </div>

            {seamDeltaLabel && (
              <p className="text-xs font-mono tabular-nums text-[#52525B]">{seamDeltaLabel}</p>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
