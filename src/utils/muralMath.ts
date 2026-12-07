export type Unit = 'cm' | 'm' | 'in' | 'ft';

export type FitMode = 'contain' | 'align-width' | 'align-height';

export type ExtensionMode = 'tile' | 'mirror';

export type PlannerView = 'composition' | 'extensions' | 'seam';

export interface ZoneSplits {
  /** Percentage from top (0..100) where Top zone ends and Middle zone starts */
  topEndPct: number;
  /** Percentage from top (0..100) where Middle zone ends and Bottom zone starts */
  bottomStartPct: number;
}

export interface ZoneMetrics {
  topPct: number;
  middlePct: number;
  bottomPct: number;
  topHeight: number;
  middleHeight: number;
  bottomHeight: number;
}

export interface ArtworkInfo {
  src: string;
  name: string;
  naturalWidth: number;
  naturalHeight: number;
  isSample: boolean;
}

export interface ArtworkPlacement {
  /** Width relative to the wall frame width (percentage, e.g. 100 = exact wall width) */
  widthPct: number;
  /** Height relative to the wall frame height (percentage, e.g. 100 = exact wall height) */
  heightPct: number;
  /** Left offset relative to wall frame width (%) */
  leftPct: number;
  /** Top offset relative to wall frame height (%) */
  topPct: number;
  /** Rendered width in physical wall units */
  physicalWidth: number;
  /** Rendered height in physical wall units */
  physicalHeight: number;
  /** Horizontal difference: positive = wall has uncovered space; negative = artwork overflows */
  horizontalDelta: number;
  /** Vertical difference: positive = wall has uncovered space; negative = artwork overflows */
  verticalDelta: number;
  /** True when artwork matches wall aspect ratio within 0.5% tolerance */
  isExactMatch: boolean;
  /** True when 100% of artwork fits inside the wall without any cropping */
  isFullyContained: boolean;
}

const METERS_PER_UNIT: Record<Unit, number> = {
  cm: 0.01,
  m: 1,
  in: 0.0254,
  ft: 0.3048,
};

export const UNIT_LABELS: Record<Unit, string> = {
  cm: 'cm',
  m: 'm',
  in: 'in',
  ft: 'ft',
};

export function convertToMeters(value: number, unit: Unit): number {
  return value * METERS_PER_UNIT[unit];
}

export function convertFromMeters(meters: number, unit: Unit): number {
  return meters / METERS_PER_UNIT[unit];
}

export function convertUnit(value: number, from: Unit, to: Unit): number {
  if (from === to) return value;
  const converted = convertFromMeters(convertToMeters(value, from), to);
  const precision = to === 'm' || to === 'ft' ? 2 : 1;
  return Number(converted.toFixed(precision));
}

export function formatNumber(value: number, unit: Unit): string {
  if (!Number.isFinite(value)) return '0';
  const decimals = unit === 'm' || unit === 'ft' ? 2 : 1;
  const fixed = value.toFixed(decimals);
  return fixed.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
}

export function formatDimension(value: number, unit: Unit): string {
  return `${formatNumber(value, unit)} ${UNIT_LABELS[unit]}`;
}

export function calculateAreaSqMeters(width: number, height: number, unit: Unit): number {
  const wM = convertToMeters(width, unit);
  const hM = convertToMeters(height, unit);
  return wM * hM;
}

export function calculateAreaSqFeet(width: number, height: number, unit: Unit): number {
  return calculateAreaSqMeters(width, height, unit) * 10.7639104167;
}

export function validateWallDimensions(
  widthRaw: string,
  heightRaw: string,
  unit: Unit
): { valid: boolean; width: number; height: number; error?: string } {
  const w = Number.parseFloat(widthRaw);
  const h = Number.parseFloat(heightRaw);

  if (!Number.isFinite(w) || !Number.isFinite(h)) {
    return { valid: false, width: 0, height: 0, error: 'Enter valid numeric width and height.' };
  }
  if (w <= 0 || h <= 0) {
    return { valid: false, width: 0, height: 0, error: 'Dimensions must be greater than zero.' };
  }

  const wMeters = convertToMeters(w, unit);
  const hMeters = convertToMeters(h, unit);

  if (wMeters < 0.2 || hMeters < 0.2) {
    return { valid: false, width: w, height: h, error: 'Minimum wall dimension is 20 cm (0.2 m).' };
  }
  if (wMeters > 100 || hMeters > 50) {
    return { valid: false, width: w, height: h, error: 'Maximum supported wall size is 100 m × 50 m.' };
  }

  return { valid: true, width: w, height: h };
}

