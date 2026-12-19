import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { createReadStream } from "fs";
import path from "path";

import { postMultipart, postMultipartJson, readAudioUpload } from "./multipart-upload.js";
import {
  DEFAULT_AUDIO_OUTPUT_FORMAT,
  DEFAULT_MUSIC_OUTPUT_FORMAT,
  type AudioOutputFormat,
  type MusicOutputFormat,
} from "./audio-output-formats.js";
import { buildMusicPartV1Plan, buildMusicPartV2Plan, buildMusicV1CompositionPlan, buildMusicV2CompositionPlan } from "./music-prompt.js";
import type { MusicPartMode } from "./types.js";
import type { MusicV2CompositionPlan } from "./music-inpainting.js";
import { tryResolveApiKey } from "./api-key.js";
import {
  clampMusicLengthMs,
} from "./music-length.js";
import { buildSfxApiText, parseNegativePromptTerms } from "./prompt-utils.js";

const CLIENT_API_KEY = Symbol.for("elevenlabs-ableton.apiKey");

export const DEFAULT_VOICE_ID = "JBFqnCBsd6RMkjVDRZzb";
export const DEFAULT_MODEL_ID = "eleven_flash_v2_5";
export const ELEVEN_V3_MODEL_ID = "eleven_v3";
export const ELEVEN_V4_MODEL_ID = "eleven_v4";
export const STS_MODEL_V1 = "eleven_multilingual_sts_v2";
export const STS_MODEL_V2 = "eleven_voice_changer_v2";
export const STS_MODEL_ID = STS_MODEL_V2;
export type VoiceChangerModelId = typeof STS_MODEL_V1 | typeof STS_MODEL_V2;
export const STT_MODEL_V2 = "scribe_v2";
export const STT_MODEL_ID = "scribe_v3";

export interface PronunciationLocator {
  pronunciationDictionaryId: string;
  versionId: string;
}

export interface TtsRequest {
  text: string;
  voiceId?: string;
  modelId?: string;
  pronunciationDictionaryLocators?: PronunciationLocator[];
  speed?: number;
  stability?: number;
  similarityBoost?: number;
  style?: number;
}

/** ElevenLabs default voice settings (matches web app defaults). */
export const DEFAULT_TTS_SPEED = 1;
export const DEFAULT_TTS_STABILITY = 0.5;
export const DEFAULT_TTS_SIMILARITY = 0.75;
export const DEFAULT_TTS_STYLE = 0;

function buildTtsVoiceSettings(request: TtsRequest) {
  const { speed, stability, similarityBoost, style } = request;
  if (
    speed === undefined &&
    stability === undefined &&
    similarityBoost === undefined &&
    style === undefined
  ) {
    return undefined;
  }
  return {
    ...(speed !== undefined && { speed }),
    ...(stability !== undefined && { stability }),
    ...(similarityBoost !== undefined && { similarityBoost }),
    ...(style !== undefined && { style }),
  };
}

export const SFX_MODEL_V2 = "eleven_text_to_sound_v2";
export const SFX_MODEL_V3 = "eleven_text_to_sound_v3";
export const DEFAULT_SFX_MODEL = SFX_MODEL_V3;
export type SfxModelId = typeof SFX_MODEL_V2 | typeof SFX_MODEL_V3;

export function parseSfxModelId(value: unknown): SfxModelId {
  return value === SFX_MODEL_V2 ? SFX_MODEL_V2 : SFX_MODEL_V3;
}

export function parseVoiceChangerModelId(value: unknown): VoiceChangerModelId {
  return value === STS_MODEL_V1 ? STS_MODEL_V1 : STS_MODEL_V2;
}

const TARGET_ACCENTS = [
  "american",
  "british",
  "australian",
  "canadian",
  "indian",
  "nigerian",
  "scottish",
  "south_african",
] as const;

