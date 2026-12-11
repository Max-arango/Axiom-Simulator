import { describe, expect, it } from "vitest";
import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import { createPlayback, nextPlaybackIndex, type PlaybackClock } from "@/thermal/playback.ts";

function fakeClock(): PlaybackClock & {
  fire(timeMs: number): void;
  pending(): number;
  cancelled: number;
} {
  let nextId = 1;
  const queue = new Map<number, (timeMs: number) => void>();
  const clock = {
    cancelled: 0,
    request(callback: (timeMs: number) => void) {
      const id = nextId;
      nextId += 1;
      queue.set(id, callback);
      return id;
    },
    cancel(id: number) {
      if (queue.delete(id)) clock.cancelled += 1;
    },
    fire(timeMs: number) {
      const due = [...queue.entries()];
      queue.clear();
      for (const [, callback] of due) callback(timeMs);
    },
    pending() {
      return queue.size;
    },
  };
  return clock;
}

describe("nextPlaybackIndex", () => {
  it("advances one frame and stops on the last frame", () => {
    expect(nextPlaybackIndex(0, 5)).toEqual({ index: 1, finished: false });
    expect(nextPlaybackIndex(3, 5)).toEqual({ index: 4, finished: false });
    expect(nextPlaybackIndex(4, 5)).toEqual({ index: 4, finished: true });
  });

  it("rejects an index outside the clip and a non-positive length", () => {
    expect(() => nextPlaybackIndex(-1, 4)).toThrow(InvalidInputError);
    expect(() => nextPlaybackIndex(1.5, 4)).toThrow(InvalidInputError);
    expect(() => nextPlaybackIndex(0, 0)).toThrow(InvalidInputError);
  });
});

describe("createPlayback", () => {
  it("keeps scheduling frames instead of stopping after one step", () => {
    const clock = fakeClock();
    let index = 0;
    const writes: number[] = [];
    const playback = createPlayback({
      clock,
      frameMs: 400,
      frameCount: () => 50,
      getIndex: () => index,
      setIndex: (next) => {
        index = next;
        writes.push(next);
      },
      onFinish: () => {
        throw new Error("finished early");
      },
    });
    expect(clock.pending()).toBe(1);
    clock.fire(0);
    expect(index).toBe(0);
    expect(writes).toEqual([]);
    for (let step = 1; step <= 10; step++) clock.fire(step * 400);
    expect(index).toBe(10);
    expect(writes).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(clock.pending()).toBe(1);
    playback.cancel();
    expect(clock.pending()).toBe(0);
    clock.fire(11 * 400);
    clock.fire(12 * 400);
    expect(index).toBe(10);
    expect(writes).toHaveLength(10);
  });

  it("reads the index at tick time, so a reset is not overwritten by a stale closure", () => {
    const clock = fakeClock();
    let index = 0;
    createPlayback({
      clock,
      frameMs: 100,
      frameCount: () => 20,
      getIndex: () => index,
      setIndex: (next) => {
        index = next;
      },
      onFinish: () => undefined,
    });
    clock.fire(0);
    clock.fire(100);
    expect(index).toBe(1);
    index = 0;
    clock.fire(200);
    expect(index).toBe(1);
  });

  it("stops on the last frame, calls onFinish once, and ignores a late callback", () => {
    const clock = fakeClock();
    let index = 0;
    let finishes = 0;
    createPlayback({
      clock,
      frameMs: 50,
      frameCount: () => 3,
      getIndex: () => index,
      setIndex: (next) => {
        index = next;
      },
      onFinish: () => {
        finishes += 1;
      },
    });
    clock.fire(0);
    clock.fire(50);
    expect(index).toBe(1);
    expect(finishes).toBe(0);
    clock.fire(100);
    expect(index).toBe(2);
    expect(finishes).toBe(0);
    expect(clock.pending()).toBe(1);
    clock.fire(150);
    expect(index).toBe(2);
    expect(finishes).toBe(1);
    expect(clock.pending()).toBe(0);
    clock.fire(200);
    expect(finishes).toBe(1);
  });

  it("drops a callback that still runs after cancel", () => {
    let index = 0;
    let writes = 0;
    const held: Array<(timeMs: number) => void> = [];
    const sticky: PlaybackClock = {
      request(callback) {
        held.push(callback);
        return held.length;
      },
      cancel() {
        return undefined;
      },
    };
    const playback = createPlayback({
      clock: sticky,
      frameMs: 10,
      frameCount: () => 10,
      getIndex: () => index,
      setIndex: (next) => {
        index = next;
        writes += 1;
      },
      onFinish: () => undefined,
    });
    playback.cancel();
    for (const callback of held) callback(1000);
    expect(writes).toBe(0);
    expect(index).toBe(0);
  });

  it("rejects a non-positive frame interval", () => {
    const clock = fakeClock();
    expect(() =>
      createPlayback({
        clock,
        frameMs: 0,
        frameCount: () => 2,
        getIndex: () => 0,
        setIndex: () => undefined,
        onFinish: () => undefined,
      }),
    ).toThrow(InvalidInputError);
    expect(clock.pending()).toBe(0);
  });
});