/**
 * Computes exact decimal ratio and nearest clean integer ratio (e.g. 16:9, 2:1, 3:2)
 * using continued fractions within a 1.2% tolerance.
 */
export function calculateAspectRatioInfo(width: number, height: number): {
  exactRatio: number;
  decimalLabel: string;
  integerLabel: string | null;
} {
  if (width <= 0 || height <= 0 || !Number.isFinite(width) || !Number.isFinite(height)) {
    return { exactRatio: 1, decimalLabel: '1.00 : 1', integerLabel: '1 : 1' };
  }

  const ratio = width / height;
  const decimalLabel = `${ratio.toFixed(2)} : 1`;

  // Continued fraction approximation for clean integer ratios up to denominator 24
  let bestNum = Math.round(ratio);
  let bestDen = 1;
  let bestErr = Math.abs(ratio - bestNum);

  for (let den = 1; den <= 24; den++) {
    const num = Math.round(ratio * den);
    if (num <= 0) continue;
    const approx = num / den;
    const relErr = Math.abs(approx - ratio) / ratio;
    if (relErr < 0.008 && relErr < bestErr) {
      bestErr = relErr;
      bestNum = num;
      bestDen = den;
      if (relErr < 0.0005) break;
    }
  }

  // Simplify GCD
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(bestNum, bestDen);
  const simpNum = bestNum / divisor;
  const simpDen = bestDen / divisor;

  const integerLabel =
    bestErr <= 0.008 && simpNum <= 32 && simpDen <= 24 ? `${simpNum} : ${simpDen}` : null;

  return {
    exactRatio: ratio,
    decimalLabel,
    integerLabel,
  };
}

export const MIN_ZONE_PCT = 5;

export function clampZoneSplits(next: ZoneSplits, minPct = MIN_ZONE_PCT): ZoneSplits {
  let topEnd = Math.round(next.topEndPct * 10) / 10;
  let bottomStart = Math.round(next.bottomStartPct * 10) / 10;

  topEnd = Math.max(minPct, Math.min(100 - minPct * 2, topEnd));
  bottomStart = Math.max(topEnd + minPct, Math.min(100 - minPct, bottomStart));

  // Ensure exact 1-decimal cleanliness
  topEnd = Number(topEnd.toFixed(1));
  bottomStart = Number(bottomStart.toFixed(1));

  return { topEndPct: topEnd, bottomStartPct: bottomStart };
}

export function computeZoneMetrics(wallHeight: number, splits: ZoneSplits): ZoneMetrics {
  const safe = clampZoneSplits(splits);
  const topPct = safe.topEndPct;
  const bottomPct = Number((100 - safe.bottomStartPct).toFixed(1));
  const middlePct = Number((100 - topPct - bottomPct).toFixed(1));

  const topHeight = (wallHeight * topPct) / 100;
  const middleHeight = (wallHeight * middlePct) / 100;
  const bottomHeight = wallHeight - topHeight - middleHeight;

  return {
    topPct,
    middlePct,
    bottomPct,
    topHeight,
    middleHeight,
    bottomHeight,
  };
}

/**
 * Computes proportional artwork placement inside the target wall frame.
 * Never stretches the artwork (scale factor is strictly uniform across X and Y).
 * Default 'contain' mode guarantees zero accidental cropping.
 */