export function parseTargetAccent(value: unknown): VoiceChangerOptions["targetAccent"] | undefined {
  return TARGET_ACCENTS.includes(value as (typeof TARGET_ACCENTS)[number])
    ? (value as VoiceChangerOptions["targetAccent"])
    : undefined;
}

export interface SfxRequest {
  text: string;
  durationSeconds?: number;
  autoDuration?: boolean;
  promptInfluence?: number;
  negativePrompt?: string;
  outputFormat?: AudioOutputFormat;
  loop?: boolean;
  modelId?: SfxModelId;
}

export const MUSIC_MODEL_V1 = "music_v1";
export const MUSIC_MODEL_V2 = "music_v2";
export const MUSIC_MODEL_V2_5 = "music_v2_5";
export type MusicModelId = typeof MUSIC_MODEL_V1 | typeof MUSIC_MODEL_V2 | typeof MUSIC_MODEL_V2_5;
export const DEFAULT_MUSIC_MODEL: MusicModelId = MUSIC_MODEL_V2_5;

/** Inpainting only supports chunk plans (v2 and v2.5). */
export function inpaintMusicModelId(modelId: MusicModelId | undefined): typeof MUSIC_MODEL_V2 | typeof MUSIC_MODEL_V2_5 {
  return modelId === MUSIC_MODEL_V2 ? MUSIC_MODEL_V2 : MUSIC_MODEL_V2_5;
}

export interface MusicRequest {
  prompt: string;
  musicLengthMs?: number;
  autoDuration?: boolean;
  forceInstrumental?: boolean;
  modelId?: MusicModelId;
  loop?: boolean;
  promptInfluence?: number;
  negativePrompt?: string;
  outputFormat?: MusicOutputFormat;
  /** Only honored when a composition plan is sent (spec forbids seed with prompt). */
  seed?: number;
  storeForInpainting?: boolean;
  /** Duration-locked part. Full music keeps the prompt path. */
  partMode?: MusicPartMode;
  /** Original description. Vocal solo lyrics and instrument-solo prefixes come from this, not the joined style prompt. */
  description?: string;
}

export interface VoiceSummary {
  voiceId: string;
  name: string;
  category?: string;
  gender?: string;
  age?: string;
  accent?: string;
  language?: string;
  useCase?: string;
}

export interface VoiceListResult {
  voices: VoiceSummary[];
  nextPageToken?: string;
  hasMore: boolean;
}

function labelOf(labels: Record<string, string> | undefined, key: string): string {
  return labels?.[key]?.trim() ?? "";
}

export interface DialogueLine {
  text: string;
  voiceId: string;
}

export interface TranscribedWord {
  text: string;
  start?: number;
  end?: number;
  type: string;
  speakerId?: string;
}

export interface TranscribeOptions {
  diarize?: boolean;
}

export interface VoiceChangerOptions {
  modelId?: VoiceChangerModelId;
  voiceChangerMode?: "speech" | "singing";
  pitchShiftSemitones?: number;
  accentStrength?: number;
  targetAccent?:
    | "american"
    | "british"
    | "australian"
    | "canadian"
    | "indian"
    | "nigerian"
    | "scottish"
    | "south_african";
  melodyStrength?: number;
  cadenceStrength?: number;
  removeBackgroundNoise?: boolean;
}

export interface AlignedWord {
  text: string;
  start: number;
  end: number;
}

export type StemVariationId = "two_stems_v1" | "six_stems_v1";

export interface MusicGenerationResult {
  bytes: Uint8Array;
  songId?: string;
  words?: TranscribedWord[];
  compositionPlan?: unknown;
  viaDetailed: boolean;
}

