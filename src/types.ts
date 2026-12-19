export interface VoiceFilterSelection {
  search?: string;
  gender?: string;
  age?: string;
  accent?: string;
  language?: string;
  category?: string;
}

export interface TextVoiceModalResult {
  cancelled?: boolean;
  text?: string;
  voiceId?: string;
  modelId?: "eleven_flash_v2_5" | "eleven_v3" | "eleven_v4";
  /** TTS voice settings (ElevenLabs voice_settings). */
  speed?: number;
  stability?: number;
  similarityBoost?: number;
  style?: number;
  voiceFilter?: VoiceFilterSelection;
}

export interface SfxModalResult {
  cancelled?: boolean;
  text?: string;
  durationSeconds?: number;
  autoDuration?: boolean;
  promptInfluence?: number;
  negativePrompt?: string;
  outputFormat?: string;
  loop?: boolean;
  modelId?: "eleven_text_to_sound_v2" | "eleven_text_to_sound_v3";
  /** Number of generations to create (1–10); user picks one when > 1. */
  variants?: number;
}

export interface SfxVariantPickerResult {
  cancelled?: boolean;
  variantIndex?: number;
}

export interface VoiceOnlyModalResult {
  cancelled?: boolean;
  voiceId?: string;
  voiceFilter?: VoiceFilterSelection;
  modelId?: "eleven_multilingual_sts_v2" | "eleven_voice_changer_v2";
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

export interface TranscribeModalResult {
  cancelled?: boolean;
  addLocators?: boolean;
  diarize?: boolean;
}

export type MusicPartMode = "full" | "instrumental" | "instrumentSolo" | "vocalSolo";

export interface MusicModalResult {
  cancelled?: boolean;
  prompt?: string;
  musicLengthMs?: number;
  autoDuration?: boolean;
  /** Full piece, or one duration-locked part. Defaults to a full piece. */
  partMode?: MusicPartMode;
  forceInstrumental?: boolean;
  /** Genre toggle keys (trap, house, epic, dark, …). */
  genres?: string[];
  tempoBpm?: number;
  loop?: boolean;
  promptInfluence?: number;
  negativePrompt?: string;
  outputFormat?: string;
  modelId?: "music_v1" | "music_v2" | "music_v2_5";
  /** Optional seed for composition-plan generation (music v2). */
  seed?: number;
  /** Number of generations to create (1–10); user picks one when > 1. */
  variants?: number;
  addLocators?: boolean;
}

export type MusicInpaintMode = "extend" | "regenerate" | "loop" | "similar";

export interface MusicInpaintModalResult {
  cancelled?: boolean;
  mode?: MusicInpaintMode;
  styles?: string;
  introSec?: number;
  outroSec?: number;
  regenStartSec?: number;
  regenEndSec?: number;
  regenText?: string;
  sliceStartSec?: number;
  sliceEndSec?: number;
  glueSec?: number;
  prompt?: string;
  durationSec?: number;
  modelId?: "music_v2" | "music_v2_5";
  outputFormat?: string;
}

export interface DialogueModalResult {
  cancelled?: boolean;
  voiceA?: string;
  voiceB?: string;
  voiceC?: string;
  script?: string;
  stability?: number;
  similarity?: number;
  modelId?: string;
  previousText?: string;
  futureText?: string;
  addLocators?: boolean;
  voiceFilter?: VoiceFilterSelection;
}

export interface DrumPadConfig {
  padIndex: number;
  enabled: boolean;
  type: string;
  stylePhrase: string;
  characteristics: string;
  durationSeconds: number;
  autoDuration?: boolean;
}

export interface DrumRackSfxModalResult {
  cancelled?: boolean;
  promptInfluence?: number;
  outputFormat?: string;
  modelId?: "eleven_text_to_sound_v2" | "eleven_text_to_sound_v3";
  /** Root C MIDI note (default 36 = C1). Used as sequential start or GM anchor. */
  startMidiNote?: number;
  /** Sequential pads from root C, or GM offsets by drum type. */
  padMappingMode?: "sequential" | "gm";
  pads?: DrumPadConfig[];
  overwriteOccupied?: boolean;
  /** Musical key for kick pitch character (e.g. "F", "C#"). */
  kickKey?: string;
  /** Musical key for snare pitch character (e.g. "F", "C#"). */
  snareKey?: string;
}

export interface ApiKeyModalResult {
  cancelled?: boolean;
  apiKey?: string;
  clearKey?: boolean;
}

export interface CloneVoiceModalResult {
  cancelled?: boolean;
  name?: string;
}

export interface AlignLyricsModalResult {
  cancelled?: boolean;
  transcript?: string;
}

export interface PronunciationModalResult {
  cancelled?: boolean;
  dictionaryName?: string;
  stringToReplace?: string;
  alias?: string;
  setActive?: boolean;
}

export interface StemSeparationModalResult {
  cancelled?: boolean;
  stemVariationId?: "two_stems_v1" | "six_stems_v1";
}