export function computeArtworkPlacement(
  wallWidth: number,
  wallHeight: number,
  imgWidth: number,
  imgHeight: number,
  fitMode: FitMode
): ArtworkPlacement {
  const wallRatio = wallWidth / wallHeight;
  const imgRatio = imgWidth / imgHeight;
  const isExactMatch = Math.abs(wallRatio - imgRatio) / wallRatio <= 0.005;

  let widthPct = 100;
  let heightPct = 100;

  if (fitMode === 'contain') {
    if (imgRatio > wallRatio) {
      // Artwork is wider than wall: fit width to 100%, height shrinks proportionally
      widthPct = 100;
      heightPct = (wallRatio / imgRatio) * 100;
    } else {
      // Artwork is taller/narrower than wall: fit height to 100%, width shrinks proportionally
      heightPct = 100;
      widthPct = (imgRatio / wallRatio) * 100;
    }
  } else if (fitMode === 'align-width') {
    widthPct = 100;
    heightPct = (wallRatio / imgRatio) * 100;
  } else {
    // align-height
    heightPct = 100;
    widthPct = (imgRatio / wallRatio) * 100;
  }

  const leftPct = (100 - widthPct) / 2;
  const topPct = (100 - heightPct) / 2;

  const physicalWidth = (wallWidth * widthPct) / 100;
  const physicalHeight = (wallHeight * heightPct) / 100;

  const horizontalDelta = wallWidth - physicalWidth;
  const verticalDelta = wallHeight - physicalHeight;

  return {
    widthPct,
    heightPct,
    leftPct,
    topPct,
    physicalWidth,
    physicalHeight,
    horizontalDelta,
    verticalDelta,
    isExactMatch,
    isFullyContained: widthPct <= 100.01 && heightPct <= 100.01,
  };
}

/**
 * Computes exact pixel box dimensions inside an available stage viewport
 * so a target aspect ratio fits cleanly without overflow or distortion.
 */
export function fitAspectBoxToStage(
  stageWidth: number,
  stageHeight: number,
  targetAspectRatio: number,
  paddingPx = 16
): { width: number; height: number } {
  const availW = Math.max(80, stageWidth - paddingPx * 2);
  const availH = Math.max(80, stageHeight - paddingPx * 2);
  const safeRatio = Math.max(0.15, Math.min(12, targetAspectRatio));

  let width = availW;
  let height = width / safeRatio;

  if (height > availH) {
    height = availH;
    width = height * safeRatio;
  }

  return {
    width: Math.floor(width),
    height: Math.floor(height),
  };
}

// ============================================================================
// Panel Mix, Material Roll Optimization & Print Guide Geometry
// ============================================================================

export type PanelOrientationMode = 'vertical' | 'mixed';

export interface MaterialSpec {
  id: string;
  name: string;
  rollWidthCm: number;
  rollLengthM: number;
  finishNote: string;
  category?: string;
  printWidthCm?: number;
  nonJoin?: boolean;
}

export const DEFAULT_PANEL_OVERLAP_CM = 3;
export const ASSUMED_CATALOG_ROLL_LENGTH_M = 15;

const CATALOG_GROUPS: [category: string, materials: [id: string, name: string, rollWidthCm: number, printWidthCm: number][]][] = [
  ['Wallpaper Standard', [
    ['smooth-sand', 'Smooth Sand', 106, 104],
    ['industrial', 'Industrial', 106, 104],
  ]],
  ['Special Effect Wallpaper', [
    ['staw-metallic', 'Staw Raw Texture Metallic', 107, 105],
    ['staw-metallic-flx', 'Staw Raw Texture Metallic FLX', 107, 104],
    ['abstract-metallic', 'Abstract Embossing Texture-Metallic', 137, 134],
    ['gold-metallic', 'Gold Metallic — NON JOIN INSTALLATION', 107, 104],
    ['japanese-silk', 'Metallic Silver Japanese Silk L137', 137, 134],
    ['raw-non-woven', 'White or Creamy Raw Texture Non Woven', 137, 135],
    ['art-texture', 'Art Texture', 137, 135],
  ]],
  ['Self-Adhesive Wallpaper', [
    ['art-fabric', 'Art Fabric', 152, 150],
  ]],
  ['Non Woven Wallpaper', [
    ['plain-smooth', 'Plain Smooth — While Stock Last', 137, 135],
  ]],
  ['FabricBack Wallpaper', [
    ['concrete-texture', 'Concrete Texture', 140, 138],
    ['cross-hatch-linen', 'Cross Hatch Linen', 140, 138],
    ['fine-sand-texture', 'Fine Sand Texture', 140, 138],
  ]],
];

