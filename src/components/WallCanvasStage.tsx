import { PanelOverlap } from './PanelOverlap';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Eye,
  EyeOff,
  Grid,
  GripHorizontal,
  Image as ImageIcon,
  Lock,
  MoveVertical,
  Printer,
  Upload,
} from 'lucide-react';
import {
  type ArtworkInfo,
  type ArtworkPlacement,
  type ExtensionMode,
  type FitMode,
  type PanelPlanSummary,
  type PlannerView,
  type Unit,
  type ZoneMetrics,
  type ZoneSplits,
  clampZoneSplits,
  convertToCm,
  fitAspectBoxToStage,
  formatDimension,
} from '../utils/muralMath';

interface WallCanvasStageProps {
  wallWidth: number;
  wallHeight: number;
  unit: Unit;
  aspectDecimalLabel: string;
  aspectIntegerLabel: string | null;
  activeView: PlannerView;
  onViewChange: (view: PlannerView) => void;
  splits: ZoneSplits;
  zoneMetrics: ZoneMetrics;
  onSplitsChange: (next: ZoneSplits) => void;
  showZones: boolean;
  onToggleZones: () => void;
  areaLocked: boolean;
  showPanelOverlay: boolean;
  onTogglePanelOverlay: () => void;
  panelPlan: PanelPlanSummary;
  onOpenPrintGuide: () => void;
  artwork: ArtworkInfo | null;
  placement: ArtworkPlacement | null;
  fitMode: FitMode;
  extensionWidthPct: number;
  extensionMode: ExtensionMode;
  seamZoom: 1 | 2 | 4;
  seamPanYPct: number;
  onSeamPanYChange: (val: number) => void;
  showSeamLine: boolean;
  onUploadClick: () => void;
  onLoadSample: () => void;
  seamDeltaLabel: string | null;
}

type DragTarget = 'top' | 'bottom' | null;