function buildMusicComposeBody(request: MusicRequest): {
  modelId: MusicModelId;
  outputFormat: MusicOutputFormat;
  storeForInpainting?: boolean;
  withTimestamps?: boolean;
  compositionPlan?: ReturnType<typeof buildMusicV1CompositionPlan> | ReturnType<typeof buildMusicV2CompositionPlan> | MusicV2CompositionPlan;
  respectSectionsDurations?: boolean;
  seed?: number;
  prompt?: string;
  forceInstrumental?: boolean;
  musicLengthMs?: number;
} {
  const modelId = request.modelId ?? DEFAULT_MUSIC_MODEL;
  const outputFormat = request.outputFormat ?? DEFAULT_MUSIC_OUTPUT_FORMAT;
  const negativeTerms = parseNegativePromptTerms(request.negativePrompt);
  const partMode = request.partMode === "instrumental" || request.partMode === "instrumentSolo" || request.partMode === "vocalSolo"
    ? request.partMode
    : undefined;
  const durationMs = partMode
    ? (clampMusicLengthMs(request.musicLengthMs) ?? 30_000)
    : request.autoDuration
      ? undefined
      : clampMusicLengthMs(request.musicLengthMs);
  const useCompositionPlan = (partMode !== undefined || negativeTerms.length > 0) && durationMs !== undefined;

  const body: ReturnType<typeof buildMusicComposeBody> = {
    modelId,
    outputFormat,
    storeForInpainting: request.storeForInpainting,
    ...(request.storeForInpainting && { withTimestamps: true }),
  };

  if (useCompositionPlan) {
    body.compositionPlan = partMode
      ? modelId === MUSIC_MODEL_V1
        ? buildMusicPartV1Plan({
            partMode,
            stylePrompt: request.prompt,
            description: request.description,
            negativeTerms,
            durationMs,
          })
        : buildMusicPartV2Plan({
            partMode,
            stylePrompt: request.prompt,
            description: request.description,
            negativeTerms,
            durationMs,
          })
      : modelId === MUSIC_MODEL_V1
        ? buildMusicV1CompositionPlan(
            request.prompt,
            negativeTerms,
            durationMs,
            { forceInstrumental: request.forceInstrumental },
          )
        : buildMusicV2CompositionPlan(
            request.prompt,
            negativeTerms,
            durationMs,
            { forceInstrumental: request.forceInstrumental },
          );
    if (modelId === MUSIC_MODEL_V1) {
      body.respectSectionsDurations = false;
    }
    if (request.seed !== undefined) {
      body.seed = request.seed;
    }
  } else {
    let prompt = request.prompt;
    if (negativeTerms.length > 0) {
      prompt = `${prompt}. Avoid: ${negativeTerms.join(", ")}`;
    }
    body.prompt = prompt;
    body.forceInstrumental = request.forceInstrumental ?? false;
    if (durationMs !== undefined) {
      body.musicLengthMs = durationMs;
    }
  }

  return body;
}

export async function resolveApiKey(storageDirectory: string | undefined): Promise<string> {
  const key = await tryResolveApiKey(storageDirectory);
  if (key) return key;

  throw new Error(
    "ElevenLabs API key not found. Set ELEVENLABS_API_KEY, ELEVENLABS_STORAGE_DIRECTORY in .env, or pass --storage-directory with api-key.txt.",
  );
}

export function createClient(apiKey: string): ElevenLabsClient {
  const client = new ElevenLabsClient({ apiKey });
  (client as ElevenLabsClient & { [CLIENT_API_KEY]?: string })[CLIENT_API_KEY] = apiKey;
  return client;
}

interface DetailedMusicJson {
  wordsTimestamps?: Array<{ word: string; startMs: number; endMs: number }>;
  words_timestamps?: Array<{ word: string; start_ms: number; end_ms: number }>;
  compositionPlan?: unknown;
  composition_plan?: unknown;
}