export const DEFAULT_MATERIALS: MaterialSpec[] = CATALOG_GROUPS.flatMap(([category, materials]) =>
  materials.map(([id, name, rollWidthCm, printWidthCm]) => ({
    id, name, category, rollWidthCm, printWidthCm,
    rollLengthM: ASSUMED_CATALOG_ROLL_LENGTH_M,
    finishNote: category,
    nonJoin: id === 'gold-metallic',
  }))
);

export interface MuralPanel {
  id: string;
  index: number;
  orientation: 'vertical' | 'horizontal';
  zoneLabel: string;
  xCm: number;
  yCm: number;
  coverWidthCm: number;
  coverHeightCm: number;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
  cutWidthCm: number;
  cutHeightCm: number;
  rollLengthUsedM: number;
  overlapCm: number;
}

export interface PanelDivider {
  xCm: number;
  minCm: number;
  maxCm: number;
}

export interface PanelPlanSummary {
  materialId: string;
  materialName: string;
  orientationMode: PanelOrientationMode;
  overlapCm: number;
  printWidthCm: number;
  installationAllowed: boolean;
  rollLengthEstimated: boolean;
  panels: MuralPanel[];
  verticalDividers: PanelDivider[];
  panelCount: number;
  verticalCount: number;
  horizontalCount: number;
  seamCount: number;
  rollsNeeded: number;
  rollWidthCm: number;
  rollLengthM: number;
  totalRollLinearM: number;
  usedLinearM: number;
  leftoverLinearM: number;
  wallAreaSqM: number;
  totalRollAreaSqM: number;
  printedAreaSqM: number;
  rollWastePct: number;
  cutWastePct: number;
  efficiencyScore: number;
  feasibleWithoutSplice: boolean;
  notes: string[];
}

export function convertToCm(value: number, unit: Unit): number {
  return convertToMeters(value, unit) * 100;
}

export function convertFromCm(cm: number, unit: Unit): number {
  return convertFromMeters(cm / 100, unit);
}

/**
 * First-Fit Decreasing bin-packing of linear panel cuts into standard rolls.
 */
function packPanelsIntoRolls(cutLengthsM: number[], rollLengthM: number): number {
  if (cutLengthsM.length === 0) return 0;
  const sorted = [...cutLengthsM].sort((a, b) => b - a);
  const rollRemains: number[] = [];

  for (const len of sorted) {
    // If a single panel exceeds rollLengthM (already spliced upstream, safety guard)
    const placedIdx = rollRemains.findIndex((rem) => rem + 1e-6 >= len);
    if (placedIdx >= 0) {
      rollRemains[placedIdx] = Math.max(0, rollRemains[placedIdx] - len);
    } else {
      rollRemains.push(Math.max(0, rollLengthM - len));
    }
  }

  return rollRemains.length;
}

interface BandRect {
  zoneLabel: string;
  orientation: 'vertical' | 'horizontal';
  xCm: number;
  yCm: number;
  widthCm: number;
  heightCm: number;
}

function countEqualCuts(span: number, limit: number, startBleed: number, endBleed: number): number {
  if (span + startBleed + endBleed <= limit) return 1;
  return Math.max(2, Math.ceil(span / (limit - Math.max(startBleed, endBleed))));
}

