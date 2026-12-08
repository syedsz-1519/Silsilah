import { GoogleGenAI } from '@google/genai';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';

export interface GeminiClients {
  ai: GoogleGenAI | null;
  liveAi: GoogleGenAI | null;
}

export function createGeminiClients(): GeminiClients {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { ai: null, liveAi: null };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const liveAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  return { ai, liveAi };
}

function extractApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      message: `API quota/billing limit reached for this model. Verify your billing-enabled GEMINI_API_KEY in Settings > Secrets. (${raw})`,
    };
  }
  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api key')) {
    return {
      status: 403,
      message: `Model access denied for current API key. A paid GEMINI_API_KEY may be required for this model. (${raw})`,
    };
  }
  return { status: 500, message: raw };
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

const embeddingCache = new Map<string, number[]>();
let voicesCache: {
  fetchedAt: number;
  voices: {
    id: string;
    displayName: string;
    gender: string;
    languageCode: string;
    accent: string;
    description: string;
  }[];
} | null = null;

export function createGeminiHubRouter(clients: GeminiClients) {
  const router = express.Router();

  const requireAi = (res: Response): GoogleGenAI | null => {
    if (!clients.ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      });
      return null;
    }
    return clients.ai;
  };

  const requireLiveAi = (res: Response): GoogleGenAI | null => {
    if (!clients.liveAi) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      });
      return null;
    }
    return clients.liveAi;
  };

  // 1. Preset Voice Discovery (v1beta)
  router.get('/voices', async (_req: Request, res: Response) => {
    const liveAi = requireLiveAi(res);
    if (!liveAi) return;

    if (voicesCache && Date.now() - voicesCache.fetchedAt < 10 * 60 * 1000) {
      res.json({ ok: true, voices: voicesCache.voices });
      return;
    }

    try {
      const resp = await liveAi.voices.list({
        type: ['prebuilt'],
        page_size: 100,
      });
      const voices = (resp.voices ?? []).map((v) => ({
        id: String(v.id ?? ''),
        displayName: String(v.display_name ?? v.id ?? ''),
        gender: String(v.gender ?? ''),
        languageCode: String(v.language_code ?? ''),
        accent: String(v.accent ?? ''),
        description: String(v.description ?? ''),
      }));
      voicesCache = { fetchedAt: Date.now(), voices };
      res.json({ ok: true, voices });
    } catch (err) {
      const parsed = extractApiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // 2. Grounded Multi-turn Gemini Chat
  router.post('/chat', async (req: Request, res: Response) => {
    const ai = requireAi(res);
    if (!ai) return;

    const body = req.body ?? {};
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const allowedModels = new Set([
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
      'gemini-4-neon',
      'gemini-4-carbon',
    ]);
    const modelId = allowedModels.has(String(body.modelId))
      ? String(body.modelId)
      : 'gemini-4-hydrogen';
    const useSearch = body.useSearch !== false;
    const systemInstruction =
      typeof body.systemInstruction === 'string' && body.systemInstruction.trim()
        ? body.systemInstruction.trim().slice(0, 1500)
        : `You are the Silsilah Studio (@deen.and.tech) Creative & Technical Assistant.
Help creators craft authentic, high-retention Islamic-Tech Instagram Reels, TypeScript/GSAP motion patterns, Quranic/Hadith-informed educational scripts, and clean AI architectures.
Be concise, factual, structured with crisp Markdown, and never invent citations.`;

    const contents = messages
      .filter(
        (m: unknown): m is { role: string; text: string } =>
          Boolean(m) &&
          typeof m === 'object' &&
          typeof (m as { text?: unknown }).text === 'string' &&
          (m as { text: string }).text.trim().length > 0,
      )
      .slice(-20)
      .map((m: { role: string; text: string }) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text.slice(0, 12000) }],
      }));

    if (contents.length === 0) {
      res.status(400).json({ error: 'Provide at least one chat message.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents,
        config: {
          systemInstruction,
          ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
        },
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = chunks
        .map((c) => {
          if (c.web?.uri) {
            return { title: c.web.title || c.web.uri, uri: c.web.uri };
          }
          return null;
        })
        .filter((x): x is { title: string; uri: string } => Boolean(x));

      res.json({
        ok: true,
        modelId,
        text: response.text ?? '',
        sources,
      });
    } catch (err) {
      const parsed = extractApiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // 3. Multimodal Semantic Search with gemini-embedding-2
  router.post('/embeddings/search', async (req: Request, res: Response) => {
    const ai = requireAi(res);
    if (!ai) return;

    const body = req.body ?? {};
    const queryText = typeof body.queryText === 'string' ? body.queryText.trim() : '';
    const mediaBase64 = typeof body.mediaBase64 === 'string' ? body.mediaBase64.trim() : '';
    const mediaMimeType =
      typeof body.mediaMimeType === 'string' ? body.mediaMimeType.trim() : '';
    const items = Array.isArray(body.items) ? body.items.slice(0, 240) : [];

    if (!queryText && !mediaBase64) {
      res.status(400).json({ error: 'Provide queryText or mediaBase64 to search.' });
      return;
    }
    if (items.length === 0) {
      res.json({ ok: true, results: [] });
      return;
    }

    try {
      const queryParts: Array<
        string | { inlineData: { data: string; mimeType: string } }
      > = [];
      if (queryText) queryParts.push(queryText.slice(0, 1000));
      if (mediaBase64 && mediaMimeType) {
        const cleanData = mediaBase64.includes(',')
          ? mediaBase64.split(',')[1]
          : mediaBase64;
        queryParts.push({
          inlineData: { data: cleanData, mimeType: mediaMimeType },
        });
      }

      const queryEmbResp = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: queryParts,
      });
      const queryVector = queryEmbResp.embeddings?.[0]?.values ?? [];
      if (queryVector.length === 0) {
        res.status(500).json({ error: 'Failed to generate query embedding vector.' });
        return;
      }

      const validItems = items.filter(
        (it: unknown): it is { id: string; text: string } =>
          Boolean(it) &&
          typeof it === 'object' &&
          typeof (it as { id?: unknown }).id === 'string' &&
          typeof (it as { text?: unknown }).text === 'string',
      );

      // Compute embeddings only for items not cached yet
      const uncached = validItems.filter(
        (it: { id: string; text: string }) => !embeddingCache.has(`${it.id}:${it.text}`),
      );
      if (uncached.length > 0) {
        // Process in batches of 32
        for (let i = 0; i < uncached.length; i += 32) {
          const slice = uncached.slice(i, i + 32);
          const batchResp = await ai.models.embedContent({
            model: 'gemini-embedding-2',
            contents: slice.map((s: { id: string; text: string }) => s.text.slice(0, 500)),
          });
          const vectors = batchResp.embeddings ?? [];
          slice.forEach((s: { id: string; text: string }, idx: number) => {
            const vals = vectors[idx]?.values;
            if (vals && vals.length > 0) {
              if (embeddingCache.size > 600) {
                const firstKey = embeddingCache.keys().next().value;
                if (firstKey) embeddingCache.delete(firstKey);
              }
              embeddingCache.set(`${s.id}:${s.text}`, vals);
            }
          });
        }
      }

      const scored = validItems
        .map((it: { id: string; text: string }) => {
          const vec = embeddingCache.get(`${it.id}:${it.text}`) ?? [];
          return {
            id: it.id,
            score: cosineSimilarity(queryVector, vec),
          };
        })
        .sort((a: { score: number }, b: { score: number }) => b.score - a.score);

      res.json({ ok: true, results: scored });
    } catch (err) {
      const parsed = extractApiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // 4. Image Studio (Generate & Edit)
  router.post('/image', async (req: Request, res: Response) => {
    const ai = requireAi(res);
    if (!ai) return;

    const body = req.body ?? {};
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > 1500) {
      res.status(400).json({ error: 'Prompt must be 1 to 1500 characters.' });
      return;
    }

    const modelId =
      body.modelId === 'gemini-nano-banana-2.1'
        ? 'gemini-nano-banana-2.1'
        : 'gemini-3.1-flash-lite-image';
    const allowedRatios = new Set(['1:1', '3:4', '4:3', '9:16', '16:9']);
    const aspectRatio = allowedRatios.has(String(body.aspectRatio))
      ? String(body.aspectRatio)
      : '9:16';
    const allowedSizes = new Set(['1K', '2K', '4K']);
    const imageSize = allowedSizes.has(String(body.imageSize))
      ? String(body.imageSize)
      : '1K';
    const useGoogleSearch = Boolean(body.useGoogleSearch) && modelId === 'gemini-nano-banana-2.1';

    const parts: Array<
      { text: string } | { inlineData: { data: string; mimeType: string } }
    > = [];
    if (typeof body.inputImageBase64 === 'string' && body.inputImageBase64.trim()) {
      const clean = body.inputImageBase64.includes(',')
        ? body.inputImageBase64.split(',')[1]
        : body.inputImageBase64;
      const mimeType =
        typeof body.inputImageMimeType === 'string' && body.inputImageMimeType
          ? body.inputImageMimeType
          : 'image/png';
      parts.push({ inlineData: { data: clean, mimeType } });
    }
    parts.push({ text: prompt });

    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio,
            ...(modelId === 'gemini-nano-banana-2.1' ? { imageSize } : {}),
          },
          ...(useGoogleSearch
            ? {
                tools: [
                  {
                    googleSearch: {
                      searchTypes: {
                        webSearch: {},
                        imageSearch: {},
                      },
                    },
                  },
                ],
              }
            : {}),
        },
      });

      let imageDataUrl = '';
      let textOutput = '';
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          textOutput += part.text;
        }
      }

      if (!imageDataUrl) {
        res.status(502).json({
          error: textOutput || 'Model returned no image output.',
        });
        return;
      }

      res.json({
        ok: true,
        modelId,
        aspectRatio,
        imageDataUrl,
        text: textOutput,
      });
    } catch (err) {
      const parsed = extractApiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // 5. Video Lab via Interactions API (gemini-omni-1.2-flash)
  router.post('/video', async (req: Request, res: Response) => {
    const ai = requireAi(res);
    if (!ai) return;

    const body = req.body ?? {};
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const previousInteractionId =
      typeof body.previousInteractionId === 'string' && body.previousInteractionId.trim()
        ? body.previousInteractionId.trim()
        : undefined;

    if (!prompt || prompt.length > 1500) {
      res.status(400).json({ error: 'Video prompt must be 1 to 1500 characters.' });
      return;
    }

    const aspectRatio = body.aspectRatio === '16:9' ? '16:9' : '9:16';
    const rawDuration = Number(body.durationSec) || 8;
    const duration = `${Math.max(3, Math.min(15, Math.round(rawDuration)))}s` as
      | '3s'
      | '4s'
      | '5s'
      | '6s'
      | '7s'
      | '8s'
      | '9s'
      | '10s'
      | '11s'
      | '12s'
      | '13s'
      | '14s'
      | '15s';
    const resolution =
      body.resolution === '360p' || body.resolution === '1080p'
        ? body.resolution
        : '720p';

    const refImages = Array.isArray(body.referenceImages)
      ? body.referenceImages.slice(0, 6)
      : [];
    const uploadedVideoBase64 =
      typeof body.videoBase64 === 'string' ? body.videoBase64.trim() : '';

    let tmpVideoPath: string | null = null;
    try {
      let inputPayload:
        | string
        | Array<
            | { type: 'text'; text: string }
            | { type: 'image'; mime_type: string; data: string }
            | { type: 'video'; uri: string }
          > = prompt;

      const contentItems: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'video'; uri: string }
      > = [];

      if (uploadedVideoBase64) {
        const cleanVid = uploadedVideoBase64.includes(',')
          ? uploadedVideoBase64.split(',')[1]
          : uploadedVideoBase64;
        tmpVideoPath = path.join(os.tmpdir(), `silsilah-omni-${Date.now()}.mp4`);
        fs.writeFileSync(tmpVideoPath, Buffer.from(cleanVid, 'base64'));
        let videoFile = await ai.files.upload({
          file: tmpVideoPath,
          config: { mimeType: 'video/mp4' },
        });
        while (videoFile.state === 'PROCESSING') {
          await new Promise((r) => setTimeout(r, 8000));
          videoFile = await ai.files.get({ name: videoFile.name || '' });
        }
        if (videoFile.state === 'FAILED' || !videoFile.uri) {
          throw new Error('Uploaded video processing failed.');
        }
        contentItems.push({ type: 'video', uri: videoFile.uri });
      }

      for (const img of refImages) {
        if (img && typeof img.data === 'string' && img.data.trim()) {
          const cleanImg = img.data.includes(',') ? img.data.split(',')[1] : img.data;
          contentItems.push({
            type: 'image',
            mime_type: typeof img.mimeType === 'string' ? img.mimeType : 'image/png',
            data: cleanImg,
          });
        }
      }

      if (contentItems.length > 0) {
        contentItems.push({ type: 'text', text: prompt });
        inputPayload = contentItems;
      }

      const interaction = await ai.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input: inputPayload,
          ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {}),
          background: false,
          store: true,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: aspectRatio,
            duration,
            resolution,
          },
        },
        { timeout: 300_000 },
      );

      const videoPart = (
        interaction as {
          output_video?: { data?: string; mime_type?: string };
        }
      ).output_video;

      if (!videoPart?.data) {
        res.status(502).json({
          error: 'Omni Flash returned no video output.',
        });
        return;
      }

      const mimeType = videoPart.mime_type || 'video/mp4';
      res.json({
        ok: true,
        interactionId: interaction.id,
        aspectRatio,
        duration,
        mimeType,
        videoDataUrl: `data:${mimeType};base64,${videoPart.data}`,
      });
    } catch (err) {
      const parsed = extractApiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    } finally {
      if (tmpVideoPath && fs.existsSync(tmpVideoPath)) {
        fs.unlink(tmpVideoPath, () => {});
      }
    }
  });

  // 6. Autonomous Deep Research Agent
  router.post('/research/start', async (req: Request, res: Response) => {
    const ai = requireAi(res);
    if (!ai) return;

    const body = req.body ?? {};
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    if (!topic || topic.length > 2000) {
      res.status(400).json({ error: 'Research topic must be 1 to 2000 characters.' });
      return;
    }

    const collaborativePlanning = Boolean(body.collaborativePlanning);
    const toolFilter =
      body.toolFilter === 'google_search' ||
      body.toolFilter === 'url_context' ||
      body.toolFilter === 'code_execution'
        ? body.toolFilter
        : 'all';

    try {
      const interaction = await ai.interactions.create({
        agent: 'deep-research-preview-04-2026',
        input: topic,
        background: true,
        agent_config: {
          type: 'deep-research',
          thinking_summaries: 'auto',
          ...(collaborativePlanning ? { collaborative_planning: true } : {}),
        },
        ...(toolFilter !== 'all' ? { tools: [{ type: toolFilter }] } : {}),
      });

      res.json({
        ok: true,
        interactionId: interaction.id,
        status: interaction.status ?? 'in_progress',
      });
    } catch (err) {
      const parsed = extractApiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  router.post('/research/continue', async (req: Request, res: Response) => {
    const ai = requireAi(res);
    if (!ai) return;

    const body = req.body ?? {};
    const previousInteractionId =
      typeof body.previousInteractionId === 'string'
        ? body.previousInteractionId.trim()
        : '';
    const input = typeof body.input === 'string' ? body.input.trim() : '';
    const mode =
      body.mode === 'refine_plan'
        ? 'refine_plan'
        : body.mode === 'approve_plan'
          ? 'approve_plan'
          : 'follow_up';

    if (!previousInteractionId || !input) {
      res.status(400).json({ error: 'previousInteractionId and input are required.' });
      return;
    }

    try {
      const interaction =
        mode === 'follow_up'
          ? await ai.interactions.create({
              model: 'gemini-4-neon',
              input,
              previous_interaction_id: previousInteractionId,
            })
          : await ai.interactions.create({
              agent: 'deep-research-preview-04-2026',
              input,
              previous_interaction_id: previousInteractionId,
              background: true,
              agent_config: {
                type: 'deep-research',
                thinking_summaries: 'auto',
                collaborative_planning: mode === 'refine_plan',
              },
            });

      res.json({
        ok: true,
        interactionId: interaction.id,
        status: interaction.status ?? 'completed',
      });
    } catch (err) {
      const parsed = extractApiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  router.get('/research/:interactionId', async (req: Request, res: Response) => {
    const ai = requireAi(res);
    if (!ai) return;

    const interactionId = String(req.params.interactionId ?? '').trim();
    if (!interactionId) {
      res.status(400).json({ error: 'Invalid interactionId.' });
      return;
    }

    try {
      const result = await ai.interactions.get(interactionId);
      const steps = Array.isArray(result.steps) ? result.steps : [];

      let reportMarkdown = '';
      const stepLogs: { type: string; text: string }[] = [];

      for (const step of steps) {
        const sType = String((step as { type?: unknown }).type ?? '');
        const contentList = Array.isArray((step as { content?: unknown }).content)
          ? ((step as { content: unknown[] }).content as Array<{
              type?: string;
              text?: string;
            }>)
          : [];

        if (sType === 'model_output') {
          for (const item of contentList) {
            if (item.type === 'text' && item.text) {
              reportMarkdown += item.text;
            }
          }
        } else if (sType === 'thought') {
          const tText = contentList
            .map((c) => c.text ?? '')
            .filter(Boolean)
            .join(' ')
            .slice(0, 300);
          if (tText) stepLogs.push({ type: 'thought', text: tText });
        } else if (sType) {
          stepLogs.push({ type: sType, text: `Step: ${sType}` });
        }
      }

      res.json({
        ok: true,
        interactionId: result.id ?? interactionId,
        status: result.status ?? 'in_progress',
        error: (result as { error?: { message?: string } }).error?.message,
        reportMarkdown,
        stepLogs: stepLogs.slice(-12),
      });
    } catch (err) {
      const parsed = extractApiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // 7. Audio File Transcription (gemini-3.5-transcribe)
  router.post('/transcribe', async (req: Request, res: Response) => {
    const ai = requireAi(res);
    if (!ai) return;

    const body = req.body ?? {};
    const base64Audio = typeof body.base64Audio === 'string' ? body.base64Audio.trim() : '';
    const mimeType =
      typeof body.mimeType === 'string' && body.mimeType.trim()
        ? body.mimeType.trim()
        : 'audio/mp3';
    const promptHint =
      typeof body.prompt === 'string' && body.prompt.trim()
        ? body.prompt.trim().slice(0, 400)
        : 'Transcribe this audio accurately. Preserve Arabic terms, technical names, and natural punctuation.';

    if (!base64Audio) {
      res.status(400).json({ error: 'base64Audio is required.' });
      return;
    }

    const cleanData = base64Audio.includes(',')
      ? base64Audio.split(',')[1]
      : base64Audio;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            { inlineData: { mimeType, data: cleanData } },
            { text: promptHint },
          ],
        },
      });
      res.json({
        ok: true,
        transcript: response.text ?? '',
      });
    } catch (err) {
      const parsed = extractApiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // 8. Genie 4 Ephemeral Auth Token + Interaction Minting (v1beta)
  router.post('/genie/session', async (_req: Request, res: Response) => {
    const liveAi = requireLiveAi(res);
    if (!liveAi) return;

    try {
      const interaction = await liveAi.interactions.create({
        model: 'models/genie-4',
        api_version: 'v1beta',
      });
      const tokenResp = await liveAi.interactions.authTokens.create(
        interaction.id,
        { api_version: 'v1beta' },
      );
      res.json({
        ok: true,
        interactionId: interaction.id,
        authToken: tokenResp.auth_token,
      });
    } catch (err) {
      const parsed = extractApiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  return router;
}