type MusicClientWrapper = {
  compose(request?: Record<string, unknown>): {
    withRawResponse(): Promise<{ data: ReadableStream<Uint8Array>; rawResponse: { headers: { get(name: string): string | null } } }>;
    then(onfulfilled?: (value: ReadableStream<Uint8Array>) => unknown): Promise<ReadableStream<Uint8Array>>;
  };
  composeDetailed(request?: Record<string, unknown>): Promise<{
    audio: Buffer | Uint8Array;
    songId?: string;
    json?: DetailedMusicJson;
  }>;
};

function extractMusicWordTimestamps(json?: DetailedMusicJson): TranscribedWord[] | undefined {
  if (!json) return undefined;
  const raw = json.wordsTimestamps ?? json.words_timestamps;
  if (!raw?.length) return undefined;

  const words: TranscribedWord[] = [];
  for (const entry of raw) {
    const word = entry.word?.trim();
    if (!word) continue;
    const startMs = "startMs" in entry ? entry.startMs : entry.start_ms;
    const endMs = "endMs" in entry ? entry.endMs : entry.end_ms;
    words.push({
      text: word,
      start: startMs / 1000,
      end: endMs / 1000,
      type: "word",
    });
  }
  return words.length ? words : undefined;
}

function musicClient(client: ElevenLabsClient): MusicClientWrapper {
  return client.music as unknown as MusicClientWrapper;
}

function clientApiKey(client: ElevenLabsClient): string {
  const key = (client as ElevenLabsClient & { [CLIENT_API_KEY]?: string })[CLIENT_API_KEY];
  if (!key) {
    throw new Error("ElevenLabs client is missing its API key.");
  }
  return key;
}

/** Read a Web ReadableStream without relying on the Response global (unavailable in Live's Extension Host). */
export async function streamToBytes(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value?.byteLength) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
  } finally {
    reader.releaseLock();
  }

  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

export async function generateTts(client: ElevenLabsClient, request: TtsRequest): Promise<Uint8Array> {
  const stream = await client.textToSpeech.convert(request.voiceId ?? DEFAULT_VOICE_ID, {
    text: request.text,
    modelId: request.modelId ?? DEFAULT_MODEL_ID,
    outputFormat: "mp3_44100_128",
    voiceSettings: buildTtsVoiceSettings(request),
    pronunciationDictionaryLocators: request.pronunciationDictionaryLocators?.map((loc) => ({
      pronunciationDictionaryId: loc.pronunciationDictionaryId,
      versionId: loc.versionId,
    })),
  });
  return streamToBytes(stream);
}

export async function generateSfx(client: ElevenLabsClient, request: SfxRequest): Promise<Uint8Array> {
  const stream = await client.textToSoundEffects.convert({
    text: buildSfxApiText(request.text, request.negativePrompt),
    durationSeconds: request.autoDuration ? undefined : request.durationSeconds,
    promptInfluence: request.promptInfluence ?? 0.3,
    loop: request.loop ?? false,
    modelId: parseSfxModelId(request.modelId),
    outputFormat: request.outputFormat ?? DEFAULT_AUDIO_OUTPUT_FORMAT,
  });
  return streamToBytes(stream);
}

export async function generateMusic(client: ElevenLabsClient, request: MusicRequest): Promise<Uint8Array> {
  const result = await generateMusicWithMetadata(client, request);
  return result.bytes;
}

export async function generateMusicWithMetadata(
  client: ElevenLabsClient,
  request: MusicRequest,
): Promise<MusicGenerationResult> {
  const body = buildMusicComposeBody(request);

  if (request.storeForInpainting) {
    try {
      const detailed = await musicClient(client).composeDetailed(body);
      return {
        bytes: new Uint8Array(detailed.audio),
        songId: detailed.songId,
        words: extractMusicWordTimestamps(detailed.json),
        compositionPlan: detailed.json?.compositionPlan ?? detailed.json?.composition_plan,
        viaDetailed: true,
      };
    } catch {
      // Fall back to plain compose + response header song-id.
    }
  }

  const responsePromise = musicClient(client).compose(body);
  if (request.storeForInpainting) {
    const { data: stream, rawResponse } = await responsePromise.withRawResponse();
    const bytes = await streamToBytes(stream);
    const songId = rawResponse.headers.get("song-id") ?? undefined;
    return { bytes, songId, viaDetailed: false };
  }

  const stream = await responsePromise;
  return { bytes: await streamToBytes(stream), viaDetailed: false };
}