export const WallCanvasStage: React.FC<WallCanvasStageProps> = ({
  wallWidth,
  wallHeight,
  unit,
  aspectDecimalLabel,
  aspectIntegerLabel,
  activeView,
  onViewChange,
  splits,
  zoneMetrics,
  onSplitsChange,
  showZones,
  onToggleZones,
  areaLocked,
  showPanelOverlay,
  onTogglePanelOverlay,
  panelPlan,
  onOpenPrintGuide,
  artwork,
  placement,
  fitMode,
  extensionWidthPct,
  extensionMode,
  seamZoom,
  seamPanYPct,
  onSeamPanYChange,
  showSeamLine,
  onUploadClick,
  onLoadSample,
  seamDeltaLabel,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const wallBoxRef = useRef<HTMLDivElement>(null);
  const seamContainerRef = useRef<HTMLDivElement>(null);

  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 800,
    height: 460,
  });
  const [dragTarget, setDragTarget] = useState<DragTarget>(null);
  const [imgError, setImgError] = useState(false);
  const [seamDragging, setSeamDragging] = useState(false);
  const seamDragStartRef = useRef<{ y: number; startPan: number }>({ y: 0, startPan: 50 });

  useEffect(() => {
    setImgError(false);
  }, [artwork?.src]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const wallAspect = wallWidth / wallHeight;
  const wingFraction = extensionWidthPct / 100;
  const effectiveAspect =
    activeView === 'extensions' ? wallAspect * (1 + wingFraction * 2) : wallAspect;

  const overlap = activeView === 'composition' && showPanelOverlay && panelPlan.installationAllowed
    ? panelPlan.overlapCm
    : 0;
  const widthCm = convertToCm(wallWidth, unit);
  const heightCm = convertToCm(wallHeight, unit);
  const paddingPx = stageSize.width < 540 ? 14 : 28;

  const boxSize = useMemo(() => {
    if (activeView === 'seam') {
      return fitAspectBoxToStage(stageSize.width, stageSize.height, 1.45, paddingPx);
    }
    if (overlap === 0) {
      return fitAspectBoxToStage(stageSize.width, stageSize.height, effectiveAspect, paddingPx);
    }
    const outerWidth = widthCm + 2 * overlap;
    const outerHeight = heightCm + 2 * overlap;
    const box = fitAspectBoxToStage(stageSize.width, stageSize.height, outerWidth / outerHeight, paddingPx);
    return { width: box.width * widthCm / outerWidth, height: box.height * heightCm / outerHeight };
  }, [activeView, stageSize.width, stageSize.height, effectiveAspect, paddingPx, overlap, widthCm, heightCm]);

  const extensionGeometry = useMemo(() => {
    const totalW = boxSize.width;
    const totalH = boxSize.height;
    const mainW = totalW / (1 + wingFraction * 2);
    const wingW = mainW * wingFraction;
    return { totalW, totalH, mainW, wingW };
  }, [boxSize, wingFraction]);

  const handleDividerPointerDown = (target: 'top' | 'bottom') => (e: React.PointerEvent) => {
    if (areaLocked) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragTarget(target);
  };

  const handleDividerPointerMove = (e: React.PointerEvent) => {
    if (areaLocked || !dragTarget || !wallBoxRef.current) return;
    const rect = wallBoxRef.current.getBoundingClientRect();
    if (rect.height <= 0) return;

    const rawPct = ((e.clientY - rect.top) / rect.height) * 100;

    if (dragTarget === 'top') {
      onSplitsChange(
        clampZoneSplits({
          topEndPct: rawPct,
          bottomStartPct: splits.bottomStartPct,
        })
      );
    } else {
      onSplitsChange(
        clampZoneSplits({
          topEndPct: splits.topEndPct,
          bottomStartPct: rawPct,
        })
      );
    }
  };

  const handleDividerPointerUp = (e: React.PointerEvent) => {
    if (dragTarget) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      setDragTarget(null);
    }
  };

  const handleDividerKeyDown = (target: 'top' | 'bottom') => (e: React.KeyboardEvent) => {
    if (areaLocked) return;
    const step = e.shiftKey ? 5 : 1;
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const delta = e.key === 'ArrowUp' ? -step : step;
    if (target === 'top') {
      onSplitsChange(
        clampZoneSplits({
          topEndPct: splits.topEndPct + delta,
          bottomStartPct: splits.bottomStartPct,
        })
      );
    } else {
      onSplitsChange(
        clampZoneSplits({
          topEndPct: splits.topEndPct,
          bottomStartPct: splits.bottomStartPct + delta,
        })
      );
    }
  };

  const handleSeamPointerDown = (e: React.PointerEvent) => {
    if (seamZoom === 1) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSeamDragging(true);
    seamDragStartRef.current = { y: e.clientY, startPan: seamPanYPct };
  };

  const handleSeamPointerMove = (e: React.PointerEvent) => {
    if (!seamDragging || !seamContainerRef.current) return;
    const rect = seamContainerRef.current.getBoundingClientRect();
    if (rect.height <= 0) return;
    const dy = e.clientY - seamDragStartRef.current.y;
    const sensitivity = 100 / Math.max(1, seamZoom - 1);
    const nextPan = Math.max(
      0,
      Math.min(100, seamDragStartRef.current.startPan - (dy / rect.height) * sensitivity)
    );
    onSeamPanYChange(Math.round(nextPan * 10) / 10);
  };

  const handleSeamPointerUp = (e: React.PointerEvent) => {
    if (seamDragging) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      setSeamDragging(false);
    }
  };

  const renderPanelOverlay = () => {
    if (!showPanelOverlay || !panelPlan.installationAllowed || activeView !== 'composition') return null;

    return (
      <div className="absolute inset-0 pointer-events-none z-15">
        {panelPlan.panels.map((p) => {
          const isVertical = p.orientation === 'vertical';
          return (
            <div
              key={p.id}
              style={{
                left: `${p.leftPct}%`,
                top: `${p.topPct}%`,
                width: `${p.widthPct}%`,
                height: `${p.heightPct}%`,
              }}
              className="absolute border border-dashed border-[#18181B]/65 flex items-center justify-center"
            >
              <PanelOverlap panel={p} />
              <div className="relative inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/90 border border-[#D4D4CE] text-[10px] font-mono font-semibold text-[#18181B] shadow-2xs">
                <span>{p.id}</span>
                {isVertical ? (
                  <ArrowDown className="w-2.5 h-2.5 text-[#2563EB]" aria-hidden="true" />
                ) : (
                  <ArrowRight className="w-2.5 h-2.5 text-[#0D9488]" aria-hidden="true" />
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderZoneOverlay = (interactive: boolean, showLabels: boolean) => {
    if (!showZones) return null;
    const canDrag = interactive && !areaLocked;

    return (
      <div className="absolute inset-0 pointer-events-none z-20">
        <div
          className="absolute inset-x-0 top-0 bg-[#2563EB]/[0.04]"
          style={{ height: `${zoneMetrics.topPct}%` }}
        />
        <div
          className="absolute inset-x-0 bottom-0 bg-[#18181B]/[0.045]"
          style={{ height: `${zoneMetrics.bottomPct}%` }}
        />

        {showLabels && (
          <>
            <div
              className="absolute left-2 sm:left-3 flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-white/90 text-[#18181B] border border-[#E4E4E0] shadow-2xs text-[10px] sm:text-[11px] font-mono tabular-nums"
              style={{ top: '6px' }}
            >
              <span className="font-sans font-medium text-[#52525B]">Top</span>
              <span>{zoneMetrics.topPct}%</span>
              <span className="hidden sm:inline text-[#71717A]">
                · {formatDimension(zoneMetrics.topHeight, unit)}
              </span>
            </div>

            <div
              className="absolute left-2 sm:left-3 flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-white/90 text-[#18181B] border border-[#E4E4E0] shadow-2xs text-[10px] sm:text-[11px] font-mono tabular-nums -translate-y-1/2"
              style={{ top: `${splits.topEndPct + zoneMetrics.middlePct / 2}%` }}
            >
              <span className="font-sans font-medium text-[#52525B]">Mid</span>
              <span>{zoneMetrics.middlePct}%</span>
              <span className="hidden sm:inline text-[#71717A]">
                · {formatDimension(zoneMetrics.middleHeight, unit)}
              </span>
            </div>

            <div
              className="absolute left-2 sm:left-3 flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-white/90 text-[#18181B] border border-[#E4E4E0] shadow-2xs text-[10px] sm:text-[11px] font-mono tabular-nums"
              style={{ bottom: '6px' }}
            >
              <span className="font-sans font-medium text-[#52525B]">Base</span>
              <span>{zoneMetrics.bottomPct}%</span>
              <span className="hidden sm:inline text-[#71717A]">
                · {formatDimension(zoneMetrics.bottomHeight, unit)}
              </span>
            </div>
          </>
        )}

        {/* Top / Middle Boundary Rail */}
        <div
          role={canDrag ? 'slider' : undefined}
          tabIndex={canDrag ? 0 : undefined}
          aria-label={canDrag ? 'Top and middle zone boundary' : undefined}
          aria-valuemin={canDrag ? 5 : undefined}
          aria-valuemax={canDrag ? Math.round(splits.bottomStartPct - 5) : undefined}
          aria-valuenow={canDrag ? Math.round(splits.topEndPct) : undefined}
          onPointerDown={canDrag ? handleDividerPointerDown('top') : undefined}
          onPointerMove={canDrag ? handleDividerPointerMove : undefined}
          onPointerUp={canDrag ? handleDividerPointerUp : undefined}
          onPointerCancel={canDrag ? handleDividerPointerUp : undefined}
          onKeyDown={canDrag ? handleDividerKeyDown('top') : undefined}
          style={{ top: `${splits.topEndPct}%`, touchAction: canDrag ? 'none' : 'auto' }}
          className={`absolute inset-x-0 -translate-y-1/2 flex items-center ${
            canDrag
              ? 'h-11 pointer-events-auto cursor-ns-resize group focus:outline-none'
              : 'h-px pointer-events-none'
          }`}
        >
          <div
            className={`w-full transition-colors ${
              dragTarget === 'top'
                ? 'h-[2px] bg-[#2563EB]'
                : 'h-[1.5px] bg-[#2563EB]/85 group-hover:bg-[#2563EB]'
            }`}
          />
          {canDrag && (
            <div
              className={`absolute right-2 sm:right-3 flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono tabular-nums shadow-sm border transition-transform ${
                dragTarget === 'top'
                  ? 'bg-[#2563EB] text-white border-[#1D4ED8] scale-105'
                  : 'bg-white text-[#18181B] border-[#D4D4CE] group-hover:border-[#2563EB]'
              }`}
            >
              <GripHorizontal className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{splits.topEndPct.toFixed(0)}%</span>
            </div>
          )}
        </div>

        {/* Middle / Bottom Boundary Rail */}
        <div
          role={canDrag ? 'slider' : undefined}
          tabIndex={canDrag ? 0 : undefined}
          aria-label={canDrag ? 'Middle and bottom zone boundary' : undefined}
          aria-valuemin={canDrag ? Math.round(splits.topEndPct + 5) : undefined}
          aria-valuemax={canDrag ? 95 : undefined}
          aria-valuenow={canDrag ? Math.round(splits.bottomStartPct) : undefined}
          onPointerDown={canDrag ? handleDividerPointerDown('bottom') : undefined}
          onPointerMove={canDrag ? handleDividerPointerMove : undefined}
          onPointerUp={canDrag ? handleDividerPointerUp : undefined}
          onPointerCancel={canDrag ? handleDividerPointerUp : undefined}
          onKeyDown={canDrag ? handleDividerKeyDown('bottom') : undefined}
          style={{ top: `${splits.bottomStartPct}%`, touchAction: canDrag ? 'none' : 'auto' }}
          className={`absolute inset-x-0 -translate-y-1/2 flex items-center ${
            canDrag
              ? 'h-11 pointer-events-auto cursor-ns-resize group focus:outline-none'
              : 'h-px pointer-events-none'
          }`}
        >
          <div
            className={`w-full transition-colors ${
              dragTarget === 'bottom'
                ? 'h-[2px] bg-[#2563EB]'
                : 'h-[1.5px] bg-[#2563EB]/85 group-hover:bg-[#2563EB]'
            }`}
          />
          {canDrag && (
            <div
              className={`absolute right-2 sm:right-3 flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono tabular-nums shadow-sm border transition-transform ${
                dragTarget === 'bottom'
                  ? 'bg-[#2563EB] text-white border-[#1D4ED8] scale-105'
                  : 'bg-white text-[#18181B] border-[#D4D4CE] group-hover:border-[#2563EB]'
              }`}
            >
              <GripHorizontal className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{splits.bottomStartPct.toFixed(0)}%</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderExtensionsContent = () => {
    if (!artwork || imgError || !placement) {
      return (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center">
          <div className="max-w-xs space-y-2.5">
            <p className="text-xs sm:text-sm font-medium text-[#18181B]">
              Upload a reference mural to inspect left and right extensions
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onUploadClick}
                className="px-3.5 min-h-[40px] rounded-lg bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] transition-colors"
              >
                Upload Mural
              </button>
              <button
                type="button"
                onClick={onLoadSample}
                className="px-3.5 min-h-[40px] rounded-lg bg-white border border-[#D4D4CE] text-[#18181B] text-xs font-medium hover:bg-[#F4F4F2] transition-colors"
              >
                Use Sample
              </button>
            </div>
          </div>
        </div>
      );
    }

    const { totalW, totalH, mainW, wingW } = extensionGeometry;
    const imgAspect = artwork.naturalWidth / artwork.naturalHeight;
    const tileH = totalH;
    const tileW = tileH * imgAspect;
    const centerArtLeft = wingW + (mainW - tileW) / 2;

    const leftCount = Math.max(1, Math.ceil(centerArtLeft / tileW));
    const rightCount = Math.max(1, Math.ceil((totalW - (centerArtLeft + tileW)) / tileW));

    const tiles: Array<{ index: number; left: number; mirrored: boolean }> = [];
    for (let i = -leftCount; i <= rightCount; i++) {
      const mirrored = extensionMode === 'mirror' && Math.abs(i) % 2 === 1;
      tiles.push({
        index: i,
        left: centerArtLeft + i * tileW,
        mirrored,
      });
    }

    return (
      <>
        <div className="absolute inset-0 overflow-hidden bg-[#FAF9F6]">
          {tiles.map((t) => (
            <img
              key={t.index}
              src={artwork.src}
              alt={t.index === 0 ? artwork.name : `${artwork.name} extension`}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              draggable={false}
              style={{
                position: 'absolute',
                top: 0,
                left: `${t.left}px`,
                width: `${tileW}px`,
                height: `${tileH}px`,
                maxWidth: 'none',
                transform: t.mirrored ? 'scaleX(-1)' : undefined,
              }}
            />
          ))}
        </div>

        <div
          className="absolute inset-y-0 left-0 bg-[#18181B]/[0.12] border-r-2 border-dashed border-[#18181B]/75 pointer-events-none z-10"
          style={{ width: `${wingW}px` }}
        >
          <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-white/90 text-[10px] font-mono tabular-nums text-[#18181B] border border-[#E4E4E0]">
            L Ext · {formatDimension(wallWidth * wingFraction, unit)}
          </span>
        </div>
        <div
          className="absolute inset-y-0 right-0 bg-[#18181B]/[0.12] border-l-2 border-dashed border-[#18181B]/75 pointer-events-none z-10"
          style={{ width: `${wingW}px` }}
        >
          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-white/90 text-[10px] font-mono tabular-nums text-[#18181B] border border-[#E4E4E0]">
            R Ext · {formatDimension(wallWidth * wingFraction, unit)}
          </span>
        </div>
      </>
    );
  };

  const renderSeamContent = () => {
    if (!artwork || imgError) {
      return (
        <div className="w-full h-full flex items-center justify-center p-6 text-center bg-[#FAF9F6]">
          <div className="max-w-xs space-y-3">
            <ImageIcon className="w-7 h-7 mx-auto text-[#71717A]" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-medium text-[#18181B]">
              Upload a mural image to inspect the Right-to-Left edge seam
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onUploadClick}
                className="px-3.5 min-h-[40px] rounded-lg bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] transition-colors"
              >
                Upload Mural
              </button>
              <button
                type="button"
                onClick={onLoadSample}
                className="px-3.5 min-h-[40px] rounded-lg bg-white border border-[#D4D4CE] text-[#18181B] text-xs font-medium hover:bg-[#F4F4F2] transition-colors"
              >
                Use Sample
              </button>
            </div>
          </div>
        </div>
      );
    }

    const halfW = boxSize.width / 2;
    const viewH = boxSize.height;
    const imgAspect = artwork.naturalWidth / artwork.naturalHeight;
    const scaledH = viewH * seamZoom;
    const scaledW = scaledH * imgAspect;
    const maxOffsetY = Math.max(0, scaledH - viewH);
    const offsetY = -(maxOffsetY * (seamPanYPct / 100));

    return (
      <div
        ref={seamContainerRef}
        onPointerDown={handleSeamPointerDown}
        onPointerMove={handleSeamPointerMove}
        onPointerUp={handleSeamPointerUp}
        onPointerCancel={handleSeamPointerUp}
        style={{ touchAction: seamZoom > 1 ? 'none' : 'auto' }}
        className={`relative w-full h-full overflow-hidden select-none bg-[#FAF9F6] ${
          seamZoom > 1 ? 'cursor-ns-resize' : ''
        }`}
      >
        <div className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${halfW}px` }}>
          <img
            src={artwork.src}
            alt="Right edge of mural"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            draggable={false}
            style={{
              position: 'absolute',
              top: `${offsetY}px`,
              right: 0,
              width: `${scaledW}px`,
              height: `${scaledH}px`,
              maxWidth: 'none',
            }}
          />
          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-white/90 text-[10px] font-mono text-[#18181B] border border-[#E4E4E0]">
            Right Edge
          </span>
        </div>

        <div className="absolute inset-y-0 right-0 overflow-hidden" style={{ width: `${halfW}px` }}>
          <img
            src={artwork.src}
            alt={extensionMode === 'mirror' ? 'Mirrored right edge of mural' : 'Left edge of mural'}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            draggable={false}
            style={{
              position: 'absolute',
              top: `${offsetY}px`,
              ...(extensionMode === 'mirror' ? { right: 0 } : { left: 0 }),
              width: `${scaledW}px`,
              height: `${scaledH}px`,
              maxWidth: 'none',
              transform: extensionMode === 'mirror' ? 'scaleX(-1)' : undefined,
            }}
          />
          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-white/90 text-[10px] font-mono text-[#18181B] border border-[#E4E4E0]">
            {extensionMode === 'mirror' ? 'Mirrored Edge' : 'Left Edge'}
          </span>
        </div>

        {showZones && (
          <div
            className="absolute inset-x-0 pointer-events-none z-10"
            style={{ top: `${offsetY}px`, height: `${scaledH}px` }}
          >
            <div
              className="absolute inset-x-0 h-[1.5px] bg-[#2563EB]/80"
              style={{ top: `${splits.topEndPct}%` }}
            />
            <div
              className="absolute inset-x-0 h-[1.5px] bg-[#2563EB]/80"
              style={{ top: `${splits.bottomStartPct}%` }}
            />
          </div>
        )}

        {showSeamLine && (
          <div
            className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1.5px] bg-[#DC2626] pointer-events-none z-20"
            aria-hidden="true"
          />
        )}

        {seamZoom > 1 && (
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded bg-white/95 border border-[#E4E4E0] text-[10px] font-medium text-[#52525B] flex items-center gap-1.5 pointer-events-none z-20">
            <MoveVertical className="w-3 h-3" aria-hidden="true" />
            <span>Drag vertically to pan seam</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label="Mural Canvas Preview"
      className="no-print flex flex-col bg-white border border-[#E4E4E0] rounded-xl overflow-hidden"
    >
      {/* Compact Stage Header Bar */}
      <div className="px-3.5 sm:px-5 py-2.5 border-b border-[#E4E4E0] flex flex-wrap items-center justify-between gap-2 bg-white">
        <div className="flex items-center gap-2 text-xs text-[#52525B] font-mono tabular-nums min-w-0 truncate">
          {areaLocked && (
            <Lock className="w-3.5 h-3.5 text-[#16A34A] shrink-0" aria-label="Area locked" />
          )}
          <span className="font-semibold text-[#18181B]">
            {formatDimension(wallWidth, unit)} × {formatDimension(wallHeight, unit)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{aspectDecimalLabel}</span>
          {aspectIntegerLabel && (
            <>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <span className="hidden sm:inline">{aspectIntegerLabel}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeView === 'composition' && (
            <button
              type="button"
              onClick={onTogglePanelOverlay}
              className={`inline-flex items-center gap-1.5 px-2.5 min-h-[34px] rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                showPanelOverlay
                  ? 'border-[#2563EB]/40 bg-[#2563EB]/8 text-[#1D4ED8]'
                  : 'border-[#E4E4E0] text-[#18181B] hover:bg-[#F4F4F2]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Panels ({panelPlan.panelCount})</span>
              <span className="sm:hidden">{panelPlan.panelCount}P</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleZones}
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[34px] rounded-md border border-[#E4E4E0] text-xs font-medium text-[#18181B] hover:bg-[#F4F4F2] transition-colors whitespace-nowrap"
          >
            {showZones ? (
              <Eye className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 text-[#71717A]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{showZones ? 'Hide Zones' : 'Show Zones'}</span>
            <span className="sm:hidden">Zones</span>
          </button>

          <button
            type="button"
            onClick={onOpenPrintGuide}
            disabled={!panelPlan.installationAllowed}
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[34px] rounded-md border border-[#E4E4E0] text-xs font-medium text-[#18181B] hover:bg-[#F4F4F2] transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 text-[#18181B]" aria-hidden="true" />
            <span className="hidden sm:inline">Print Guide</span>
            <span className="sm:hidden">Guide</span>
          </button>
        </div>
      </div>

      {/* Mobile View Switcher */}
      <div className="md:hidden px-3 py-2 border-b border-[#E4E4E0] bg-[#FAF9F6] grid grid-cols-3 gap-1">
        {(
          [
            { id: 'composition', label: 'Wall Layout' },
            { id: 'extensions', label: 'Extensions' },
            { id: 'seam', label: 'Seam Check' },
          ] as Array<{ id: PlannerView; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onViewChange(tab.id)}
            className={`min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeView === tab.id
                ? 'bg-white text-[#18181B] border border-[#E4E4E0] shadow-2xs'
                : 'text-[#52525B]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Drafting Stage Viewport */}
      <div
        ref={stageRef}
        className="drafting-grid relative w-full h-[270px] sm:h-[380px] lg:h-[calc(100vh-215px)] lg:min-h-[440px] lg:max-h-[680px] flex items-center justify-center overflow-hidden select-none"
      >
        {activeView === 'composition' && (
          <div
            ref={wallBoxRef}
            style={{
              width: `${boxSize.width}px`,
              height: `${boxSize.height}px`,
            }}
            className="relative bg-white border border-[#18181B]/85 shadow-sm"
          >
            <div className="absolute inset-0 wall-margin-hatch pointer-events-none" />

            {artwork && !imgError && placement ? (
              <div
                className={`absolute inset-0 ${
                  fitMode === 'contain' ? 'overflow-hidden' : 'overflow-visible'
                }`}
              >
                <img
                  src={artwork.src}
                  alt={artwork.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  draggable={false}
                  style={{
                    position: 'absolute',
                    width: `${placement.widthPct}%`,
                    height: `${placement.heightPct}%`,
                    left: `${placement.leftPct}%`,
                    top: `${placement.topPct}%`,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    opacity: fitMode === 'contain' ? 1 : 0.92,
                  }}
                />
                {fitMode !== 'contain' && (
                  <div
                    className="absolute inset-0 border-2 border-[#18181B] pointer-events-none z-10"
                    style={{
                      boxShadow: '0 0 0 9999px rgba(244, 244, 242, 0.72)',
                    }}
                  />
                )}
              </div>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center z-10">
                <p className="text-xs sm:text-sm font-medium text-[#18181B] mb-1">
                  Exact Wall Proportion Frame
                </p>
                <p className="text-[11px] sm:text-xs text-[#52525B] mb-3 max-w-xs">
                  Upload your mural artwork to inspect fit without cropping or stretching.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={onUploadClick}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upload Artwork</span>
                  </button>
                  <button
                    type="button"
                    onClick={onLoadSample}
                    className="px-3 min-h-[38px] rounded-lg bg-white border border-[#D4D4CE] text-[#18181B] text-xs font-medium hover:bg-[#F4F4F2] transition-colors"
                  >
                    Load Sample
                  </button>
                </div>
              </div>
            )}

            {renderPanelOverlay()}
            {renderZoneOverlay(true, true)}
          </div>
        )}

        {activeView === 'extensions' && (
          <div
            ref={wallBoxRef}
            style={{
              width: `${boxSize.width}px`,
              height: `${boxSize.height}px`,
            }}
            className="relative bg-white border border-[#18181B]/75 shadow-sm overflow-hidden"
          >
            {renderExtensionsContent()}
            {renderZoneOverlay(true, false)}
          </div>
        )}

        {activeView === 'seam' && (
          <div
            style={{
              width: `${boxSize.width}px`,
              height: `${boxSize.height}px`,
            }}
            className="relative bg-white border border-[#18181B]/85 shadow-sm overflow-hidden"
          >
            {renderSeamContent()}
          </div>
        )}
      </div>

      {/* Stage Status Footer */}
      <div className="px-3.5 sm:px-5 py-2.5 border-t border-[#E4E4E0] bg-white flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-[#52525B]">
        {activeView === 'composition' && (
          <>
            <div className="font-mono tabular-nums truncate">
              {showPanelOverlay && !panelPlan.installationAllowed ? (
                <span>Gold Metallic requires a single unjoined panel.</span>
              ) : showPanelOverlay ? (
                <span>
                  {panelPlan.materialName} · {panelPlan.panelCount} {panelPlan.orientationMode}{' '}
                  panels · {panelPlan.overlapCm} cm overlap/edge · {panelPlan.rollsNeeded}{' '}
                  {panelPlan.rollsNeeded === 1 ? 'roll' : 'rolls'} ({panelPlan.rollWastePct}% waste)
                  {panelPlan.rollLengthEstimated ? ' · estimate' : ''}
                </span>
              ) : artwork && placement ? (
                <span>
                  Artwork: {artwork.naturalWidth}×{artwork.naturalHeight} px ·{' '}
                  {placement.isExactMatch
                    ? 'Exact wall ratio match'
                    : placement.isFullyContained
                      ? '100% visible (no crop, no stretch)'
                      : 'Overflow preview (proportional scale)'}
                </span>
              ) : (
                <span>No artwork loaded · Drag blue lines to adjust zones</span>
              )}
            </div>
            <div className="font-mono tabular-nums text-[#18181B]">
              Zones {zoneMetrics.topPct}% / {zoneMetrics.middlePct}% / {zoneMetrics.bottomPct}%
            </div>
          </>
        )}

        {activeView === 'extensions' && (
          <>
            <div className="font-mono tabular-nums truncate">
              Mode: {extensionMode === 'tile' ? 'Seamless Wrap (Tile)' : 'Mirrored Edge (Reflect)'}{' '}
              · Wing width {extensionWidthPct}% ({formatDimension(wallWidth * wingFraction, unit)})
            </div>
            <div className="font-mono tabular-nums text-[#18181B]">
              Total span {formatDimension(wallWidth * (1 + wingFraction * 2), unit)}
            </div>
          </>
        )}

        {activeView === 'seam' && (
          <>
            <div className="font-mono tabular-nums truncate">
              {extensionMode === 'tile'
                ? 'Inspecting Right Edge → Left Edge wrap join'
                : 'Inspecting Right Edge → Mirrored Right Edge join'}{' '}
              · Zoom {seamZoom}×
            </div>
            {seamDeltaLabel && (
              <div className="font-mono tabular-nums text-[#18181B]">{seamDeltaLabel}</div>
            )}
          </>
        )}
      </div>
    </section>
  );
};