function generatePanelsForBand(
  band: BandRect,
  wallWidthCm: number,
  wallHeightCm: number,
  material: MaterialSpec,
  overlapCm: number,
  trimBleedCm: number,
  dividerPositions?: readonly number[]
): { panels: Omit<MuralPanel, 'id' | 'index'>[]; internalSeams: number; neededSplice: boolean } {
  const printWidth = material.printWidthCm ?? material.rollWidthCm;
  const rollLengthCm = material.rollLengthM * 100;
  const vertical = band.orientation === 'vertical';
  const topBleed = band.yCm === 0 ? trimBleedCm : 0;
  const bottomBleed = Math.abs(band.yCm + band.heightCm - wallHeightCm) < 1e-6 ? trimBleedCm : 0;
  const cols = countEqualCuts(
    band.widthCm, (vertical ? printWidth : rollLengthCm) - 2 * overlapCm, trimBleedCm, trimBleedCm
  );
  const rows = countEqualCuts(
    band.heightCm, (vertical ? rollLengthCm : printWidth) - 2 * overlapCm, topBleed, bottomBleed
  );
  const equalColumnWidth = band.widthCm / cols;
  const requestedEdges = dividerPositions && [0, ...dividerPositions, band.widthCm];
  const edges = requestedEdges?.length === cols + 1 &&
    requestedEdges.slice(1).every((edge, i) => {
      const maxWidth = printWidth - 2 * overlapCm
        - (i === 0 ? trimBleedCm : 0) - (i === cols - 1 ? trimBleedCm : 0);
      const width = edge - requestedEdges[i];
      return width > 0 && width <= maxWidth + 1e-8;
    }) ? requestedEdges : undefined;
  const coverH = band.heightCm / rows;
  const panels: Omit<MuralPanel, 'id' | 'index'>[] = [];

  for (let i = 0; i < cols * rows; i++) {
    const c = vertical ? Math.floor(i / rows) : i % cols;
    const r = vertical ? i % rows : Math.floor(i / cols);
    const colStart = edges?.[c] ?? c * equalColumnWidth;
    const coverW = edges ? edges[c + 1] - colStart : equalColumnWidth;
    const xCm = band.xCm + colStart;
    const yCm = band.yCm + r * coverH;
    const cutW = coverW + 2 * overlapCm + (c === 0 ? trimBleedCm : 0) + (c === cols - 1 ? trimBleedCm : 0);
    const cutH = coverH + 2 * overlapCm + (r === 0 ? topBleed : 0) + (r === rows - 1 ? bottomBleed : 0);
    panels.push({
      orientation: band.orientation,
      zoneLabel: band.zoneLabel,
      xCm,
      yCm,
      coverWidthCm: coverW,
      coverHeightCm: coverH,
      leftPct: (xCm / wallWidthCm) * 100,
      topPct: (yCm / wallHeightCm) * 100,
      widthPct: (coverW / wallWidthCm) * 100,
      heightPct: (coverH / wallHeightCm) * 100,
      cutWidthCm: Number(cutW.toFixed(1)),
      cutHeightCm: Number(cutH.toFixed(1)),
      rollLengthUsedM: Number(((vertical ? cutH : cutW) / 100).toFixed(3)),
      overlapCm,
    });
  }

  return {
    panels,
    internalSeams: vertical ? cols - 1 + cols * (rows - 1) : rows - 1 + rows * (cols - 1),
    neededSplice: vertical ? rows > 1 : cols > 1,
  };
}