export async function composeInpaintingMusic(
  client: ElevenLabsClient,
  plan: MusicV2CompositionPlan,
  options?: { outputFormat?: MusicOutputFormat; storeForInpainting?: boolean; modelId?: MusicModelId },
): Promise<MusicGenerationResult> {
  const body = {
    modelId: inpaintMusicModelId(options?.modelId),
    outputFormat: options?.outputFormat ?? DEFAULT_MUSIC_OUTPUT_FORMAT,
    compositionPlan: plan,
    storeForInpainting: options?.storeForInpainting,
  };

  if (options?.storeForInpainting) {
    try {
      const detailed = await musicClient(client).composeDetailed(body);
      return {
        bytes: new Uint8Array(detailed.audio),
        songId: detailed.songId,
        words: extractMusicWordTimestamps(detailed.json),
        compositionPlan: detailed.json?.compositionPlan ?? detailed.json?.composition_plan,
        viaDetailed: true,
      };
    } catch {
      // fallback below
    }
    const { data: stream, rawResponse } = await musicClient(client).compose(body).withRawResponse();
    return {
      bytes: await streamToBytes(stream),
      songId: rawResponse.headers.get("song-id") ?? undefined,
      viaDetailed: false,
    };
  }

  const stream = await musicClient(client).compose(body);
  return { bytes: await streamToBytes(stream), viaDetailed: false };
}

export async function uploadMusicForInpainting(
  client: ElevenLabsClient,
  audioPath: string,
): Promise<{ songId: string }> {
  const upload = await readAudioUpload(audioPath);

  const response = await postMultipartJson<{ song_id?: string; songId?: string }>(
    clientApiKey(client),
    "/v1/music/upload",
    {
      files: [{
        name: "file",
        filename: upload.filename,
        contentType: upload.contentType,
        data: upload.data,
      }],
    },
  );

  const songId = response.songId ?? response.song_id;
  if (!songId) {
    throw new Error("Music upload did not return a song ID.");
  }
  return { songId };
}

export async function convertVoice(
  client: ElevenLabsClient,
  audioPath: string,
  voiceId: string,
  options?: VoiceChangerOptions,
): Promise<Uint8Array> {
  const modelId = parseVoiceChangerModelId(options?.modelId);
  const singing = options?.voiceChangerMode === "singing";
  const stream = await client.speechToSpeech.convert(voiceId, {
    audio: createReadStream(audioPath),
    modelId,
    outputFormat: "mp3_44100_128",
    removeBackgroundNoise: options?.removeBackgroundNoise,
    ...(modelId === STS_MODEL_V2
      ? {
          voiceChangerMode: singing ? "singing" : "speech",
          pitchShiftSemitones: singing ? options?.pitchShiftSemitones : undefined,
          accentStrength: options?.accentStrength,
          targetAccent: options?.targetAccent,
          melodyStrength: singing ? undefined : options?.melodyStrength,
          cadenceStrength: singing ? undefined : options?.cadenceStrength,
        }
      : {}),
  });
  return streamToBytes(stream);
}

export async function isolateVocals(client: ElevenLabsClient, audioPath: string): Promise<Uint8Array> {
  const stream = await client.audioIsolation.convert({
    audio: createReadStream(audioPath),
  });
  return streamToBytes(stream);
}

