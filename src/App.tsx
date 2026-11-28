import { useCallback, useEffect, useRef, useState } from "react";
import { Header } from "./components/Header";
import { HistorySection } from "./components/HistorySection";
import { RecognitionPanel } from "./components/RecognitionPanel";
import { SampleGallery } from "./components/SampleGallery";
import { ViewfinderStage } from "./components/ViewfinderStage";
import { NARRATOR_STYLES } from "./constants/samples";
import type {
  HistoryItem,
  HotspotPin,
  InputMode,
  NarratorStyle,
  PreparedImage,
  QaEntry,
  RecognitionResult,
  SampleSpecimen,
  VoiceId,
} from "./types";
import {
  createThumbnailDataUrl,
  prepareImageFromFile,
  prepareImageFromUrl,
  prepareImageFromVideo,
} from "./utils/image";

const HISTORY_STORAGE_KEY = "sightvoice_specimen_archive_v2";
const MAX_HISTORY_ITEMS = 9;

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceAttachedRef = useRef(false);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const recognitionCacheRef = useRef<Map<string, RecognitionResult>>(new Map());
  const recognizeAbortRef = useRef<AbortController | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const [mode, setMode] = useState<InputMode>("upload");
  const [narratorStyle, setNarratorStyle] = useState<NarratorStyle>("monologue");
  const [preparedImage, setPreparedImage] = useState<PreparedImage | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);

  const [result, setResult] = useState<RecognitionResult | null>(null);
  const [recognizedAt, setRecognizedAt] = useState<number | null>(null);
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedVoice, setSelectedVoice] = useState<VoiceId>("Kore");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);

  const [isSynthesizingSpeech, setIsSynthesizingSpeech] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const [currentSpokenText, setCurrentSpokenText] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const [qaList, setQaList] = useState<QaEntry[]>([]);
  const [isAskingQa, setIsAskingQa] = useState(false);

  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved) as HistoryItem[];
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  const ensureAudioPipeline = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.crossOrigin = "anonymous";
      audioRef.current = audio;
    }
    if (
      typeof window !== "undefined" &&
      !sourceAttachedRef.current &&
      audioRef.current
    ) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = audioCtxRef.current ?? new AudioCtx();
          audioCtxRef.current = ctx;
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.78;
          const src = ctx.createMediaElementSource(audioRef.current);
          src.connect(analyser);
          analyser.connect(ctx.destination);
          analyserRef.current = analyser;
          sourceAttachedRef.current = true;
          setAnalyserNode(analyser);
        }
      } catch {
        // Fallback cleanly if Web Audio node attachment is unavailable
      }
    }
    if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
      void audioCtxRef.current.resume();
    }
    return audioRef.current;
  }, []);

  const stopAllSpeech = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    activeUtteranceRef.current = null;
    setIsPlayingAudio(false);
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    return () => {
      stopAllSpeech();
      audioCacheRef.current.forEach((objectUrl) => URL.revokeObjectURL(objectUrl));
      audioCacheRef.current.clear();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
      }
    };
  }, [stopAllSpeech]);

  const speakWithBrowserFallback = useCallback(
    (text: string): boolean => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return false;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "zh-TW";
      utterance.rate = playbackRate;
      utterance.onstart = () => setIsPlayingAudio(true);
      utterance.onend = () => setIsPlayingAudio(false);
      utterance.onerror = () => setIsPlayingAudio(false);
      activeUtteranceRef.current = utterance;
      setCurrentSpokenText(text);
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [playbackRate]
  );

  const speakText = useCallback(
    async (
      text: string,
      voiceOverride?: VoiceId,
      styleOverride?: NarratorStyle
    ) => {
      const cleanText = text.trim();
      if (!cleanText) return;

      stopAllSpeech();
      setSpeechError(null);
      setCurrentSpokenText(cleanText);

      const voice = voiceOverride ?? selectedVoice;
      const style = styleOverride ?? narratorStyle;
      const cacheKey = `${voice}::${style}::${cleanText}`;

      const playAudioUrl = async (url: string) => {
        const audio = ensureAudioPipeline();
        audio.src = url;
        audio.playbackRate = playbackRate;
        audio.onended = () => setIsPlayingAudio(false);
        audio.onerror = () => {
          setIsPlayingAudio(false);
          setSpeechError("音訊播放發生異常，請重試一次。");
        };
        await audio.play();
        setIsPlayingAudio(true);
      };

      const cachedUrl = audioCacheRef.current.get(cacheKey);
      if (cachedUrl) {
        try {
          await playAudioUrl(cachedUrl);
        } catch {
          setSpeechError("瀏覽器阻擋自動播放，請點擊「說出這是什麼」按鈕播放語音。");
        }
        return;
      }

      setIsSynthesizingSpeech(true);
      try {
        const response = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: cleanText,
            voiceName: voice,
            narratorStyle: style,
          }),
        });

        const data = (await response.json()) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };

        if (!response.ok || !data.audioBase64) {
          throw new Error(data.error || "語音合成失敗");
        }

        const binaryStr = atob(data.audioBase64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: data.mimeType || "audio/wav" });
        const objectUrl = URL.createObjectURL(blob);
        audioCacheRef.current.set(cacheKey, objectUrl);

        setIsSynthesizingSpeech(false);
        try {
          await playAudioUrl(objectUrl);
        } catch {
          setSpeechError("瀏覽器阻擋自動播放，請點擊「說出這是什麼」按鈕播放語音。");
        }
      } catch (err) {
        setIsSynthesizingSpeech(false);
        const fallbackStarted = speakWithBrowserFallback(cleanText);
        if (!fallbackStarted) {
          setSpeechError(
            err instanceof Error ? err.message : "無法播放語音，請稍後再試。"
          );
        } else {
          setSpeechError("已改用瀏覽器內建語音朗讀。");
        }
      }
    },
    [
      ensureAudioPipeline,
      narratorStyle,
      playbackRate,
      selectedVoice,
      speakWithBrowserFallback,
      stopAllSpeech,
    ]
  );

  const runRecognition = useCallback(
    async (
      imageToRecognize: PreparedImage,
      shouldAutoSpeak: boolean,
      styleToUse: NarratorStyle
    ) => {
      recognizeAbortRef.current?.abort();
      const controller = new AbortController();
      recognizeAbortRef.current = controller;

      stopAllSpeech();
      setIsSynthesizingSpeech(false);
      setErrorMessage(null);
      setSpeechError(null);
      setActiveHotspotId(null);
      setQaList([]);

      const fingerprint = `${imageToRecognize.base64.slice(0, 48)}:${imageToRecognize.base64.length}:${styleToUse}`;
      const cachedRecognition = recognitionCacheRef.current.get(fingerprint);
      if (cachedRecognition) {
        const now = Date.now();
        setResult(cachedRecognition);
        setRecognizedAt(now);
        setIsRecognizing(false);
        if (shouldAutoSpeak && cachedRecognition.spokenSummary) {
          const narration =
            styleToUse === "monologue"
              ? cachedRecognition.spokenSummary
              : `${cachedRecognition.title}。${cachedRecognition.spokenSummary}`;
          void speakText(narration, selectedVoice, styleToUse);
        }
        return;
      }

      setIsRecognizing(true);

      try {
        const response = await fetch("/api/recognize-and-speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            imageBase64: imageToRecognize.base64,
            mimeType: imageToRecognize.mimeType,
            narratorStyle: styleToUse,
            voiceName: selectedVoice,
            includeAudio: shouldAutoSpeak,
          }),
        });

        if (!response.body) {
          throw new Error("伺服器未回傳串流資料。");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let latestRecognition: RecognitionResult | null = null;

        const handleStreamLine = async (line: string) => {
          const trimmed = line.trim();
          if (!trimmed) return;

          const event = JSON.parse(trimmed) as {
            type: "recognition" | "audio" | "audio_error" | "error";
            data?: RecognitionResult;
            text?: string;
            audioBase64?: string;
            mimeType?: string;
            error?: string;
          };

          if (event.type === "error") {
            throw new Error(event.error || "圖片辨識失敗，請稍後再試。");
          }

          if (event.type === "recognition" && event.data) {
            latestRecognition = event.data;
            recognitionCacheRef.current.set(fingerprint, event.data);

            const now = Date.now();
            setResult(event.data);
            setRecognizedAt(now);
            setIsRecognizing(false);
            if (shouldAutoSpeak && event.data.spokenSummary) {
              setIsSynthesizingSpeech(true);
              const narrationText =
                styleToUse === "monologue"
                  ? event.data.spokenSummary
                  : `${event.data.title}。${event.data.spokenSummary}`;
              setCurrentSpokenText(narrationText);
            }

            void createThumbnailDataUrl(imageToRecognize.dataUrl).then((thumbnailDataUrl) => {
              const historyEntry: HistoryItem = {
                id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
                thumbnailDataUrl,
                result: event.data!,
                narratorStyle: styleToUse,
                paletteColors: imageToRecognize.paletteColors,
                createdAt: now,
              };
              setHistory((prev) => [historyEntry, ...prev].slice(0, MAX_HISTORY_ITEMS));
            });
          } else if (event.type === "audio" && event.audioBase64) {
            setIsSynthesizingSpeech(false);
            const binaryStr = atob(event.audioBase64);
            const bytes = new Uint8Array(binaryStr.length);
            for (let i = 0; i < binaryStr.length; i++) {
              bytes[i] = binaryStr.charCodeAt(i);
            }
            const blob = new Blob([bytes], { type: event.mimeType || "audio/wav" });
            const objectUrl = URL.createObjectURL(blob);

            if (event.text) {
              const cacheKey = `${selectedVoice}::${styleToUse}::${event.text}`;
              audioCacheRef.current.set(cacheKey, objectUrl);
              setCurrentSpokenText(event.text);
            }

            try {
              const audio = ensureAudioPipeline();
              audio.src = objectUrl;
              audio.playbackRate = playbackRate;
              audio.onended = () => setIsPlayingAudio(false);
              audio.onerror = () => {
                setIsPlayingAudio(false);
                setSpeechError("音訊播放發生異常，請重試一次。");
              };
              await audio.play();
              setIsPlayingAudio(true);
            } catch {
              setSpeechError("瀏覽器阻擋自動播放，請點擊「說出這是什麼」按鈕播放語音。");
            }
          } else if (event.type === "audio_error") {
            setIsSynthesizingSpeech(false);
            if (latestRecognition?.spokenSummary) {
              const narrationText =
                styleToUse === "monologue"
                  ? latestRecognition.spokenSummary
                  : `${latestRecognition.title}。${latestRecognition.spokenSummary}`;
              const started = speakWithBrowserFallback(narrationText);
              if (started) {
                setSpeechError("已改用瀏覽器內建語音朗讀。");
              } else {
                setSpeechError(event.error || "無法合成語音。");
              }
            }
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            await handleStreamLine(line);
          }
        }
        if (buffer.trim()) {
          await handleStreamLine(buffer);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setIsRecognizing(false);
        setIsSynthesizingSpeech(false);
        setErrorMessage(
          err instanceof Error ? err.message : "辨識過程中發生錯誤，請再試一次。"
        );
      }
    },
    [
      ensureAudioPipeline,
      playbackRate,
      selectedVoice,
      speakText,
      speakWithBrowserFallback,
      stopAllSpeech,
    ]
  );

  const handleStyleChange = (nextStyle: NarratorStyle) => {
    setNarratorStyle(nextStyle);
    if (preparedImage) {
      void runRecognition(preparedImage, autoSpeak, nextStyle);
    }
  };

  const handleFileSelected = useCallback(
    async (file: File) => {
      try {
        setErrorMessage(null);
        setActiveSampleId(null);
        const prepared = await prepareImageFromFile(file);
        setPreparedImage(prepared);
        setMode("upload");
        void runRecognition(prepared, autoSpeak, narratorStyle);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "無法讀取該圖片檔案。");
      }
    },
    [autoSpeak, narratorStyle, runRecognition]
  );

  const handleCameraCaptured = useCallback(
    (video: HTMLVideoElement) => {
      try {
        setErrorMessage(null);
        setActiveSampleId(null);
        const prepared = prepareImageFromVideo(video);
        setPreparedImage(prepared);
        void runRecognition(prepared, autoSpeak, narratorStyle);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "無法擷取相機畫面。");
      }
    },
    [autoSpeak, narratorStyle, runRecognition]
  );

  const handleSelectSample = useCallback(
    async (sample: SampleSpecimen) => {
      try {
        setErrorMessage(null);
        setActiveSampleId(sample.id);
        setMode("sample");
        const prepared = await prepareImageFromUrl(sample.imageUrl, sample.title);
        setPreparedImage(prepared);
        document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" });
        void runRecognition(prepared, autoSpeak, narratorStyle);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "範例圖片載入失敗。");
      }
    },
    [autoSpeak, narratorStyle, runRecognition]
  );

  const handleSelectHistory = useCallback(
    async (item: HistoryItem) => {
      stopAllSpeech();
      setActiveSampleId(null);
      setErrorMessage(null);
      setSpeechError(null);
      setActiveHotspotId(null);
      setQaList([]);
      setNarratorStyle(item.narratorStyle);

      try {
        const prepared = await prepareImageFromUrl(item.thumbnailDataUrl, item.result.title);
        setPreparedImage({
          ...prepared,
          paletteColors:
            item.paletteColors.length > 0 ? item.paletteColors : prepared.paletteColors,
        });
        setResult(item.result);
        setRecognizedAt(item.createdAt);
        setMode("upload");
        document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" });
        if (autoSpeak) {
          const narration =
            item.narratorStyle === "monologue"
              ? item.result.spokenSummary
              : `${item.result.title}。${item.result.spokenSummary}`;
          void speakText(narration, selectedVoice, item.narratorStyle);
        }
      } catch {
        setResult(item.result);
        setRecognizedAt(item.createdAt);
      }
    },
    [autoSpeak, selectedVoice, speakText, stopAllSpeech]
  );

  const handleSelectHotspot = (pin: HotspotPin) => {
    setActiveHotspotId(pin.id);
    void speakText(`${pin.label}。${pin.description}`);
  };

  const handleToggleSpeakMain = () => {
    if (!result) return;
    const narration =
      narratorStyle === "monologue"
        ? result.spokenSummary
        : `${result.title}。${result.spokenSummary}`;

    if (isPlayingAudio && currentSpokenText === narration) {
      stopAllSpeech();
      return;
    }
    void speakText(narration);
  };

  const handleVoiceChange = (voice: VoiceId) => {
    setSelectedVoice(voice);
    if (result && isPlayingAudio) {
      const narration =
        narratorStyle === "monologue"
          ? result.spokenSummary
          : `${result.title}。${result.spokenSummary}`;
      void speakText(narration, voice, narratorStyle);
    }
  };

  const handleAskQuestion = async (question: string) => {
    if (!preparedImage || isAskingQa) return;
    setIsAskingQa(true);
    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: preparedImage.base64,
          mimeType: preparedImage.mimeType,
          question,
          narratorStyle,
        }),
      });
      const data = (await response.json()) as { answer?: string; error?: string };
      if (!response.ok || !data.answer) {
        throw new Error(data.error || "無法取得追問回答");
      }
      const newEntry: QaEntry = {
        id: `${Date.now()}`,
        question,
        answer: data.answer,
        createdAt: Date.now(),
      };
      setQaList((prev) => [...prev, newEntry]);
      if (autoSpeak) {
        void speakText(data.answer);
      }
    } catch (err) {
      const fallbackErrorEntry: QaEntry = {
        id: `${Date.now()}`,
        question,
        answer: err instanceof Error ? err.message : "暫時無法回答此問題，請稍後再試。",
        createdAt: Date.now(),
      };
      setQaList((prev) => [...prev, fallbackErrorEntry]);
    } finally {
      setIsAskingQa(false);
    }
  };

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            void handleFileSelected(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [handleFileSelected]);

  const handleClearImage = () => {
    stopAllSpeech();
    setPreparedImage(null);
    setActiveSampleId(null);
    setResult(null);
    setRecognizedAt(null);
    setActiveHotspotId(null);
    setErrorMessage(null);
    setSpeechError(null);
    setQaList([]);
  };

  const activePersonaObj = NARRATOR_STYLES.find((s) => s.id === narratorStyle);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#0B0C0F] text-[#F4F4F5]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleFileSelected(file);
          }
          e.target.value = "";
        }}
      />

      <Header
        onTriggerUpload={() => fileInputRef.current?.click()}
        onSelectMode={(nextMode) => {
          setMode(nextMode);
          document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" });
        }}
        historyCount={history.length}
      />

      <main className="flex-1 mx-auto w-full max-w-[1240px] px-6 py-8 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              讓照片裡的萬物，親自開口說出自己是什麼
            </h1>
            <p className="mt-2.5 text-base text-zinc-400 leading-relaxed">
              選一種說話人格，拍下或上傳圖片——不只辨識整體內容，還能直接點擊畫面上的互動圖釘，聽見每個物件的聲音與秘密。
            </p>
          </div>
        </div>

        <section
          id="persona-bar"
          aria-label="選擇說話人格風格"
          className="rounded-xl border border-white/10 bg-[#14161B] p-3 sm:p-4"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-zinc-400">
              <span className="font-semibold text-white">說話人格</span>
              <span aria-hidden="true">·</span>
              <span>{activePersonaObj?.tagline}</span>
            </div>

            <div
              role="radiogroup"
              aria-label="解說人格切換"
              className="flex flex-wrap items-center gap-1.5"
            >
              {NARRATOR_STYLES.map((style) => {
                const isSelected = narratorStyle === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isRecognizing}
                    onClick={() => handleStyleChange(style.id)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                      isSelected
                        ? "bg-[#E11D48] border-[#E11D48] text-white"
                        : "bg-[#0B0C0F] border-white/10 text-zinc-300 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {style.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <div
          id="workspace"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          <div className="lg:col-span-7">
            <ViewfinderStage
              mode={mode}
              onModeChange={setMode}
              preparedImage={preparedImage}
              hotspots={result?.hotspots ?? []}
              activeHotspotId={activeHotspotId}
              onSelectHotspot={handleSelectHotspot}
              isRecognizing={isRecognizing}
              onImageSelected={(file) => void handleFileSelected(file)}
              onCameraCaptured={handleCameraCaptured}
              onRecognize={() => {
                if (preparedImage) {
                  void runRecognition(preparedImage, autoSpeak, narratorStyle);
                }
              }}
              onClearImage={handleClearImage}
              onOpenFilePicker={() => fileInputRef.current?.click()}
              onScrollToSamples={() =>
                document.getElementById("samples")?.scrollIntoView({ behavior: "smooth" })
              }
            />
          </div>

          <div className="lg:col-span-5">
            <RecognitionPanel
              result={result}
              recognizedAt={recognizedAt}
              narratorStyle={narratorStyle}
              isRecognizing={isRecognizing}
              errorMessage={errorMessage}
              onRetryRecognize={() => {
                if (preparedImage) {
                  void runRecognition(preparedImage, autoSpeak, narratorStyle);
                }
              }}
              selectedVoice={selectedVoice}
              onVoiceChange={handleVoiceChange}
              autoSpeak={autoSpeak}
              onToggleAutoSpeak={() => setAutoSpeak((prev) => !prev)}
              playbackRate={playbackRate}
              onPlaybackRateChange={setPlaybackRate}
              isSynthesizingSpeech={isSynthesizingSpeech}
              isPlayingAudio={isPlayingAudio}
              analyserNode={analyserNode}
              speechError={speechError}
              onToggleSpeakMain={handleToggleSpeakMain}
              onSpeakText={(txt) => void speakText(txt)}
              activeHotspotId={activeHotspotId}
              onSelectHotspot={handleSelectHotspot}
              qaList={qaList}
              isAskingQa={isAskingQa}
              onAskQuestion={(q) => void handleAskQuestion(q)}
            />
          </div>
        </div>

        <SampleGallery
          activeSampleId={activeSampleId}
          onSelectSample={(sample) => void handleSelectSample(sample)}
        />

        <HistorySection
          items={history}
          onSelectHistory={(item) => void handleSelectHistory(item)}
          onClearHistory={() => setHistory([])}
        />
      </main>

      <footer className="border-t border-white/10 bg-[#0B0C0F]">
        <div className="mx-auto max-w-[1240px] px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
          <span>識物之聲 SightVoice</span>
          <span>支援點物發聲標註、五種說話人格、色彩採樣與即時相機</span>
        </div>
      </footer>
    </div>
  );
}
