import { config as loadEnv } from 'dotenv';
import compression from 'compression';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

loadEnv({ path: [path.join(__dirname, '.env.local'), path.join(__dirname, '.env')], quiet: true });

const PORT = Number(process.env.PORT) || 3000;

interface CandidateSummaryInput {
  materialId: string;
  materialName: string;
  rollWidthCm: number;
  printWidthCm?: number;
  overlapCm?: number;
  rollLengthEstimated?: boolean;
  rollLengthM: number;
  orientationMode: 'horizontal' | 'mixed';
  panelCount: number;
  verticalCount: number;
  horizontalCount: number;
  seamCount: number;
  rollsNeeded: number;
  usedLinearM: number;
  totalRollLinearM: number;
  leftoverLinearM: number;
  rollWastePct: number;
  cutWastePct: number;
  efficiencyScore: number;
  feasibleWithoutSplice: boolean;
}

interface SuggestPanelsRequest {
  wallWidthCm: number;
  wallHeightCm: number;
  wallAreaSqM: number;
  zones: {
    topPct: number;
    middlePct: number;
    bottomPct: number;
  };
  overlapCm: number;
  trimBleedCm: number;
  candidates: CandidateSummaryInput[];
}

function isValidRequestBody(body: unknown): body is SuggestPanelsRequest {
  if (!body || typeof body !== 'object') return false;
  const b = body as Record<string, unknown>;
  if (
    typeof b.wallWidthCm !== 'number' ||
    typeof b.wallHeightCm !== 'number' ||
    typeof b.wallAreaSqM !== 'number' ||
    !Number.isFinite(b.wallWidthCm) ||
    !Number.isFinite(b.wallHeightCm) ||
    b.wallWidthCm <= 0 ||
    b.wallHeightCm <= 0
  ) {
    return false;
  }
  if (!Array.isArray(b.candidates) || b.candidates.length === 0 || b.candidates.length > 48) {
    return false;
  }
  for (const c of b.candidates) {
    if (!c || typeof c !== 'object') return false;
    const cand = c as Record<string, unknown>;
    if (
      typeof cand.materialId !== 'string' ||
      typeof cand.materialName !== 'string' ||
      typeof cand.orientationMode !== 'string' ||
      !['horizontal', 'mixed'].includes(cand.orientationMode) ||
      typeof cand.rollsNeeded !== 'number' ||
      typeof cand.rollWastePct !== 'number'
    ) {
      return false;
    }
  }
  return true;
}

async function createApp() {
  const app = express();
  app.use(compression());
  app.use(express.json({ limit: '512kb' }));

  app.post('/api/suggest-panels', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!isValidRequestBody(req.body)) {
      res.status(400).json({ error: 'Invalid mural or material calculation payload.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'Gemini API key is not configured yet. Set GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { wallWidthCm, wallHeightCm, wallAreaSqM, zones, overlapCm, trimBleedCm, candidates } =
      req.body;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const compactCandidates = candidates.map((c) => ({
      materialId: c.materialId,
      materialName: c.materialName,
      rollSize: `${c.rollWidthCm}cm x ${c.rollLengthM}m${c.rollLengthEstimated ? ' (estimated length)' : ''}`,
      printWidthCm: c.printWidthCm ?? c.rollWidthCm,
      overlapPerEdgeCm: c.overlapCm ?? overlapCm,
      orientationMode: c.orientationMode,
      panelCount: c.panelCount,
      split: `${c.verticalCount}V / ${c.horizontalCount}H`,
      seamCount: c.seamCount,
      rollsNeeded: c.rollsNeeded,
      usedLinearM: c.usedLinearM,
      leftoverLinearM: c.leftoverLinearM,
      rollWastePct: c.rollWastePct,
      cutWastePct: c.cutWastePct,
      efficiencyScore: c.efficiencyScore,
      feasibleWithoutSplice: c.feasibleWithoutSplice,
    }));

    const prompt = [
      `Customer wall dimensions: ${wallWidthCm.toFixed(1)} cm wide x ${wallHeightCm.toFixed(1)} cm tall (${wallAreaSqM.toFixed(2)} m²).`,
      `Composition zones: Top ${zones?.topPct ?? 30}%, Middle ${zones?.middlePct ?? 42}%, Bottom ${zones?.bottomPct ?? 28}%.`,
      `Requested overlap per panel edge: ${overlapCm} cm, Trim bleed per edge: ${trimBleedCm} cm.`,
      `Evaluated material & panel orientation candidates:`,
      JSON.stringify(compactCandidates, null, 2),
      `Select the single most effective (materialId, orientationMode) combination for material efficiency, minimal roll waste, fewer awkward splices/seams, and clean installation.`,
    ].join('\n\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a large-format mural & wallpaper production specialist. Analyze exact roll math, material lengths, customer area, waste percentages, and panel orientation (horizontal landscape panels or zone-based mixed panels). Always choose an exact materialId and orientationMode present in the provided candidates list. Keep headline concise (under 14 words), reasoning 2-3 practical sentences citing real numbers from the candidates, and installationTip 1 actionable sentence.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendedMaterialId: {
                type: Type.STRING,
                description: 'Exact materialId from the candidates list.',
              },
              recommendedOrientation: {
                type: Type.STRING,
                description: 'One of: horizontal or mixed.',
              },
              headline: {
                type: Type.STRING,
                description: 'Short recommendation headline.',
              },
              reasoning: {
                type: Type.STRING,
                description: '2-3 sentence explanation citing roll count, waste %, and seam count.',
              },
              installationTip: {
                type: Type.STRING,
                description: '1 practical tip for hanging the selected panel layout.',
              },
            },
            required: [
              'recommendedMaterialId',
              'recommendedOrientation',
              'headline',
              'reasoning',
              'installationTip',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as {
        recommendedMaterialId: string;
        recommendedOrientation: string;
        headline: string;
        reasoning: string;
        installationTip: string;
      };

      const validOrientation = ['horizontal', 'mixed'].includes(
        parsed.recommendedOrientation
      )
        ? (parsed.recommendedOrientation as 'horizontal' | 'mixed')
        : candidates[0].orientationMode;

      const matchedCandidate =
        candidates.find(
          (c) =>
            c.materialId === parsed.recommendedMaterialId &&
            c.orientationMode === validOrientation
        ) ??
        candidates.find((c) => c.materialId === parsed.recommendedMaterialId) ??
        candidates[0];

      res.json({
        recommendedMaterialId: matchedCandidate.materialId,
        recommendedOrientation: matchedCandidate.orientationMode,
        headline: parsed.headline,
        reasoning: parsed.reasoning,
        installationTip: parsed.installationTip,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to reach Gemini API.';
      console.error('Gemini /api/suggest-panels error:', message);
      res.status(502).json({
        error: `AI recommendation failed: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production' && !process.argv.includes('--production')) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use('/assets', express.static(path.join(distDir, 'assets'), {
      immutable: true,
      maxAge: '1y',
    }));
    app.use('/assets', (_req, res) => res.sendStatus(404));
    app.use(express.static(distDir, {
      setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache'),
    }));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.set('Cache-Control', 'no-cache').sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MuralGrid server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp();
