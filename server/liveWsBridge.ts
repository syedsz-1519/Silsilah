import {
  Behavior,
  GoogleGenAI,
  InteractionStatus,
  Modality,
  ThinkingLevel,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';
import type { Server } from 'http';
import { WebSocket, WebSocketServer } from 'ws';

type LiveMode = 'chat' | 'translate' | 'transcribe';

interface StartPayload {
  type: 'start';
  mode: LiveMode;
  voiceName?: string;
  targetLanguageCode?: string;
  thinkingLevel?: 'MINIMAL' | 'LOW' | 'MEDIUM' | 'HIGH';
  systemInstruction?: string;
}

const STUDIO_CATALOG_SUMMARY = [
  {
    id: 'gsap-fusion-digital-scholar',
    name: 'The Digital Scholar',
    topic: 'Sincere intention (Niyyah), Ihsaan coding, Quranic verse overlay',
  },
  {
    id: 'gsap-fusion-ayah-algorithm',
    name: 'Ayah & Algorithm',
    topic: 'Ummah mesh topology, Quranic unity, connected distributed systems',
  },
  {
    id: 'gsap-fusion-halal-tech-stack',
    name: 'The Halal Tech Stack',
    topic: 'Isometric Islamic geometry stack, Python AI, React, TypeScript, Ethical Data',
  },
  {
    id: 'gsap-fusion-masjid-future',
    name: 'Masjid of the Future',
    topic: 'PCB architectural blueprint lines, smart sustainable mosque lighting',
  },
  {
    id: 'gsap-fusion-prompt-to-reel',
    name: 'Prompt-to-Reel',
    topic: 'Bicolor kinetic typography uniting Deen & engineering concepts',
  },
];

const searchTemplatesDecl: FunctionDeclaration = {
  name: 'searchStudioTemplates',
  description:
    'Search Silsilah Studio 9:16 templates by topic, mood, or Islamic-Tech concept.',
  behavior: Behavior.NON_BLOCKING,
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description: 'Topic keyword such as Quran AI, Ihsaan, Mosque, Fintech, or Geometry.',
      },
    },
    required: ['query'],
  },
};

const draftHookDecl: FunctionDeclaration = {
  name: 'draftReelHook',
  description:
    'Format a crisp 3-part 9:16 Instagram Reel script hook (Headline, Subtitle, Arabic phrase).',
  behavior: Behavior.NON_BLOCKING,
  parameters: {
    type: Type.OBJECT,
    properties: {
      topic: { type: Type.STRING },
    },
    required: ['topic'],
  },
};

