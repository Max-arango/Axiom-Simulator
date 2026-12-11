// Playback clock for the thermal time slider.
//
// The workspace used to schedule one timeout when Play was pressed and never
// chain another, so the field advanced a single frame. This controller keeps
// requesting frames until it is cancelled, the caller pauses, or the last frame
// is already showing. Index state lives in the callbacks, not in a closure over
// the frame that started the loop, so a reset or a manual step cannot be
// overwritten by a stale index.

import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";

/** Wall time between temperature frames. Long enough that a single step stays visible to the browser tests. */
export const PLAYBACK_FRAME_MS = 400;

export interface PlaybackClock {
  request(callback: (timeMs: number) => void): number;
  cancel(id: number): void;
}

export interface PlaybackStep {
  index: number;
  /** True when `index` is already the last frame, so playback must stop. */
  finished: boolean;
}

/**
 * Next frame, or a stop if `current` is already the last index.
 * `current` must be an integer in `0 .. frameCount - 1`.
 */
export function nextPlaybackIndex(current: number, frameCount: number): PlaybackStep {
  if (!Number.isInteger(frameCount) || frameCount < 1) {
    throw new InvalidInputError(`frameCount must be a positive integer (got ${frameCount})`);
  }
  if (!Number.isInteger(current) || current < 0 || current >= frameCount) {
    throw new InvalidInputError(`frame index ${current} is outside 0..${frameCount - 1}`);
  }
  if (current >= frameCount - 1) return { index: current, finished: true };
  return { index: current + 1, finished: false };
}

export interface PlaybackController {
  cancel(): void;
}

/**
 * Start a loop on `clock`. The first callback anchors the clock and does not
 * step; each later callback at least `frameMs` after the previous step advances
 * one frame. `cancel` drops the pending request and ignores a late callback.
 */
export function createPlayback(options: {
  clock: PlaybackClock;
  frameMs: number;
  frameCount: () => number;
  getIndex: () => number;
  setIndex: (index: number) => void;
  onFinish: () => void;
}): PlaybackController {
  if (!Number.isFinite(options.frameMs) || !(options.frameMs > 0)) {
    throw new InvalidInputError(`frameMs must be finite and > 0 (got ${options.frameMs})`);
  }

  let cancelled = false;
  let finished = false;
  let requestId = 0;
  let pending = false;
  let lastStepAt = Number.NEGATIVE_INFINITY;

  const stop = (finish: boolean) => {
    if (cancelled) return;
    cancelled = true;
    if (pending) {
      options.clock.cancel(requestId);
      pending = false;
    }
    if (finish && !finished) {
      finished = true;
      options.onFinish();
    }
  };

  const tick = (now: number) => {
    pending = false;
    if (cancelled) return;
    if (!Number.isFinite(now)) {
      stop(true);
      return;
    }
    if (lastStepAt === Number.NEGATIVE_INFINITY) lastStepAt = now;
    if (now - lastStepAt >= options.frameMs) {
      lastStepAt = now;
      let step: PlaybackStep;
      try {
        step = nextPlaybackIndex(options.getIndex(), options.frameCount());
      } catch {
        stop(true);
        return;
      }
      if (step.index !== options.getIndex()) {
        options.setIndex(step.index);
        if (cancelled) return;
      }
      if (step.finished) {
        stop(true);
        return;
      }
    }
    if (cancelled) return;
    pending = true;
    requestId = options.clock.request(tick);
  };

  pending = true;
  requestId = options.clock.request(tick);

  return {
    cancel() {
      stop(false);
    },
  };
}
