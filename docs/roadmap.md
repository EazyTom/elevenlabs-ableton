# Roadmap — elevenlabs-ableton

## Shipped

| Version | Highlights |
|---------|------------|
| **0.1.0** | TTS → clip slot & arrangement |
| **0.2.0** | SFX, music, batch TTS, voice changer, vocal isolation, Scribe, Simpler, post-import FX |
| **0.3.0** | Voice picker, text-to-dialogue, drum rack SFX, transcribe → MIDI |
| **0.4.0** | Stem separation, voice clone, forced alignment → MIDI, pronunciation rules, refactor |
| **0.5.0** | Session voice isolation, modal UX/tempo sync, audio-slot guards, UI layout |
| **0.6.0** | Drum Rack SFX pad slots, API key onboarding, MIDI clip slot drum entry |
| **0.7.0** | Music inpainting: extend, regenerate, seamless loop, similar |
| **0.8.0** | Music v2.5, Eleven v4 speech and dialogue, locators, clip names and colors, voice filters, Live 12 and 13 beta |
| **0.8.1** | Generate Music part control: full music, instrumental part, instrument solo, vocal solo |
| **0.9.0** | Ableton SDK 1.0.0-beta.2, SFX v3, Voice Changer v2, Scribe v3, Session clip duration |

Spec: [v0.9.0-features.md](v0.9.0-features.md).

## Still planned

These are not in 0.9.0. The older tier lists below are the v0.5 planning notes; several of those items have since shipped (voice filters, TTS model picker, cue points for generated audio, cloned voices in the picker, dialogue speakers A/B/C).

| Feature | Why it is still open |
| --- | --- |
| TTS word timestamps → MIDI | Speech timing exists for dialogue. Plain TTS does not yet write lyric notes. |
| Character or quota hint | Avoids surprise bills. No usage call in the modals yet. |
| Place audio on existing cue points | 0.8.0 creates locators. It does not start a generation at a cue the user already made. |
| User-edited music sections | Composition plans are built from prompts and negative styles, not edited section by section. |
| Music finetunes | Training workflow. Deferred past 0.8.0. |
| Waveform preview | The detailed music response can include a waveform. The Live modal cannot draw it while open. |
| Editable Scribe transcript | Word times exist. There is no editor that writes corrections back. |
| Voice design, dubbing, generation history | Separate ElevenLabs products. High complexity. |
| ElevenLabs SDK 3.x | Stay on 2.x until the Extension Host bundle is proven with 3.x. |
| Experimental Live API 1.0.1 | Hosts accept it only with an experimental flag. This extension stays on 1.0.0. |

## Surface coverage (as of v0.9.0)

### `@elevenlabs/elevenlabs-js` — client resources

| Client | Used in extension | Notes |
|--------|-------------------|-------|
| `textToSpeech` | ✓ `convert` | Flash v2.5 (default), Eleven v4, Eleven v3. Pronunciation locators except on v3. `convertWithTimestamps`, `stream`, and `streamWithTimestamps` are unused |
| `textToSoundEffects` | ✓ `convert` | Default `eleven_text_to_sound_v3`. v2 remains selectable |
| `music` | ✓ `composeDetailed`, `compose`, `separateStems` | Default `music_v2_5`. Part modes send one composition-plan chunk. Not using `stream`, `videoToMusic`, finetune, or waveform preview |
| `textToDialogue` | ✓ `convert`, `convertWithTimestamps` | Speakers A/B/C. Models `eleven_v3` and `eleven_v4` |
| `speechToSpeech` | ✓ `convert` | Default `eleven_voice_changer_v2`. Speech/singing, accent, melody, cadence, pitch |
| `audioIsolation` | ✓ `convert` | Vocal isolation |
| `speechToText` | ✓ `convert` | Scribe `scribe_v3`. Optional diarization. Numbers as digits |
| `forcedAlignment` | ✓ `create` | User transcript → MIDI |
| `voices` | ✓ `search`, `ivc.create` | Up to 3 pages. Client-side filters. Cloned voices merged |
| `pronunciationDictionaries` | ✓ `createFromRules` | Single-rule create; not `list` / `get` UI |
| `textToVoice` | ○ | Voice design / remix from prompt |
| `dubbing` | ○ | Async dubbing jobs |
| `models` | ○ | Pickers are hardcoded lists, not `models.list` |
| `usage` / `workspace` | ○ | Cost / quota preview |
| `history` | ○ | Re-use past generations |
| `conversationalAi` / `speechEngine` | ○ | Real-time agents — high complexity |
| `audioNative` / `studio` / `productions` | ○ | Publishing / content mgmt |
| `samples` | ○ | Voice sample management |

### Ableton SDK — scopes used

