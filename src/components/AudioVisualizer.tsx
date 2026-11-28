import { useEffect, useRef } from "react";

interface AudioVisualizerProps {
  isPlaying: boolean;
  analyserNode: AnalyserNode | null;
}

export function AudioVisualizer({ isPlaying, analyserNode }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let phase = 0;
    const barCount = 26;
    const freqData = analyserNode
      ? new Uint8Array(analyserNode.frequencyBinCount)
      : null;

    const drawFrame = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      if (analyserNode && freqData && isPlaying) {
        analyserNode.getByteFrequencyData(freqData);
      }

      const gap = 3;
      const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);

      for (let i = 0; i < barCount; i++) {
        let ratio = 0.14;

        if (isPlaying) {
          if (prefersReducedMotion) {
            ratio = 0.45 + (i % 3) * 0.15;
          } else if (analyserNode && freqData) {
            const binIndex = Math.min(
              freqData.length - 1,
              Math.floor((i / barCount) * (freqData.length * 0.65))
            );
            const raw = freqData[binIndex] / 255;
            ratio = Math.max(0.16, Math.min(1, raw * 1.15));
          } else {
            const wave =
              Math.sin(phase * 0.12 + i * 0.52) * 0.35 +
              Math.cos(phase * 0.08 - i * 0.31) * 0.25 +
              0.42;
            ratio = Math.max(0.18, Math.min(0.95, wave));
          }
        }

        const barHeight = Math.max(3, Math.round(height * ratio));
        const x = i * (barWidth + gap);
        const y = Math.round((height - barHeight) / 2);

        ctx.fillStyle = isPlaying ? "#F43F5E" : "#3F3F46";
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 2);
        ctx.fill();
      }

      phase += 1;
      if (isPlaying && !prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, analyserNode]);

  return (
    <canvas
      ref={canvasRef}
      width={168}
      height={28}
      aria-hidden="true"
      className="h-7 w-[140px] sm:w-[168px] shrink-0"
    />
  );
}