function resolveThinkingLevel(raw?: string): ThinkingLevel | undefined {
  if (raw === 'LOW') return ThinkingLevel.LOW;
  if (raw === 'MEDIUM') return ThinkingLevel.MEDIUM;
  if (raw === 'HIGH') return ThinkingLevel.HIGH;
  if (raw === 'MINIMAL') return ThinkingLevel.MINIMAL;
  return undefined;
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export function attachLiveWsBridge(
  httpServer: Server,
  liveAi: GoogleGenAI | null,
) {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const rawUrl = request.url || '/';
    const pathname = rawUrl.split('?')[0];
    if (pathname !== '/ws/live') {
      // Do NOT destroy sockets for other upgrade paths (e.g. Vite HMR)
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', (clientWs) => {
    let liveSession: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    let isClosing = false;

    const cleanup = () => {
      if (isClosing) return;
      isClosing = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // Ignore close errors
        }
        liveSession = null;
      }
    };

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);

    clientWs.on('message', async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'start') {
        if (!liveAi) {
          sendJson(clientWs, {
            type: 'error',
            error:
              'GEMINI_API_KEY is missing on server. Add it in Settings > Secrets for Live Voice.',
          });
          clientWs.close();
          return;
        }

        const start = msg as unknown as StartPayload;
        const mode: LiveMode =
          start.mode === 'translate'
            ? 'translate'
            : start.mode === 'transcribe'
              ? 'transcribe'
              : 'chat';

        try {
          if (liveSession) {
            liveSession.close();
            liveSession = null;
          }

          if (mode === 'translate') {
            const targetLang =
              typeof start.targetLanguageCode === 'string' &&
              start.targetLanguageCode.trim()
                ? start.targetLanguageCode.trim().slice(0, 12)
                : 'ar';
            const presetVoice =
              typeof start.voiceName === 'string' &&
              start.voiceName.trim() &&
              !start.voiceName.startsWith('voice_')
                ? start.voiceName.trim()
                : undefined;

            liveSession = await liveAi.live.connect({
              model: 'gemini-4-live-translate',
              config: {
                responseModalities: [Modality.AUDIO],
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                translationConfig: {
                  targetLanguageCode: targetLang,
                  echoTargetLanguage: false,
                },
                ...(presetVoice
                  ? {
                      speechConfig: {
                        voiceConfig: {
                          prebuiltVoiceConfig: { voiceName: presetVoice },
                        },
                      },
                    }
                  : {}),
              },
              callbacks: {
                onmessage: (message: LiveServerMessage) => {
                  const content = message.serverContent;
                  if (content?.inputTranscription?.text) {
                    sendJson(clientWs, {
                      type: 'inputTranscript',
                      text: content.inputTranscription.text,
                    });
                  }
                  if (content?.outputTranscription?.text) {
                    sendJson(clientWs, {
                      type: 'outputTranscript',
                      text: content.outputTranscription.text,
                    });
                  }
                  for (const part of content?.modelTurn?.parts ?? []) {
                    if (part.inlineData?.data) {
                      sendJson(clientWs, {
                        type: 'audio',
                        audio: part.inlineData.data,
                      });
                    }
                  }
                  if (content?.interrupted) {
                    sendJson(clientWs, { type: 'interrupted' });
                  }
                },
                onerror: (err) => {
                  sendJson(clientWs, {
                    type: 'error',
                    error:
                      err instanceof Error
                        ? err.message
                        : 'Live translation stream error.',
                  });
                },
              },
            });
          } else if (mode === 'transcribe') {
            liveSession = await liveAi.live.connect({
              model: 'gemini-3.5-transcribe-live',
              config: {
                responseModalities: [Modality.TEXT],
                inputAudioTranscription: {
                  languageCodes: [],
                },
              },
              callbacks: {
                onmessage: (message: LiveServerMessage) => {
                  const content = message.serverContent;
                  if (content?.interimInputTranscription?.text) {
                    sendJson(clientWs, {
                      type: 'interimTranscript',
                      text: content.interimInputTranscription.text,
                    });
                  }
                  if (content?.inputTranscription?.text) {
                    sendJson(clientWs, {
                      type: 'transcript',
                      text: content.inputTranscription.text,
                    });
                  }
                },
                onerror: (err) => {
                  sendJson(clientWs, {
                    type: 'error',
                    error:
                      err instanceof Error
                        ? err.message
                        : 'Live transcription error.',
                  });
                },
              },
            });
          } else {
            // mode === 'chat'
            const voiceName =
              typeof start.voiceName === 'string' && start.voiceName.trim()
                ? start.voiceName.trim()
                : 'Zephyr';
            const thinkingLevel = resolveThinkingLevel(start.thinkingLevel);
            const useTools =
              thinkingLevel === ThinkingLevel.LOW ||
              thinkingLevel === ThinkingLevel.MEDIUM ||
              thinkingLevel === ThinkingLevel.HIGH;

            const systemInstruction =
              typeof start.systemInstruction === 'string' &&
              start.systemInstruction.trim()
                ? start.systemInstruction.trim().slice(0, 1200)
                : `You are Silsilah Studio (@deen.and.tech), an articulate Islamic-Tech Creative Director and engineering mentor. Speak naturally, concisely, and inspiringly about combining faith, Quranic principles, and modern software craft.`;

            liveSession = await liveAi.live.connect({
              model: 'gemini-4-live',
              config: {
                responseModalities: [Modality.AUDIO],
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
                ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
                ...(useTools
                  ? { tools: [{ functionDeclarations: [searchTemplatesDecl, draftHookDecl] }] }
                  : {}),
                systemInstruction,
              },
              callbacks: {
                onmessage: (message: LiveServerMessage) => {
                  const content = message.serverContent;

                  if (content?.inputTranscription?.text) {
                    sendJson(clientWs, {
                      type: 'inputTranscript',
                      text: content.inputTranscription.text,
                    });
                  }
                  if (content?.outputTranscription?.text) {
                    sendJson(clientWs, {
                      type: 'outputTranscript',
                      text: content.outputTranscription.text,
                    });
                  }

                  for (const part of content?.modelTurn?.parts ?? []) {
                    if (part.inlineData?.data) {
                      sendJson(clientWs, {
                        type: 'audio',
                        audio: part.inlineData.data,
                      });
                    }
                  }

                  if (content?.interrupted) {
                    sendJson(clientWs, { type: 'interrupted' });
                  }

                  const status = content?.interactionStatus;
                  if (status === InteractionStatus.IN_PROGRESS) {
                    sendJson(clientWs, {
                      type: 'interactionStatus',
                      status: 'IN_PROGRESS',
                    });
                  } else if (status === InteractionStatus.IDLE) {
                    sendJson(clientWs, {
                      type: 'interactionStatus',
                      status: 'IDLE',
                    });
                  }

                  for (const call of message.toolCall?.functionCalls ?? []) {
                    const q = String(
                      (call.args as Record<string, unknown> | undefined)?.query ??
                        (call.args as Record<string, unknown> | undefined)?.topic ??
                        '',
                    ).toLowerCase();

                    let resultObj: Record<string, unknown> = {};
                    if (call.name === 'searchStudioTemplates') {
                      const matches = STUDIO_CATALOG_SUMMARY.filter(
                        (t) =>
                          t.name.toLowerCase().includes(q) ||
                          t.topic.toLowerCase().includes(q),
                      );
                      resultObj = {
                        matches:
                          matches.length > 0 ? matches : STUDIO_CATALOG_SUMMARY.slice(0, 3),
                      };
                    } else {
                      resultObj = {
                        headline: `Build With Ihsaan: ${q || 'Purpose'}`,
                        subtitle: 'Connecting timeless ethics with modern code craft',
                        arabicText: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
                      };
                    }

                    sendJson(clientWs, {
                      type: 'toolActivity',
                      name: call.name,
                      result: resultObj,
                    });

                    liveSession?.sendToolResponse({
                      functionResponses: [
                        {
                          id: call.id,
                          name: call.name,
                          response: resultObj,
                        },
                      ],
                    });
                  }
                },
                onerror: (err) => {
                  sendJson(clientWs, {
                    type: 'error',
                    error:
                      err instanceof Error ? err.message : 'Live session error.',
                  });
                },
              },
            });
          }

          sendJson(clientWs, { type: 'ready', mode });
        } catch (err) {
          sendJson(clientWs, {
            type: 'error',
            error:
              err instanceof Error
                ? `Failed to start live session: ${err.message}`
                : 'Failed to start live session.',
          });
        }
        return;
      }

      if (!liveSession) return;

      if (msg.type === 'audio' && typeof msg.audio === 'string') {
        liveSession.sendRealtimeInput({
          audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
        });
      } else if (msg.type === 'video' && typeof msg.data === 'string') {
        liveSession.sendRealtimeInput({
          video: { data: msg.data, mimeType: 'image/jpeg' },
        });
      } else if (msg.type === 'text' && typeof msg.text === 'string') {
        liveSession.sendRealtimeInput({
          text: msg.text.slice(0, 1500),
        });
      } else if (
        msg.type === 'context_update' &&
        typeof msg.systemInstruction === 'string'
      ) {
        liveSession.sendContextUpdate({
          systemInstruction: msg.systemInstruction.slice(0, 1200),
        });
      } else if (msg.type === 'stop') {
        cleanup();
      }
    });
  });
}
