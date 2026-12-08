Silsilah Studio — All-in-One Islamic-Tech AI & 3D Creation Hub
Silsilah Studio unifies the existing 9:16 Islamic-Tech Reel production engine with a full suite of real-time voice, translation, transcription, multimodal image/video generation, autonomous deep research, semantic search, and interactive 3D worlds under the Silsilah Studio (@deen.and.tech) brand. All creator workspaces, generated outputs, and templates stay synchronized with Firebase Authentication and Cloud Firestore while keeping the distraction-free SaaS studio aesthetic intact.
User Review & Critical Decisions
Confirmed Decisions & Paid Model Activation Gate
All-in-One Silsilah AI Studio Hub (Confirmed): Combines Live Voice & Translation, Audio Transcription, Image/Video Lab, Deep Research, Grounded Gemini Chat, Smart Semantic Search, Three.js 3D Stages, and Genie 4 Playable Worlds alongside the existing Reel Studio and 3-layer -14 LUFS FFmpeg pipeline.
Persistence Backend (Confirmed): Retains Firebase Auth (Google Sign-In) & Cloud Firestore exclusively; Cloud SQL will not be provisioned.
Branding (Confirmed): Rebrands the entire platform, metadata, header lockup, and media export filenames to Silsilah Studio (@deen.and.tech).
Paid Model API Key Gate (Action Required During Execution): Capabilities powered by gemini-nano-banana-2.1, gemini-omni-1.2-flash, models/genie-4, deep-research-preview-04-2026, gemini-4-neon, and gemini-4-carbon require a paid Gemini API key. When execution begins, you will be prompted once via the native paid-model setup dialog before those capabilities are wired and verified.
1. Overview & Core Concept
What It Does: Silsilah Studio ("chain of transmission") transforms an Islamic-tech reel generator into an end-to-end multimodal creative studio. Creators can research authentic topics with citations, converse or translate live between Arabic and English, generate bespoke 9:16 or 16:9 visuals and video clips, explore interactive Three.js sacred-geometry/engineering stages or playable Genie 4 3D worlds, search 1,080+ templates semantically, and assemble broadcast-ready 60fps MP4 reels with synchronized 3-layer -14 LUFS audio.
Target Audience / Persona: Muslim creators, Islamic-tech educators, developers, and motion designers producing high-craft educational reels, explainers, and interactive visual stories for social platforms (@deen.and.tech).
Key Value: Eliminates context switching across separate AI tools—research, bilingual scripting, voice/translation, asset synthesis, 3D staging, and broadcast MP4 rendering live in one unified workspace where outputs flow directly into the Reel timeline with one click.
2. User Experience & Visual Design
Key User Flows
Top-Level Navigation & Studio Entry:
The persistent single-row top navigation bar presents the Silsilah Studio wordmark on the left, clean workspace links in the center (Home, Templates, Reel Studio, AI Media Lab, 3D Worlds, Live & Chat, Advanced IDE), and Cloud Reels, QA, Theme Toggle, and Open Studio actions on the right.
All existing Reel Studio workflows (Home prompt composer, 1,080+ template gallery, 30/70 split-screen editor, 60fps GSAP/Canvas stage with frame scrubber, and the 3-layer FFmpeg audio pipeline) remain immediately accessible without regression.
Home & Smart Semantic Search:
Creators enter a natural-language concept (e.g., "How Al-Khwarizmi's algebra connects to modern transformers") or upload a reference image/audio clip to run semantic matching (gemini-embedding-2) across the 1,080+ template library and saved cloud projects, surfacing ranked matches with similarity context and instant "Load into Reel Studio" actions.
AI Media Lab (Image, Video & Deep Research):
Image Studio (gemini-nano-banana-2.1): Text-to-image and image-to-image editing with aspect ratio controls (9:16, 16:9, 1:1, 3:4), resolution tiers (1K, 2K, 4K), optional Search/Image grounding, and one-click buttons to inject generated art into Reel backgrounds or Genie 4 world seeds.
Video Lab (gemini-omni-1.2-flash): Text-to-video, image-to-video animation, storyboard multi-image composition, and multi-turn video editing/extension (9:16 or 16:9, 3s–15s), with live progress tracking and direct preview/download.
Deep Research (deep-research-preview-04-2026): Multi-step autonomous web research displaying live reasoning thoughts and search steps, optional collaborative plan refinement before execution, and citation-rich Markdown reports with a "Convert Report to Reel Script" bridge.
3D Worlds & Interactive Stages:
Three.js 3D Stages: Full-bleed WebGL viewport showcasing three intricate composite procedural models (Brass Celestial Astrolabe, Sacred Geometry Observatory, and Masjid Circuit Core), complete with damped 360° orbit inspection, clickable raycasted geometry hotspots revealing historical/technical insights, material & lighting presets, and a collapsible bottom control dock (<= 15% viewport height).
Playable Genie 4 Worlds (models/genie-4): Real-time 720p @ 24fps interactive WebRTC video + 48kHz stereo audio simulation. Users launch from curated Islamic-Tech world presets or custom prompts (plus optional compressed 16:9 reference images), navigate via WASD/Arrow keys, steer scenes mid-flight with text impulses, monitor the 120s session timer, and terminate cleanly (session.complete()).
Live Voice, Translation, Transcription & Grounded Chat:
Live Voice & Translator: Real-time mic streaming with live waveform/transcript feed—switch seamlessly between conversational brainstorming (gemini-4-live with selectable preset voices and optional reasoning depth) and bilingual Arabic/English speech-to-speech interpretation (gemini-4-live-translate).
Audio Transcription: Toggle between live microphone streaming (gemini-3.5-transcribe-live with interim & final text) and uploaded audio file transcription (gemini-3.5-transcribe), with a one-click "Send to Reel Voiceover / Subtitles" action.
Grounded Gemini Chat: Scrollable multi-turn assistant with persona instructions, a model tier selector (Hydrogen Fast + Google Search Grounding, Neon Technical Coding, Carbon Deep Reasoning, Flash Lite Instant), clickable web citation links, and Firestore-synced conversation history.
Visual Identity & Theme
Aesthetic Direction: Distraction-free, editorial SaaS workspace inspired by precision creative instruments—crisp surface layering, hairline borders, zero pill clutter on metadata, and restrained motion.
Color Palette & Dual Theme: Preserves the studio's calibrated Light (#FBF8FF / #EEEDF6 surfaces, #3953BD indigo primary, #006D37 emerald secondary, #735C00 warm gold) and Dark (#121319 / #1E1F26 obsidian surfaces, #B9C3FF soft indigo, #61DE8A emerald, #E5C457 brass gold) theme tokens with full Tailwind @custom-variant dark pairing so neither light nor dark mode suffers contrast loss.
Typography & Hierarchy: Preserves Sora for display headlines, Plus Jakarta Sans for dense studio controls and prose, Amiri for RTL Arabic calligraphy, and JetBrains Mono (tabular-nums) for timecodes, LUFS metrics, coordinates, and code snippets.
3D Viewport Craft: The Three.js viewport avoids backdrop-filter glassmorphism over WebGL to preserve 60fps compositing, uses a quiet rgba(18, 19, 25, 0.82) floating dock, includes a WebGL context-loss & software-renderer recovery state, and omits decorative pulsing status dots.
Interactive Feedback & Motion
Sub-200ms hover and tab transitions (cubic-bezier(0.16, 1, 0.3, 1)), clear empty/loading/error states for every AI route, real-time step-by-step progress cards for Deep Research and FFmpeg encoding, and non-blocking toast notifications when assets are saved or transferred between workspaces.
3. Key Product Decisions & Trade-Offs
Decision 1 — Preserve Existing Reel Studio & FFmpeg Pipeline Intact:
Chosen Approach: Keep the existing 9:16 Reel composer, 1,080+ templates, 30/70 editor, and 3-layer -14 LUFS FFmpeg pipeline untouched while layering new AI & 3D workspaces alongside them via unified navigation and store bridges.
Why: Protects already-verified broadcast video rendering and lets users pipe newly generated AI images, research scripts, and transcripts straight into Reel export.
Alternatives Considered: Rebuilding the editor into a multi-track NLE from scratch (unnecessary risk to working frame-capture and FFmpeg filtergraphs).
Decision 2 — Server-Side AI Proxy + Ephemeral WebRTC Token for Genie 4:
Chosen Approach: Route all Gemini text, chat, embeddings, image, video, Deep Research, transcription, and Live API WebSocket sessions through Express on the server (GEMINI_API_KEY stays server-only). For Genie 4's browser WebRTC media stream, mint a short-lived ephemeral auth token server-side and connect from the browser via WebRTC with explicit session.complete() teardown.
Why: Ensures credentials remain private while supporting sub-second WebRTC 720p video streaming for Genie 4 and dual-channel PCM WebSocket bridging for Live Voice/Translation.
Alternatives Considered: Polling HTTP endpoints for Live audio (too high latency for natural conversation or speech translation).
Decision 3 — Procedural Composite Three.js Geometry Instead of External Assets:
Chosen Approach: Build 3–12 part hierarchical THREE.Group models (Astrolabe, Sacred Observatory, Masjid Circuit Core) procedurally with PMREMGenerator (RoomEnvironment), ACESFilmicToneMapping, calibrated 3-point lighting, and procedural CanvasTexture engravings.
Why: Eliminates external .glb/HDR network failures in sandboxed environments, loads instantaneously, and enables interactive part-level animation and raycasted inspection.
Alternatives Considered: Fetching remote GLTF/HDR files (fragile external dependencies and slow cold starts).
Decision 4 — Hybrid Semantic Search + Instant Client Indexing:
Chosen Approach: Compute multimodal query embeddings on the server via gemini-embedding-2 and score cosine similarity against pre-indexed template descriptors and user-created cloud assets (with cached vectors so searches stay fast and quota-friendly).
Why: Delivers genuine conceptual and multimodal matching (text, image, or audio query → matching template/project) without requiring an external vector database or Cloud SQL.
4. Technical Architecture & Data Strategy (Technical Reference)
Architecture & Component Diagram
Text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                       SILSILAH STUDIO CLIENT (React + Tailwind)                        │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐  │
│  │ Home & Smart │ │ Reel Studio  │ │ AI Media Lab │ │  3D Worlds   │ │ Live Voice,  │  │
│  │ Search       │ │ & 1k+ Library│ │ Image/Video/ │ │ Three.js +   │ │ Translate &  │  │
│  │ (Embeddings) │ │ (GSAP/Canvas)│ │ DeepResearch │ │ Genie 4 Cam  │ │ GroundedChat │  │
│  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └──────┬───────┘  │
│         └────────────────┴────────────────┼────────────────┴────────────────┘          │
│                                           ▼                                            │
│           Unified Studio Store + Firebase Auth/Firestore + WebRTC / WebSocket          │
└───────────────────────────┬───────────────────────────────┬────────────────────────────┘
                            │ HTTPS / SSE / WS              │ Ephemeral WebRTC + Auth
                            ▼                               ▼
