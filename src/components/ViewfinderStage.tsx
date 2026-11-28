import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Eye,
  EyeOff,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import type { HotspotPin, InputMode, PreparedImage } from "../types";

interface ViewfinderStageProps {
  mode: InputMode;
  onModeChange: (mode: InputMode) => void;
  preparedImage: PreparedImage | null;
  hotspots: HotspotPin[];
  activeHotspotId: string | null;
  onSelectHotspot: (pin: HotspotPin) => void;
  isRecognizing: boolean;
  onImageSelected: (file: File) => void;
  onCameraCaptured: (video: HTMLVideoElement) => void;
  onRecognize: () => void;
  onClearImage: () => void;
  onOpenFilePicker: () => void;
  onScrollToSamples: () => void;
}

export function ViewfinderStage({
  mode,
  onModeChange,
  preparedImage,
  hotspots,
  activeHotspotId,
  onSelectHotspot,
  isRecognizing,
  onImageSelected,
  onCameraCaptured,
  onRecognize,
  onClearImage,
  onOpenFilePicker,
  onScrollToSamples,
}: ViewfinderStageProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const [showHotspots, setShowHotspots] = useState(true);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async (requestedFacing: "environment" | "user") => {
    setCameraError(null);
    stopCamera();

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("目前瀏覽器不支援相機存取，請改用「圖片上傳」或點擊下方圖鑑範例。");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: requestedFacing },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setCameraError("無法開啟相機，請確認已允許瀏覽器使用攝影機權限，或改用圖片上傳。");
    }
  };

  useEffect(() => {
    if (mode === "camera" && !preparedImage) {
      startCamera(facingMode);
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [mode, preparedImage, facingMode]);

  useEffect(() => {
    setImageLoadFailed(false);
  }, [preparedImage?.dataUrl]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onImageSelected(file);
    }
  };

  const handleSnapPhoto = () => {
    if (videoRef.current && cameraActive) {
      onCameraCaptured(videoRef.current);
      stopCamera();
    }
  };

  const activePin = hotspots.find((h) => h.id === activeHotspotId) ?? null;
  const isWiderThanStage = preparedImage
    ? preparedImage.width / preparedImage.height >= 4 / 3
    : true;

  return (
    <section
      aria-label="互動式圖片取景與點物發聲區"
      className="flex flex-col justify-between bg-[#14161B] border border-white/10 rounded-xl p-5 lg:h-full"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div
            role="tablist"
            aria-label="圖片輸入方式"
            className="inline-flex items-center gap-1 p-1 bg-[#0B0C0F] border border-white/10 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "upload"}
              onClick={() => onModeChange("upload")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === "upload"
                  ? "bg-[#1C1F26] text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              圖片上傳
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "camera"}
              onClick={() => {
                if (preparedImage) {
                  onClearImage();
                }
                onModeChange("camera");
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === "camera"
                  ? "bg-[#1C1F26] text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              即時相機
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "sample"}
              onClick={() => {
                onModeChange("sample");
                onScrollToSamples();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === "sample"
                  ? "bg-[#1C1F26] text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              圖鑑範例
            </button>
          </div>

          <div className="flex items-center gap-3">
            {hotspots.length > 0 && preparedImage && (
              <button
                type="button"
                onClick={() => setShowHotspots((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-white/10 bg-[#0B0C0F] text-zinc-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {showHotspots ? (
                  <Eye className="w-3.5 h-3.5 text-[#F43F5E]" aria-hidden="true" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                )}
                {showHotspots ? "顯示點物標註" : "隱藏標註"}
              </button>
            )}

            {preparedImage && (
              <span className="text-xs font-mono tabular-nums text-zinc-400 truncate max-w-[140px]">
                {preparedImage.width} × {preparedImage.height}
              </span>
            )}
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`relative mt-4 aspect-[4/3] w-full overflow-hidden rounded-lg border flex items-center justify-center transition-colors ${
            isDragging
              ? "border-[#E11D48] bg-[#E11D48]/10"
              : preparedImage || mode === "camera"
                ? "border-white/10 bg-[#08090B]"
                : "border-dashed border-white/15 bg-[#0E1014] hover:border-white/30"
          }`}
        >
          {preparedImage ? (
            <>
              {!imageLoadFailed ? (
                <div
                  className={`relative ${isWiderThanStage ? "w-full" : "h-full"} max-h-full max-w-full`}
                  style={{
                    aspectRatio: `${preparedImage.width} / ${preparedImage.height}`,
                  }}
                >
                  <img
                    src={preparedImage.dataUrl}
                    alt={preparedImage.sourceLabel || "待辨識圖片"}
                    referrerPolicy="no-referrer"
                    onError={() => setImageLoadFailed(true)}
                    className="h-full w-full block select-none"
                  />

                  {showHotspots &&
                    !isRecognizing &&
                    hotspots.map((pin, idx) => {
                      const isSelected = pin.id === activeHotspotId;
                      return (
                        <button
                          key={pin.id}
                          type="button"
                          onClick={() => onSelectHotspot(pin)}
                          aria-label={`標註 ${idx + 1}：${pin.label}，點擊說出介紹`}
                          style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                          className="group absolute -translate-x-1/2 -translate-y-1/2 z-10 flex items-center justify-center cursor-pointer focus-visible:outline-none"
                        >
                          <span
                            aria-hidden="true"
                            className={`absolute h-9 w-9 rounded-full ${
                              isSelected
                                ? "bg-[#E11D48]/40 animate-pin-ripple"
                                : "bg-white/25 group-hover:bg-[#E11D48]/30"
                            }`}
                          />
                          <span
                            className={`relative flex h-7 min-w-7 px-1.5 items-center justify-center rounded-full text-xs font-mono font-semibold tabular-nums border transition-transform duration-150 group-hover:scale-110 ${
                              isSelected
                                ? "bg-[#E11D48] text-white border-white shadow-md scale-110"
                                : "bg-[#0B0C0F]/85 text-white border-white/75 group-hover:bg-[#E11D48] group-hover:border-white"
                            }`}
                          >
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                        </button>
                      );
                    })}
                </div>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-zinc-400 p-6 text-center">
                  <ImagePlus className="w-8 h-8 text-zinc-500" aria-hidden="true" />
                  <p className="text-sm font-medium">{preparedImage.sourceLabel || "圖片預覽無法顯示"}</p>
                </div>
              )}

              {activePin && showHotspots && (
                <div className="absolute bottom-3 left-3 right-14 z-20 rounded-lg border border-white/15 bg-[#0B0C0F]/90 backdrop-blur-md px-3.5 py-2.5 text-left shadow-lg">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F43F5E]">
                      {activePin.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                      <Volume2 className="w-3 h-3" aria-hidden="true" />
                      點擊圖釘可重播
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-200 leading-relaxed">
                    {activePin.description}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={onClearImage}
                aria-label="清除目前圖片"
                className="absolute top-3 right-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B0C0F]/80 border border-white/15 text-white hover:bg-[#0B0C0F] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          ) : mode === "camera" ? (
            <div className="relative flex h-full w-full items-center justify-center bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />

              {cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#0B0C0F]/95 p-6 text-center text-white">
                  <Camera className="w-9 h-9 text-zinc-400" aria-hidden="true" />
                  <p className="max-w-sm text-sm text-zinc-300 leading-relaxed">
                    {cameraError}
                  </p>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-white text-zinc-900 hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" aria-hidden="true" />
                      重試開啟相機
                    </button>
                    <button
                      type="button"
                      onClick={() => onModeChange("upload")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg border border-white/20 text-zinc-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      改用圖片上傳
                    </button>
                  </div>
                </div>
              )}

              {cameraActive && !cameraError && (
                <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-3 px-4">
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium rounded-lg bg-[#0B0C0F]/85 text-white border border-white/20 hover:bg-[#0B0C0F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    切換鏡頭
                  </button>
                  <button
                    type="button"
                    onClick={handleSnapPhoto}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#E11D48] text-white hover:bg-[#BE123C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    拍照並開口說
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-white/10 bg-[#14161B] text-zinc-200">
                <Upload className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-base font-semibold text-white">
                拖放圖片到黑房取景框，或直接貼上截圖
              </p>
              <p className="mt-1.5 text-sm text-zinc-400 max-w-md leading-relaxed">
                支援 JPG、PNG、WebP 與 Ctrl+V 剪貼簿圖片；辨識後還可直接點擊畫面上的互動圖釘聽各個物件自我介紹。
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onOpenFilePicker}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#E11D48] rounded-lg hover:bg-[#BE123C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  選擇圖片檔案
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange("camera")}
                  className="px-4 py-2 text-sm font-medium text-zinc-200 bg-[#1C1F26] border border-white/10 rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  開啟相機拍攝
                </button>
              </div>
            </div>
          )}
        </div>

        {preparedImage && preparedImage.paletteColors.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#0B0C0F] px-3.5 py-2.5">
            <span className="text-xs font-medium text-zinc-400">畫面色彩採樣</span>
            <div className="flex items-center gap-2.5">
              {preparedImage.paletteColors.map((hex) => (
                <div key={hex} className="flex items-center gap-1.5">
                  <span
                    className="h-4 w-4 rounded border border-white/20 shrink-0"
                    style={{ backgroundColor: hex }}
                    aria-hidden="true"
                  />
                  <span className="text-[11px] font-mono tabular-nums text-zinc-300">
                    {hex}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-zinc-400 truncate max-w-[260px]">
          {preparedImage ? (
            <span>來源：{preparedImage.sourceLabel}</span>
          ) : (
            <span>等待放入影像標本</span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenFilePicker}
            className="px-3.5 py-2 text-sm font-medium text-zinc-200 bg-[#1C1F26] border border-white/10 rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            更換圖片
          </button>
          <button
            type="button"
            disabled={!preparedImage || isRecognizing}
            onClick={onRecognize}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#E11D48] rounded-lg hover:bg-[#BE123C] disabled:bg-zinc-700 disabled:text-zinc-400 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            {isRecognizing ? "正在解讀畫面..." : "重新辨識並說出"}
          </button>
        </div>
      </div>
    </section>
  );
}