function mapVoice(voice: {
  voiceId: string;
  name?: string | null;
  category?: string;
  labels?: Record<string, string>;
  verifiedLanguages?: Array<{ language?: string }>;
}): VoiceSummary {
  return {
    voiceId: voice.voiceId,
    name: voice.name ?? voice.voiceId,
    category: voice.category ?? "",
    gender: labelOf(voice.labels, "gender"),
    age: labelOf(voice.labels, "age"),
    accent: labelOf(voice.labels, "accent"),
    useCase: labelOf(voice.labels, "use_case"),
    language: voice.verifiedLanguages?.[0]?.language ?? labelOf(voice.labels, "language"),
  };
}

export async function listVoices(
  client: ElevenLabsClient,
  options?: { search?: string; nextPageToken?: string },
): Promise<VoiceListResult> {
  const voices: VoiceSummary[] = [];
  let token = options?.nextPageToken;
  let hasMore = false;
  let nextPageToken: string | undefined;

  for (let page = 0; page < 3; page++) {
    const response = await client.voices.search({
      pageSize: 50,
      search: options?.search || undefined,
      nextPageToken: token,
    });
    voices.push(...response.voices.map(mapVoice));
    hasMore = response.hasMore;
    nextPageToken = response.nextPageToken;
    if (!hasMore || !nextPageToken) break;
    token = nextPageToken;
  }

  return { voices, nextPageToken, hasMore };
}

export interface DialogueOptions {
  modelId?: string;
  stability?: number;
  similarity?: number;
  previousText?: string;
  futureText?: string;
}

export async function generateDialogue(
  client: ElevenLabsClient,
  lines: DialogueLine[],
  options?: DialogueOptions,
): Promise<Uint8Array> {
  const settings =
    options?.stability !== undefined || options?.similarity !== undefined
      ? { stability: options.stability, similarity: options.similarity }
      : undefined;
  const stream = await client.textToDialogue.convert({
    inputs: lines.map((line) => ({ text: line.text, voiceId: line.voiceId })),
    modelId: options?.modelId,
    outputFormat: "mp3_44100_128",
    settings,
    previousText: options?.previousText,
    futureText: options?.futureText,
  });
  return streamToBytes(stream);
}

export interface DialogueTimestampResult {
  bytes: Uint8Array;
  voiceSegments: Array<{ startTimeSeconds: number; dialogueInputIndex: number }>;
}

export async function generateDialogueWithTimestamps(
  client: ElevenLabsClient,
  lines: DialogueLine[],
  options?: DialogueOptions,
): Promise<DialogueTimestampResult> {
  const response = await client.textToDialogue.convertWithTimestamps({
    inputs: lines.map((line) => ({ text: line.text, voiceId: line.voiceId })),
    modelId: options?.modelId,
    outputFormat: "mp3_44100_128",
    settings:
      options?.stability !== undefined || options?.similarity !== undefined
        ? { stability: options.stability, similarity: options.similarity }
        : undefined,
    previousText: options?.previousText,
    futureText: options?.futureText,
  });
  const audio = response.audioBase64;
  if (!audio) throw new Error("Dialogue response did not include audio.");
  return {
    bytes: Buffer.from(audio, "base64"),
    voiceSegments: (response.voiceSegments ?? []).map((segment) => ({
      startTimeSeconds: segment.startTimeSeconds,
      dialogueInputIndex: segment.dialogueInputIndex,
    })),
  };
}

function mapTranscribedWord(word: {
  text: string;
  start?: number;
  end?: number;
  type: string;
  speakerId?: string;
}): TranscribedWord {
  return {
    text: word.text,
    start: word.start,
    end: word.end,
    type: word.type,
    speakerId: word.speakerId,
  };
}

