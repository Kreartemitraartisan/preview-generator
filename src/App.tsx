import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { type AiPanelRecommendation, PlannerControls } from './components/PlannerControls';
import sampleMuralSrc from './assets/images/sample_panoramic_mural_1796366063410.webp';
import { WallCanvasStage } from './components/WallCanvasStage';
import {
  type ArtworkInfo,
  DEFAULT_MATERIALS,
  DEFAULT_PANEL_OVERLAP_CM,
  type ExtensionMode,
  type FitMode,
  type MaterialSpec,
  type PanelOrientationMode,
  type PlannerView,
  type Unit,
  type ZoneSplits,
  calculateAspectRatioInfo,
  computeArtworkPlacement,
  computePanelPlan,
  computeZoneMetrics,
  convertToCm,
  convertUnit,
  evaluateAllMaterialPlans,
  formatNumber,
  validateWallDimensions,
} from './utils/muralMath';

const PrintableGuideModal = lazy(() =>
  import('./components/PrintableGuideModal').then(({ PrintableGuideModal }) => ({
    default: PrintableGuideModal,
  }))
);

function measureVerticalEdgeDelta(img: HTMLImageElement): number | null {
  try {
    const sampleH = Math.min(240, Math.max(16, img.naturalHeight));
    const sampleW = Math.min(480, Math.max(16, img.naturalWidth));
    const canvas = document.createElement('canvas');
    canvas.width = sampleW;
    canvas.height = sampleH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, sampleW, sampleH);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

    let totalDiff = 0;
    for (let y = 0; y < sampleH; y++) {
      const leftIdx = (y * sampleW + 0) * 4;
      const rightIdx = (y * sampleW + (sampleW - 1)) * 4;
      const dr = Math.abs(data[leftIdx] - data[rightIdx]);
      const dg = Math.abs(data[leftIdx + 1] - data[rightIdx + 1]);
      const db = Math.abs(data[leftIdx + 2] - data[rightIdx + 2]);
      totalDiff += (dr + dg + db) / (3 * 255);
    }
    return Number(((totalDiff / sampleH) * 100).toFixed(1));
  } catch {
    return null;
  }
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingImageRef = useRef<HTMLImageElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [unit, setUnit] = useState<Unit>('cm');
  const [widthInput, setWidthInput] = useState<string>('480');
  const [heightInput, setHeightInput] = useState<string>('270');
  const [validWall, setValidWall] = useState<{ width: number; height: number }>({
    width: 480,
    height: 270,
  });
  const [areaLocked, setAreaLocked] = useState<boolean>(false);

  const [splits, setSplits] = useState<ZoneSplits>({
    topEndPct: 30,
    bottomStartPct: 72,
  });
  const [showZones, setShowZones] = useState<boolean>(true);

  const [materials, setMaterials] = useState<MaterialSpec[]>(DEFAULT_MATERIALS);
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(DEFAULT_MATERIALS[0].id);
  const [orientationMode, setOrientationMode] = useState<PanelOrientationMode>('vertical');
  const [overlapCm, setOverlapCm] = useState<number>(DEFAULT_PANEL_OVERLAP_CM);
  const [trimBleedCm, setTrimBleedCm] = useState<number>(2);
  const [manualDividers, setManualDividers] = useState<{ layout: string; positions: number[] } | null>(null);
  const [showPanelOverlay, setShowPanelOverlay] = useState<boolean>(true);

  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<AiPanelRecommendation | null>(null);
  const [projectName, setProjectName] = useState('');
  const [printLanguage, setPrintLanguage] = useState<'id' | 'en'>('id');
  const [showPrintGuide, setShowPrintGuide] = useState<boolean>(false);

  const [activeView, setActiveView] = useState<PlannerView>('composition');
  const [fitMode, setFitMode] = useState<FitMode>('contain');
  const [extensionWidthPct, setExtensionWidthPct] = useState<number>(35);
  const [extensionMode, setExtensionMode] = useState<ExtensionMode>('tile');
  const [seamZoom, setSeamZoom] = useState<1 | 2 | 4>(2);
  const [seamPanYPct, setSeamPanYPct] = useState<number>(50);
  const [showSeamLine, setShowSeamLine] = useState<boolean>(true);

  const [artwork, setArtwork] = useState<ArtworkInfo | null>(null);
  const [edgeWrapDeltaPct, setEdgeWrapDeltaPct] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const validation = useMemo(
    () => validateWallDimensions(widthInput, heightInput, unit),
    [widthInput, heightInput, unit]
  );

  useEffect(() => {
    if (validation.valid) {
      setValidWall({ width: validation.width, height: validation.height });
    }
  }, [validation]);

  const cancelPendingImage = useCallback(() => {
    const pending = pendingImageRef.current;
    if (!pending) return;
    pending.onload = null;
    pending.onerror = null;
    if (pending.src.startsWith('blob:')) URL.revokeObjectURL(pending.src);
    pendingImageRef.current = null;
  }, []);

  const loadImageMetadata = useCallback((src: string, name: string, isSample: boolean) => {
    cancelPendingImage();
    const img = new Image();
    pendingImageRef.current = img;
    img.onload = () => {
      pendingImageRef.current = null;
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = isSample ? null : src;
      setUploadError(null);
      setArtwork({
        src,
        name,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        isSample,
      });
      setEdgeWrapDeltaPct(measureVerticalEdgeDelta(img));
    };
    img.onerror = () => {
      cancelPendingImage();
      setUploadError('Could not decode image file. Please try PNG, JPG, or WEBP.');
    };
    img.src = src;
  }, [cancelPendingImage]);

  const loadSample = useCallback(() => {
    loadImageMetadata(sampleMuralSrc, 'Sample Panoramic Fresco', true);
  }, [loadImageMetadata]);

  useEffect(() => {
    loadSample();
    return () => {
      cancelPendingImage();
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, [cancelPendingImage, loadSample]);

  const handleUnitChange = (nextUnit: Unit) => {
    if (nextUnit === unit) return;
    const nextW = convertUnit(validWall.width, unit, nextUnit);
    const nextH = convertUnit(validWall.height, unit, nextUnit);
    setUnit(nextUnit);
    setWidthInput(formatNumber(nextW, nextUnit));
    setHeightInput(formatNumber(nextH, nextUnit));
    setValidWall({ width: nextW, height: nextH });
  };

  const handleApplyPresetWall = (wCm: number, hCm: number) => {
    if (areaLocked) return;
    const w = convertUnit(wCm, 'cm', unit);
    const h = convertUnit(hCm, 'cm', unit);
    setWidthInput(formatNumber(w, unit));
    setHeightInput(formatNumber(h, unit));
    setValidWall({ width: w, height: h });
  };

  const handleFileSelected = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setUploadError('Unsupported file type. Select a PNG, JPG, WEBP, or SVG image.');
      return;
    }
    loadImageMetadata(URL.createObjectURL(file), file.name, false);
  };

  const handleClearArtwork = () => {
    cancelPendingImage();
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setArtwork(null);
    setEdgeWrapDeltaPct(null);
    setUploadError(null);
  };

  const triggerUploadDialog = () => {
    fileInputRef.current?.click();
  };

  const wallWidthCm = useMemo(() => convertToCm(validWall.width, unit), [validWall.width, unit]);
  const wallHeightCm = useMemo(() => convertToCm(validWall.height, unit), [validWall.height, unit]);

  const aspectInfo = useMemo(
    () => calculateAspectRatioInfo(validWall.width, validWall.height),
    [validWall.width, validWall.height]
  );

  const zoneMetrics = useMemo(
    () => computeZoneMetrics(validWall.height, splits),
    [validWall.height, splits]
  );

  const selectedMaterial = useMemo(
    () => materials.find((m) => m.id === selectedMaterialId) ?? materials[0],
    [materials, selectedMaterialId]
  );

  const dividerLayout = JSON.stringify([selectedMaterial.id, wallWidthCm, overlapCm, trimBleedCm]);
  const dividerPositions = manualDividers?.layout === dividerLayout ? manualDividers.positions : undefined;

  const activePlan = useMemo(
    () =>
      computePanelPlan(
        wallWidthCm,
        wallHeightCm,
        splits,
        selectedMaterial,
        orientationMode,
        overlapCm,
        trimBleedCm,
        dividerPositions
      ),
    [wallWidthCm, wallHeightCm, splits, selectedMaterial, orientationMode, overlapCm, trimBleedCm, dividerPositions]
  );

  const handleAddMaterial = (mat: Omit<MaterialSpec, 'id'>) => {
    const id = `custom-${Date.now()}`;
    setMaterials((prev) => [...prev, { ...mat, id }]);
    setSelectedMaterialId(id);
    setAiSuggestion(null);
  };

  const handleRequestAiSuggestion = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const allPlans = evaluateAllMaterialPlans(
        wallWidthCm,
        wallHeightCm,
        splits,
        materials,
        overlapCm,
        trimBleedCm
      );
      const viablePlans = allPlans.filter((plan) => plan.installationAllowed);
      if (viablePlans.length > 48) viablePlans.sort((a, b) => b.efficiencyScore - a.efficiencyScore);
      const zonesPct = computeZoneMetrics(100, splits);

      const response = await fetch('/api/suggest-panels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wallWidthCm,
          wallHeightCm,
          wallAreaSqM: activePlan.wallAreaSqM,
          zones: {
            topPct: zonesPct.topPct,
            middlePct: zonesPct.middlePct,
            bottomPct: zonesPct.bottomPct,
          },
          overlapCm,
          trimBleedCm,
          candidates: viablePlans.slice(0, 48).map((p) => ({
            materialId: p.materialId,
            materialName: p.materialName,
            rollWidthCm: p.rollWidthCm,
            printWidthCm: p.printWidthCm,
            overlapCm: p.overlapCm,
            rollLengthEstimated: p.rollLengthEstimated,
            rollLengthM: p.rollLengthM,
            orientationMode: p.orientationMode,
            panelCount: p.panelCount,
            verticalCount: p.verticalCount,
            horizontalCount: p.horizontalCount,
            seamCount: p.seamCount,
            rollsNeeded: p.rollsNeeded,
            usedLinearM: p.usedLinearM,
            totalRollLinearM: p.totalRollLinearM,
            leftoverLinearM: p.leftoverLinearM,
            rollWastePct: p.rollWastePct,
            cutWastePct: p.cutWastePct,
            efficiencyScore: p.efficiencyScore,
            feasibleWithoutSplice: p.feasibleWithoutSplice,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate AI panel suggestion.');
      }
      setAiSuggestion(data as AiPanelRecommendation);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Failed to reach AI advisor.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyAiSuggestion = () => {
    if (!aiSuggestion) return;
    setSelectedMaterialId(aiSuggestion.recommendedMaterialId);
    setOrientationMode(aiSuggestion.recommendedOrientation);
    setShowPanelOverlay(true);
    setActiveView('composition');
  };

  const handleOpenPrintGuide = () => {
    if (!activePlan.installationAllowed) return;
    setAreaLocked(true);
    setShowPrintGuide(true);
  };

  const placement = useMemo(() => {
    if (!artwork) return null;
    return computeArtworkPlacement(
      validWall.width,
      validWall.height,
      artwork.naturalWidth,
      artwork.naturalHeight,
      fitMode
    );
  }, [artwork, validWall.width, validWall.height, fitMode]);

  const artworkAspectLabel = useMemo(() => {
    if (!artwork) return null;
    const info = calculateAspectRatioInfo(artwork.naturalWidth, artwork.naturalHeight);
    return info.integerLabel ? `${info.decimalLabel} (${info.integerLabel})` : info.decimalLabel;
  }, [artwork]);

  const seamDeltaLabel = useMemo(() => {
    if (!artwork) return null;
    if (extensionMode === 'mirror') {
      return 'Edge delta: 0.0% (mirrored join)';
    }
    if (edgeWrapDeltaPct === null) return null;
    const status =
      edgeWrapDeltaPct <= 4
        ? 'seamless match'
        : edgeWrapDeltaPct <= 12
          ? 'minor tonal shift'
          : 'visible seam';
    return `Wrap edge delta: ${edgeWrapDeltaPct}% (${status})`;
  }, [artwork, extensionMode, edgeWrapDeltaPct]);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F4F4F2] text-[#18181B] print:min-h-0 print:bg-white">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelected(file);
          e.target.value = '';
        }}
      />

      <HeaderBar
        activeView={activeView}
        onViewChange={setActiveView}
        onUploadClick={triggerUploadDialog}
      />

      <main className="no-print flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_392px] gap-4 sm:gap-6 items-start">
          <div className="min-w-0 space-y-3">
            <WallCanvasStage
              wallWidth={validWall.width}
              wallHeight={validWall.height}
              unit={unit}
              aspectDecimalLabel={aspectInfo.decimalLabel}
              aspectIntegerLabel={aspectInfo.integerLabel}
              activeView={activeView}
              onViewChange={setActiveView}
              splits={splits}
              zoneMetrics={zoneMetrics}
              showZones={showZones}
              onToggleZones={() => setShowZones((prev) => !prev)}
              areaLocked={areaLocked}
              showPanelOverlay={showPanelOverlay}
              onTogglePanelOverlay={() => setShowPanelOverlay((prev) => !prev)}
              panelPlan={activePlan}
              onMovePanelDivider={(index, xCm) => {
                const positions = activePlan.verticalDividers.map((divider, i) => i === index ? xCm : divider.xCm);
                setManualDividers({ layout: dividerLayout, positions });
              }}
              onOpenPrintGuide={handleOpenPrintGuide}
              artwork={artwork}
              placement={placement}
              fitMode={fitMode}
              extensionWidthPct={extensionWidthPct}
              extensionMode={extensionMode}
              seamZoom={seamZoom}
              seamPanYPct={seamPanYPct}
              onSeamPanYChange={setSeamPanYPct}
              showSeamLine={showSeamLine}
              onUploadClick={triggerUploadDialog}
              onLoadSample={loadSample}
              seamDeltaLabel={seamDeltaLabel}
            />
            <div className="rounded-xl border border-[#E4E4E0] bg-white px-4 py-3">
              <label htmlFor="project-name" className="mb-1.5 block text-sm font-semibold">Nama proyek</label>
              <input
                id="project-name"
                type="text"
                maxLength={120}
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                placeholder="Mis. Mural Lobi Krearte"
                className="w-full rounded-lg border border-[#D4D4CE] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[#00728A]"
              />
            </div>
          </div>

          <PlannerControls
            unit={unit}
            onUnitChange={handleUnitChange}
            widthInput={widthInput}
            heightInput={heightInput}
            onWidthInputChange={setWidthInput}
            onHeightInputChange={setHeightInput}
            dimensionError={validation.error}
            wallWidth={validWall.width}
            wallHeight={validWall.height}
            aspectDecimalLabel={aspectInfo.decimalLabel}
            aspectIntegerLabel={aspectInfo.integerLabel}
            onApplyPresetWall={handleApplyPresetWall}
            areaLocked={areaLocked}
            onToggleAreaLock={() => setAreaLocked((prev) => !prev)}
            splits={splits}
            zoneMetrics={zoneMetrics}
            onSplitsChange={setSplits}
            materials={materials}
            selectedMaterialId={selectedMaterialId}
            onSelectMaterial={setSelectedMaterialId}
            onAddMaterial={handleAddMaterial}
            orientationMode={orientationMode}
            onOrientationModeChange={setOrientationMode}
            overlapCm={activePlan.overlapCm}
            overlapDisabled={Boolean(selectedMaterial.nonJoin)}
            onOverlapChange={setOverlapCm}
            trimBleedCm={trimBleedCm}
            onTrimBleedChange={setTrimBleedCm}
            activePlan={activePlan}
            showPanelOverlay={showPanelOverlay}
            onTogglePanelOverlay={() => setShowPanelOverlay((prev) => !prev)}
            onRequestAiSuggestion={handleRequestAiSuggestion}
            aiLoading={aiLoading}
            aiError={aiError}
            aiSuggestion={aiSuggestion}
            onApplyAiSuggestion={handleApplyAiSuggestion}
            onOpenPrintGuide={handleOpenPrintGuide}
            artwork={artwork}
            placement={placement}
            artworkAspectLabel={artworkAspectLabel}
            uploadError={uploadError}
            onUploadClick={triggerUploadDialog}
            onFileDrop={handleFileSelected}
            onLoadSample={loadSample}
            onClearArtwork={handleClearArtwork}
            fitMode={fitMode}
            onFitModeChange={setFitMode}
            activeView={activeView}
            onViewChange={setActiveView}
            extensionWidthPct={extensionWidthPct}
            onExtensionWidthChange={setExtensionWidthPct}
            extensionMode={extensionMode}
            onExtensionModeChange={setExtensionMode}
            seamZoom={seamZoom}
            onSeamZoomChange={setSeamZoom}
            seamPanYPct={seamPanYPct}
            onSeamPanYChange={setSeamPanYPct}
            showSeamLine={showSeamLine}
            onToggleSeamLine={() => setShowSeamLine((prev) => !prev)}
            seamDeltaLabel={seamDeltaLabel}
          />
        </div>
      </main>

      {showPrintGuide && (
        <Suspense fallback={<div role="status" className="fixed bottom-4 right-4 z-50 rounded bg-white p-3 shadow">Loading guide…</div>}>
          <PrintableGuideModal
            open={showPrintGuide}
            projectName={projectName.trim()}
            language={printLanguage}
            onLanguageChange={setPrintLanguage}
            onClose={() => setShowPrintGuide(false)}
            wallWidthCm={wallWidthCm}
            wallHeightCm={wallHeightCm}
            unit={unit}
            aspectDecimalLabel={aspectInfo.decimalLabel}
            aspectIntegerLabel={aspectInfo.integerLabel}
            splits={splits}
            zoneMetrics={computeZoneMetrics(wallHeightCm, splits)}
            plan={activePlan}
            overlapCm={activePlan.overlapCm}
            trimBleedCm={trimBleedCm}
            artwork={artwork}
            placement={placement}
            areaLocked={areaLocked}
          />
        </Suspense>
      )}
    </div>
  );
}
