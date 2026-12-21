import { useEffect, useState, useCallback, type RefObject } from "react";

export type WebGLStatus = "ok" | "unavailable" | "lost";

export function useWebGLStatus(ref: RefObject<HTMLCanvasElement | null>): {
  status: WebGLStatus;
  markUnavailable: () => void;
} {
  const [status, setStatus] = useState<WebGLStatus>("ok");

  const markUnavailable = useCallback(() => {
    setStatus("unavailable");
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) {
      queueMicrotask(() => setStatus("unavailable"));
      return;
    }

    try {
      const gl1 = canvas.getContext("webgl");
      const gl2 = gl1 ? null : canvas.getContext("webgl2");
      if (!gl1 && !gl2) {
        queueMicrotask(() => setStatus("unavailable"));
        return;
      }
    } catch {
      queueMicrotask(() => setStatus("unavailable"));
      return;
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setStatus("lost");
    };

    const handleContextRestored = () => {
      setStatus("ok");
    };

    canvas.addEventListener("webglcontextlost", handleContextLost as EventListener);
    canvas.addEventListener("webglcontextrestored", handleContextRestored as EventListener);

    return () => {
      canvas.removeEventListener("webglcontextlost", handleContextLost as EventListener);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored as EventListener);
    };
  }, [ref]);

  return { status, markUnavailable };
}

export function WebGLStatusOverlay({ status, label }: { status: WebGLStatus; label: string }) {
  if (status === "ok") {
    return null;
  }

  const isUnavailable = status === "unavailable";

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-void/90 p-4 backdrop-blur-sm"
      role="status"
      aria-live="polite"
      data-testid="webgl-fallback"
      data-webgl-status={status}
    >
      <div className="mx-auto w-full max-w-sm rounded-xl border border-line bg-void-soft/90 p-5 text-center shadow-xl">
        <h3 className="font-display text-base font-medium text-ink mb-2">
          {isUnavailable ? "WebGL unavailable" : "WebGL context lost — waiting to restore…"}
        </h3>
        <p className="text-xs sm:text-sm text-graphite mb-5 leading-relaxed">
          {isUnavailable
            ? `${label} needs WebGL, which is unavailable on this browser or device. Try enabling hardware acceleration in your browser settings, updating your browser or graphics driver, or switch to another workspace.`
            : "The GPU reset this view. It will resume automatically if the browser restores the context."}
        </p>
        {isUnavailable ? (
          <a
            href="/simulator"
            className="focusable inline-flex min-h-10 w-full items-center justify-center rounded-lg border border-line bg-void px-4 py-2 text-xs sm:text-sm font-medium text-ink transition hover:border-vermilion-400/50 hover:text-vermilion-200 shadow-sm"
          >
            Back to workspaces
          </a>
        ) : (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="focusable inline-flex min-h-10 w-full items-center justify-center rounded-lg border border-line bg-void px-4 py-2 text-xs sm:text-sm font-medium text-ink transition hover:border-vermilion-400/50 hover:text-vermilion-200 shadow-sm"
          >
            Reload
          </button>
        )}
      </div>
    </div>
  );
}