┌────────────────────────────────────────────────┐   ┌───────────────────────────────────┐
│        EXPRESS API & REALTIME SERVER (:3000)   │   │      CLOUD PERSISTENCE & LIVE     │
│  ┌──────────────────────────────────────────┐  │   │  ┌─────────────────────────────┐  │
│  │ REST & SSE Endpoints:                    │  │   │  │ Firebase Auth (Google) &    │  │
│  │ • Chat + Google Search Grounding         │  │   │  │ Cloud Firestore             │  │
│  │ • Image Gen/Edit (Nano Banana 2.1)       │  │   │  │  - users / private          │  │
│  │ • Video Gen/Edit/Extend (Omni 1.2 Flash) │  │   │  │  - reels & brandThemes      │  │
│  │ • Deep Research Polling & Planning       │  │   │  │  - chatThreads              │  │
│  │ • Multimodal Embeddings & Transcription  │  │   │  │  - researchReports          │  │
│  │ • Genie 4 Interaction & Ephemeral Tokens │  │   │  │  - mediaGenerations         │  │
│  │ • 3-Layer -14 LUFS FFmpeg Render Queue   │  │   │  └─────────────────────────────┘  │
│  └────────────────────┬─────────────────────┘  │   │  ┌─────────────────────────────┐  │
│  ┌────────────────────▼─────────────────────┐  │   │  │ Genie 4 Live Interactions   │  │
│  │ WebSocket Bridge (v1beta Live API):      │  │   │  │ (720p @ 24fps WebRTC Stream)│  │
│  │ • gemini-4-live (Voice + Tools)          │  │   │  └─────────────────────────────┘  │
│  │ • gemini-4-live-translate (Interpreter)  │  │   └───────────────────────────────────┘
│  │ • gemini-3.5-transcribe-live (STT)       │  │
│  └──────────────────────────────────────────┘  │
└────────────────────────────────────────────────┘
Data Model & State
Active Client State: Preserves the Reel Studio store (template selection, typography/Arabic/code content, 3-layer audio settings, project history, and toast notifications) plus dedicated React state for active Three.js scene inspection, Genie 4 WebRTC session lifecycle, WebSocket audio buffers (16kHz PCM capture / 24kHz gapless playback), and active Media Lab / Research jobs.
Firestore Collections (Strict Owner-Only Isolation):
Existing collections retained: user public profiles, isolated private PII records, saved cloud reels, and custom brand themes.
New user-scoped subcollections added to the blueprint and hardened security rules:
Chat Threads: Conversation title, selected model tier, grounding toggle, and ordered message/citation history.
Research Reports: Topic prompt, active interaction chain identifier, status (planning, in_progress, completed, failed), reasoning step summaries, Markdown report body, and source URLs.
Media Generations: Asset modality (image, video, world_preset), prompt, aspect ratio/duration metadata, and optional thumbnail/preview summary (never exceeding Firestore document size limits).
Interactive Component & State Mapping
Smart Search Bar: Submits text or uploaded image/audio payload to the embeddings endpoint → receives vector → ranks all templates and saved cloud reels locally by cosine similarity → displays top matches with one-click load into the Reel Studio.
Image & Video Lab Panels: Form controls validate prompt, aspect ratio, resolution/duration, and optional reference uploads → dispatch async server generation → render preview media with download and "Use in Reel Studio" / "Send to Genie 4" actions (propagating exact API errors clearly if a key or quota issue occurs).
Deep Research Console: Submits research query (with optional collaborative plan toggle) → polls background interaction status → streams live reasoning & tool-call steps → displays final Markdown report with "Create Reel Script from Report" action.
Three.js & Genie 4 Stage Switcher: Switches cleanly between interactive Three.js WebGL scenes (disposing geometries/materials/controls cleanly on unmount) and Genie 4 WebRTC world sessions (requesting ephemeral token, enforcing 120s timer, capturing keyboard/UI steering impulses, and guaranteeing session.complete() on stop or navigation).
Live Voice / Translate / Transcribe Console: Opens WebSocket to server Live API bridge → streams 16kHz PCM mic audio via AudioWorklet/script node → schedules 24kHz PCM response chunks via monotonic AudioContext clock (nextStartTime) → handles interrupted signals by clearing queued buffers immediately → displays live input/output transcripts.
Grounded Chat Drawer / Workspace: Sends conversation history + selected model tier + grounding flag → returns Markdown response + groundingChunks web source links → persists thread updates to Firestore when signed in.
Key Sequences & Integrations
Live API & TTS Isolation: Server initializes separate module-scope @google/genai clients: default client for standard text/embeddings/interactions, dedicated v1beta Live client (liveAi) for gemini-4-live, gemini-4-live-translate, gemini-3.5-transcribe-live, and voices.list, and dedicated v1beta Interactions client for Genie 4 interaction creation and ephemeral token minting.
Audio & Video Pipeline Continuity: Generated Gemini images, research-derived scripts, and transcribed voiceovers connect directly into the existing GSAP/Canvas stage and Express FFmpeg render queue (sidechaincompress auto-ducking, -15dB cue SFX, -14 LUFS normalization) without breaking existing ElevenLabs or procedural audio workflows.
Firestore Rules Hardening: All new Firestore subcollections adhere strictly to the blueprint schema, path-ID regex validation, verified-user checks, immutable createdAt/ownerId enforcement, and affectedKeys().hasOnly(...) update gates before rules deployment.
