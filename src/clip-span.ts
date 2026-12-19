import type { AudioClip } from "@ableton-extensions/sdk";

export interface ClipSpan {
  startTime: number;
  duration: number;
}

/** Arrangement span for a clip. Session View duration is reliable on SDK beta.2. */
export function clipSpan(clip: Pick<AudioClip<"1.0.0">, "startTime" | "endTime" | "duration">): ClipSpan | null {
  const startTime = Number.isFinite(clip.startTime) ? clip.startTime : 0;
  let duration = clip.duration;
  if (!Number.isFinite(duration) || duration <= 0) {
    duration = clip.endTime - startTime;
  }
  if (!Number.isFinite(duration) || duration <= 0) return null;
  return { startTime, duration };
}