function buildSummaryFromBands(
  bands: BandRect[],
  wallWidthCm: number,
  wallHeightCm: number,
  material: MaterialSpec,
  orientationMode: PanelOrientationMode,
  overlapCm: number,
  trimBleedCm: number,
  dividerPositions?: readonly number[]
): PanelPlanSummary {
  const rawPanels: Omit<MuralPanel, 'id' | 'index'>[] = [];
  let seamCount = Math.max(0, bands.length - 1); // Horizontal zone seams between bands
  let anySplice = false;

  for (const band of bands) {
    const res = generatePanelsForBand(
      band,
      wallWidthCm,
      wallHeightCm,
      material,
      overlapCm,
      trimBleedCm,
      dividerPositions
    );
    rawPanels.push(...res.panels);
    seamCount += res.internalSeams;
    if (res.neededSplice) anySplice = true;
  }

  const panels: MuralPanel[] = rawPanels.map((p, idx) => ({
    ...p,
    id: `P${idx + 1}`,
    index: idx + 1,
  }));

  const verticalCount = panels.filter((p) => p.orientation === 'vertical').length;
  const horizontalCount = panels.filter((p) => p.orientation === 'horizontal').length;
  const usedLinearM = Number(
    panels.reduce((sum, p) => sum + p.rollLengthUsedM, 0).toFixed(2)
  );

  const rollsNeeded = packPanelsIntoRolls(
    panels.map((p) => p.rollLengthUsedM),
    material.rollLengthM
  );

  const totalRollLinearM = Number((rollsNeeded * material.rollLengthM).toFixed(2));
  const leftoverLinearM = Number(Math.max(0, totalRollLinearM - usedLinearM).toFixed(2));

  const wallAreaSqM = (wallWidthCm / 100) * (wallHeightCm / 100);
  const totalRollAreaSqM = totalRollLinearM * (material.rollWidthCm / 100);
  const printedAreaSqM = panels.reduce(
    (sum, p) => sum + (p.cutWidthCm / 100) * (p.cutHeightCm / 100),
    0
  );

  const rollWastePct =
    totalRollAreaSqM > 0
      ? Number(
          Math.max(0, ((totalRollAreaSqM - wallAreaSqM) / totalRollAreaSqM) * 100).toFixed(1)
        )
      : 0;

  const cutWastePct =
    usedLinearM > 0
      ? Number(
          Math.max(
            0,
            ((usedLinearM * (material.rollWidthCm / 100) - wallAreaSqM) /
              (usedLinearM * (material.rollWidthCm / 100))) *
              100
          ).toFixed(1)
        )
      : 0;

  const efficiencyScore = Number(
    Math.max(
      0,
      Math.min(100, 100 - rollWastePct * 0.7 - cutWastePct * 0.3 - seamCount * 0.8)
    ).toFixed(1)
  );

  const notes: string[] = [];
  if (anySplice) {
    notes.push('Wall span exceeds single roll length; panels include lengthwise splice.');
  }
  if (orientationMode === 'mixed') {
    notes.push(`Combines ${verticalCount} vertical & ${horizontalCount} horizontal landscape panels by zone.`);
  }

  const printWidthCm = material.printWidthCm ?? material.rollWidthCm;
  const columns = orientationMode === 'vertical' && !material.nonJoin
    ? panels.filter((panel) => panel.yCm === 0)
    : [];
  const verticalDividers = columns.slice(1).map((right, i) => {
    const left = columns[i];
    const rightEnd = right.xCm + right.coverWidthCm;
    const leftMax = printWidthCm - 2 * overlapCm - (i === 0 ? trimBleedCm : 0);
    const rightMax = printWidthCm - 2 * overlapCm - (i === columns.length - 2 ? trimBleedCm : 0);
    return {
      xCm: right.xCm,
      minCm: Math.max(left.xCm + 1, rightEnd - rightMax),
      maxCm: Math.min(rightEnd - 1, left.xCm + leftMax),
    };
  });

  return {
    materialId: material.id,
    materialName: material.name,
    orientationMode,
    overlapCm,
    printWidthCm,
    installationAllowed: !material.nonJoin || panels.length === 1,
    rollLengthEstimated: Boolean(material.category),
    panels,
    verticalDividers,
    panelCount: panels.length,
    verticalCount,
    horizontalCount,
    seamCount,
    rollsNeeded,
    rollWidthCm: material.rollWidthCm,
    rollLengthM: material.rollLengthM,
    totalRollLinearM,
    usedLinearM,
    leftoverLinearM,
    wallAreaSqM: Number(wallAreaSqM.toFixed(2)),
    totalRollAreaSqM: Number(totalRollAreaSqM.toFixed(2)),
    printedAreaSqM: Number(printedAreaSqM.toFixed(2)),
    rollWastePct,
    cutWastePct,
    efficiencyScore,
    feasibleWithoutSplice: !anySplice,
    notes,
  };
}