| Scope | Features |
|-------|----------|
| `ClipSlot` | TTS, SFX, music, dialogue, voice changer, isolation |
| `ClipSlotSelection` | Batch TTS |
| `AudioTrack.ArrangementSelection` | Generate, transform, transcribe, align, clone, stems |
| `AudioClip` | Transcribe, align, clone, stems, voice changer, isolation, inpaint |
| `AudioTrack` | Pronunciation rules |
| `Simpler` | TTS / SFX sample replace |
| `DrumRack` / MIDI `ClipSlot` | Drum Rack SFX (7 pad slots) |
| `MidiTrack` | Created for lyric markers (not a context menu scope) |

**Not yet used:** placing clips on existing `Song.cuePoints`, `MidiTrack`/`MidiClip` direct menus, `DeviceParameter` automation, `WarpMode` post-import, `Scene` scope. Generated audio can create cue points.

---

## Planned v0.5.0

Prioritized by **value × utility ÷ complexity**.

### Tier A — High value, low–medium complexity (target v0.5.0)

| Feature | Value | Complexity | APIs / work |
|---------|-------|------------|-------------|
| **Settings / voice manager modal** | High — surfaces cloned voices + active pronunciation dict | Low | `storage.ts` + extend `ui.ts`; merge into voice picker |
| **Voice picker pagination + search** | High — 50-voice cap is limiting | Medium | `voices.search` with `nextPageToken` |
| **Model picker in TTS modal** | Medium — quality vs latency choice | Low | `models.list` or hardcoded list + `generateTts` `modelId` |
| **TTS with timestamps → MIDI** | High — karaoke / subtitle markers without STT | Medium | `textToSpeech.convertWithTimestamps` → `timedWordsToLyricNotes` |
| **Usage / character estimate in modals** | Medium — avoids surprise bills | Low–Med | `usage` or client-side char count + tier docs |
| **Post-build smoke test in CI** | High for sharing | Done | `scripts/post-build-check.ts`, `npm run check:api` |

### Tier B — Medium value, medium complexity (v0.5.0 or v0.6.0)

| Feature | Value | Complexity | APIs / work |
|---------|-------|------------|-------------|
| **Voice design from prompt** | Medium — custom voices without recording | Medium | `textToVoice.createPreviews` → `create` → storage |
| **Music composition plan UI** | Medium — structured sections vs one-shot prompt | Medium | `music.compositionPlan` + `compose` |
| **Transcribe → copy to clipboard / export** | Medium — lyric workflow | Low | modal action + `fs` write to `storageDirectory` |
| **Scribe with speaker diarization** | Medium — multi-vocalist sessions | Low | `speechToText` `diarize: true` in transcript modal |
| **Cue-point TTS placement** | Medium — place audio at markers | Medium | `Song.cuePoints` + `createAudioClip` at `cue.time` |
| **Pronunciation dictionary list / switch** | Medium — manage multiple dicts | Low | `pronunciationDictionaries.list` + storage UI |

### Tier C — High value, high complexity (v0.6.0+)

| Feature | Value | Complexity | Notes |
|---------|-------|------------|-------|
| **Dubbing pipeline** | High for video/film users | High | `dubbing` async job + poll + import |
| **Music stem → group tracks** | Medium | Medium | Create group track per stem set |
| **Text-to-dialogue 3+ speakers** | Low–Med | Medium | Dynamic script UI |
| **Conversational AI in Live** | Experimental | Very high | WebSocket; no Live audio tap |
| **Generation history browser** | Medium | Medium | `history` + re-import |
| **Warp mode on import** | Low–Med | Low | `WarpMode` enum post-`createAudioClip` |

### Tier D — Polish / maintainability (ongoing)

| Item | Complexity |
|------|------------|
| Split `extension.ts` → `src/commands/*.ts` | Low |
| User-facing error modal (not only progress text) | Low |
| Temp file cleanup after `importIntoProject` | Low |
| Include cloned voices in `fetchVoices()` cache | Low |
| `LICENSE` file (MIT or project choice) | Trivial |

---

## Historical v0.5.0 planning notes

The tiers below were written before 0.6.0–0.8.0. Do not treat them as the current backlog. Use [Still planned](#still-planned).

## Recommended v0.5.0 release scope

Ship these five for a strong release:

1. Settings / voice manager (cloned voices + pronunciation status)
2. Voice picker search + pagination
3. Model picker (TTS)
4. TTS timestamps → MIDI lyric markers
5. Character / usage hint in TTS modal

Plus: `npm run check:api` documented in README for pre-share validation.

---

## Validation commands

```bash
npm run build              # runs postbuild → check:build
npm run check:build        # bundle + unit checks (no API key)
npm run check:api          # voices, speech, v4 dialogue, SFX, Scribe
npm run smoke              # build + fake host + API. Does not start Live
npm run smoke -- --music   # also music v2.5 compose + inpaint (credits)
```

`npm run check:api:full` remains as a script name. SFX is already part of `npm run check:api`.

See [pre-release-checklist.md](pre-release-checklist.md).