export function formatTranscriptText(
  text: string,
  words: TranscribedWord[],
  diarize = false,
): string {
  if (!diarize) return text;
  const lines: string[] = [];
  let speaker = "";
  let buffer: string[] = [];
  const flush = () => {
    if (!buffer.length) return;
    const label = speaker ? speaker.replace(/^speaker_/, "Speaker ") : "Speaker";
    lines.push(`${label}: ${buffer.join(" ").replace(/\s+/g, " ").trim()}`);
    buffer = [];
  };
  for (const word of words) {
    if (word.type !== "word" || !word.text.trim()) continue;
    const nextSpeaker = word.speakerId ?? "";
    if (buffer.length && nextSpeaker !== speaker) flush();
    speaker = nextSpeaker;
    buffer.push(word.text.trim());
  }
  flush();
  return lines.length ? lines.join("\n") : text;
}

export async function transcribeAudio(
  client: ElevenLabsClient,
  audioPath: string,
  options?: TranscribeOptions,
): Promise<string> {
  const { text, words } = await transcribeWithWords(client, audioPath, options);
  return formatTranscriptText(text, words, options?.diarize === true);
}

export async function transcribeWithWords(
  client: ElevenLabsClient,
  audioPath: string,
  options?: TranscribeOptions,
): Promise<{ text: string; words: TranscribedWord[] }> {
  const response = await client.speechToText.convert({
    modelId: STT_MODEL_ID,
    file: createReadStream(audioPath),
    diarize: options?.diarize === true,
    tagAudioEvents: true,
    numbersFormat: "digits",
  });

  if ("words" in response && Array.isArray(response.words)) {
    const words: TranscribedWord[] = response.words.map(mapTranscribedWord);
    const text =
      typeof response.text === "string"
        ? response.text
        : words.map((w) => w.text).join(" ");
    return { text, words };
  }

  if ("transcripts" in response && Array.isArray(response.transcripts)) {
    const first = response.transcripts[0];
    if (first && "words" in first && Array.isArray(first.words)) {
      const words: TranscribedWord[] = first.words.map(mapTranscribedWord);
      const text = typeof first.text === "string" ? first.text : words.map((w) => w.text).join(" ");
      return { text, words };
    }
  }

  if ("text" in response && typeof response.text === "string") {
    return { text: response.text, words: [] };
  }

  throw new Error("Unexpected speech-to-text response format.");
}

export async function separateMusicStems(
  client: ElevenLabsClient,
  audioPath: string,
  stemVariationId: StemVariationId = "six_stems_v1",
): Promise<Uint8Array> {
  const upload = await readAudioUpload(audioPath);

  // Live's Extension Host uses formdata-polyfill when native FormData is missing;
  // fetch + that polyfill drops file parts (422 "Field required"). Manual multipart works.
  return postMultipart(clientApiKey(client), "/v1/music/stem-separation", {
    query: { output_format: "mp3_44100_128" },
    fields: [{ name: "stem_variation_id", value: stemVariationId }],
    files: [{
      name: "file",
      filename: upload.filename,
      contentType: upload.contentType,
      data: upload.data,
    }],
  });
}

export async function cloneVoiceFromAudio(
  client: ElevenLabsClient,
  audioPath: string,
  name: string,
): Promise<string> {
  const response = await client.voices.ivc.create({
    name,
    files: [createReadStream(audioPath)],
    removeBackgroundNoise: true,
  });
  return response.voiceId;
}

export async function forceAlignAudio(
  client: ElevenLabsClient,
  audioPath: string,
  transcript: string,
): Promise<AlignedWord[]> {
  const response = await client.forcedAlignment.create({
    file: createReadStream(audioPath),
    text: transcript,
  });

  return response.words.map((w) => ({
    text: w.text,
    start: w.start,
    end: w.end,
  }));
}

export async function createPronunciationRule(
  client: ElevenLabsClient,
  name: string,
  stringToReplace: string,
  alias: string,
): Promise<PronunciationLocator> {
  const response = await client.pronunciationDictionaries.createFromRules({
    name,
    rules: [
      {
        type: "alias",
        stringToReplace,
        alias,
        caseSensitive: false,
        wordBoundaries: true,
      },
    ],
  });

  return {
    pronunciationDictionaryId: response.id,
    versionId: response.versionId,
  };
}