export function computePanelPlan(
  wallWidthCm: number,
  wallHeightCm: number,
  splits: ZoneSplits,
  material: MaterialSpec,
  orientationMode: PanelOrientationMode,
  overlapCm = DEFAULT_PANEL_OVERLAP_CM,
  trimBleedCm = 2,
  dividerPositions?: readonly number[]
): PanelPlanSummary {
  overlapCm = material.nonJoin ? 0 : Math.max(0, Math.min(5, overlapCm));
  trimBleedCm = Math.max(0, Math.min(5, trimBleedCm));
  const zones = computeZoneMetrics(wallHeightCm, splits);

  if (orientationMode === 'vertical') {
    return buildSummaryFromBands(
      [
        {
          zoneLabel: 'Full Height Drop',
          orientation: 'vertical',
          xCm: 0,
          yCm: 0,
          widthCm: wallWidthCm,
          heightCm: wallHeightCm,
        },
      ],
      wallWidthCm,
      wallHeightCm,
      material,
      'vertical',
      overlapCm,
      trimBleedCm,
      dividerPositions
    );
  }

  // Mixed mode: evaluate zone-aligned combinations (Top / Middle / Bottom) that combine V & H panels
  const zoneDefs = [
    { label: 'Top Zone', yCm: 0, hCm: zones.topHeight },
    { label: 'Middle Zone', yCm: zones.topHeight, hCm: zones.middleHeight },
    { label: 'Bottom Zone', yCm: zones.topHeight + zones.middleHeight, hCm: zones.bottomHeight },
  ];

  const mixedPatterns: Array<['vertical' | 'horizontal', 'vertical' | 'horizontal', 'vertical' | 'horizontal']> = [
    ['horizontal', 'vertical', 'horizontal'],
    ['horizontal', 'vertical', 'vertical'],
    ['vertical', 'vertical', 'horizontal'],
    ['vertical', 'horizontal', 'vertical'],
    ['horizontal', 'horizontal', 'vertical'],
    ['vertical', 'horizontal', 'horizontal'],
  ];

  let bestPlan: PanelPlanSummary | null = null;

  for (const pattern of mixedPatterns) {
    // Merge adjacent zones sharing the same orientation so no unnecessary extra seam is added
    const mergedBands: BandRect[] = [];
    for (let i = 0; i < 3; i++) {
      const z = zoneDefs[i];
      const ori = pattern[i];
      const prev = mergedBands[mergedBands.length - 1];
      if (prev && prev.orientation === ori) {
        prev.heightCm += z.hCm;
        prev.zoneLabel = `${prev.zoneLabel.replace(' Zone', '')} + ${z.label}`;
      } else {
        mergedBands.push({
          zoneLabel: z.label,
          orientation: ori,
          xCm: 0,
          yCm: z.yCm,
          widthCm: wallWidthCm,
          heightCm: z.hCm,
        });
      }
    }

    const candidate = buildSummaryFromBands(
      mergedBands,
      wallWidthCm,
      wallHeightCm,
      material,
      'mixed',
      overlapCm,
      trimBleedCm
    );

    if (
      !bestPlan ||
      candidate.rollsNeeded < bestPlan.rollsNeeded ||
      (candidate.rollsNeeded === bestPlan.rollsNeeded &&
        candidate.rollWastePct < bestPlan.rollWastePct) ||
      (candidate.rollsNeeded === bestPlan.rollsNeeded &&
        candidate.rollWastePct === bestPlan.rollWastePct &&
        candidate.seamCount < bestPlan.seamCount)
    ) {
      bestPlan = candidate;
    }
  }

  return bestPlan!;
}

export function evaluateAllMaterialPlans(
  wallWidthCm: number,
  wallHeightCm: number,
  splits: ZoneSplits,
  materials: MaterialSpec[],
  overlapCm = DEFAULT_PANEL_OVERLAP_CM,
  trimBleedCm = 2
): PanelPlanSummary[] {
  const modes: PanelOrientationMode[] = ['vertical', 'mixed'];
  const results: PanelPlanSummary[] = [];
  for (const mat of materials) {
    for (const mode of modes) {
      results.push(
        computePanelPlan(wallWidthCm, wallHeightCm, splits, mat, mode, overlapCm, trimBleedCm)
      );
    }
  }
  return results;
}

