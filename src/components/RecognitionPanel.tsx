import { useState } from "react";
import { AudioLines, Pause, Play, RefreshCw, Send, Volume2, VolumeX } from "lucide-react";
import { NARRATOR_STYLES, VOICE_OPTIONS } from "../constants/samples";
import type { HotspotPin, NarratorStyle, QaEntry, RecognitionResult, VoiceId } from "../types";
import { AudioVisualizer } from "./AudioVisualizer";

interface RecognitionPanelProps {
  result: RecognitionResult | null;
  recognizedAt: number | null;
  narratorStyle: NarratorStyle;
  isRecognizing: boolean;
  errorMessage: string | null;
  onRetryRecognize: () => void;
  selectedVoice: VoiceId;
  onVoiceChange: (voice: VoiceId) => void;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  isSynthesizingSpeech: boolean;
  isPlayingAudio: boolean;
  analyserNode: AnalyserNode | null;
  speechError: string | null;
  onToggleSpeakMain: () => void;
  onSpeakText: (text: string) => void;
  activeHotspotId: string | null;
  onSelectHotspot: (pin: HotspotPin) => void;
  qaList: QaEntry[];
  isAskingQa: boolean;
  onAskQuestion: (question: string) => void;
}

export function RecognitionPanel({
  result,
  recognizedAt,
  narratorStyle,
  isRecognizing,
  errorMessage,
  onRetryRecognize,
  selectedVoice,
  onVoiceChange,
  autoSpeak,
  onToggleAutoSpeak,
  playbackRate,
  onPlaybackRateChange,
  isSynthesizingSpeech,
  isPlayingAudio,
  analyserNode,
  speechError,
  onToggleSpeakMain,
  onSpeakText,
  activeHotspotId,
  onSelectHotspot,
  qaList,
  isAskingQa,
  onAskQuestion,
}: RecognitionPanelProps) {
  const [questionInput, setQuestionInput] = useState("");

  const handleSubmitQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = questionInput.trim();
    if (!trimmed || isAskingQa) return;
    onAskQuestion(trimmed);
    setQuestionInput("");
  };

  const formattedTime = recognizedAt
    ? new Date(recognizedAt).toLocaleTimeString("zh-TW", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : null;

  const activeStyleLabel =
    NARRATOR_STYLES.find((s) => s.id === narratorStyle)?.label ?? "博物圖鑑";

  return (
    <aside
      aria-label="聲音圖鑑與互動解說面板"
      className="flex flex-col justify-between bg-[#14161B] border border-white/10 rounded-xl p-6 lg:h-full"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <label htmlFor="voice-select" className="text-xs font-medium text-zinc-400">
              聲線
            </label>
            <select
              id="voice-select"
              value={selectedVoice}
              onChange={(e) => onVoiceChange(e.target.value as VoiceId)}
              className="rounded-md border border-white/10 bg-[#0B0C0F] px-2.5 py-1 text-xs font-medium text-zinc-100 focus-visible:outline-2 focus-visible:outline-[#E11D48] cursor-pointer"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.tone} ({v.label})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="語音播放速度"
              value={playbackRate}
              onChange={(e) => onPlaybackRateChange(Number(e.target.value))}
              className="rounded-md border border-white/10 bg-[#0B0C0F] px-2 py-1 text-xs font-mono tabular-nums text-zinc-200 focus-visible:outline-2 focus-visible:outline-[#E11D48] cursor-pointer"
            >
              <option value={0.85}>0.85×</option>
              <option value={1}>1.0×</option>
              <option value={1.2}>1.2×</option>
            </select>

            <button
              type="button"
              onClick={onToggleAutoSpeak}
              aria-pressed={autoSpeak}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoSpeak
                  ? "border-[#E11D48]/50 bg-[#E11D48]/15 text-[#FDA4AF]"
                  : "border-white/10 bg-[#0B0C0F] text-zinc-400 hover:text-white"
              }`}
            >
              {autoSpeak ? (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {autoSpeak ? "自動開口：開" : "自動開口：關"}
            </button>
          </div>
        </div>

        {isRecognizing && (
          <div className="space-y-4 py-2" aria-live="polite" aria-label="正在辨識中">
            <div className="h-4 w-32 rounded bg-white/10 animate-pulse" />
            <div className="h-8 w-3/4 rounded bg-white/15 animate-pulse" />
            <div className="h-14 w-full rounded-lg bg-white/10 animate-pulse" />
            <div className="space-y-2 pt-2">
              <div className="h-4 w-full rounded bg-white/10 animate-pulse" />
              <div className="h-4 w-5/6 rounded bg-white/10 animate-pulse" />
              <div className="h-4 w-2/3 rounded bg-white/10 animate-pulse" />
            </div>
          </div>
        )}

        {!isRecognizing && errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/30 bg-red-950/40 p-4 text-sm text-red-200 space-y-3"
          >
            <p className="font-medium leading-relaxed">{errorMessage}</p>
            <button
              type="button"
              onClick={onRetryRecognize}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-white/10 border border-red-400/30 text-white hover:bg-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              重新辨識
            </button>
          </div>
        )}

        {!isRecognizing && !errorMessage && !result && (
          <div className="py-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B0C0F] border border-white/10 text-[#F43F5E]">
              <AudioLines className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-semibold text-white">
              挑選人格，準備聆聽萬物說話
            </h2>
            <p className="mx-auto max-w-xs text-sm text-zinc-400 leading-relaxed">
              上傳照片或點選下方圖鑑範例，我會標出畫面裡的每個關鍵物件，並用你選擇的風格開口說出它是什麼。
            </p>
          </div>
        )}

        {!isRecognizing && !errorMessage && result && (
          <div className="space-y-5" aria-live="polite">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <span className="font-medium text-zinc-200">{result.category}</span>
                <span aria-hidden="true">·</span>
                <span>{activeStyleLabel}</span>
                {formattedTime && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formattedTime}</span>
                  </>
                )}
              </div>

              <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white">
                {result.title}
              </h2>
              <p className="mt-0.5 text-sm text-zinc-400">{result.englishName}</p>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-[#0B0C0F] px-4 py-3">
              <button
                type="button"
                disabled={isSynthesizingSpeech}
                onClick={onToggleSpeakMain}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#E11D48] rounded-lg hover:bg-[#BE123C] disabled:bg-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPlayingAudio ? (
                  <Pause className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4" aria-hidden="true" />
                )}
                {isSynthesizingSpeech
                  ? "合成語音中..."
                  : isPlayingAudio
                    ? "暫停播放"
                    : "說出這是什麼"}
              </button>

              <AudioVisualizer isPlaying={isPlayingAudio} analyserNode={analyserNode} />
            </div>

            {speechError && (
              <p className="text-xs text-amber-300">{speechError}</p>
            )}

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-zinc-400">語音腳本</h3>
              <p className="text-[15px] leading-relaxed text-zinc-100">
                {result.spokenSummary}
              </p>
            </div>

            {result.hotspots.length > 0 && (
              <div className="pt-4 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-zinc-400">
                    點物發聲標註（點擊即可個別朗讀）
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {result.hotspots.map((pin, idx) => {
                    const isSelected = pin.id === activeHotspotId;
                    return (
                      <button
                        key={pin.id}
                        type="button"
                        onClick={() => onSelectHotspot(pin)}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? "border-[#E11D48] bg-[#E11D48]/15 text-white"
                            : "border-white/10 bg-[#0B0C0F] text-zinc-300 hover:border-white/25 hover:text-white"
                        }`}
                      >
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                            isSelected ? "text-[#FDA4AF]" : "text-zinc-500"
                          }`}
                        >
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="text-xs font-medium truncate">{pin.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-white/10 grid grid-cols-1 gap-3">
              {result.soundscape && (
                <div>
                  <h3 className="text-xs font-semibold text-zinc-400">畫面想像聲景</h3>
                  <p className="mt-1 text-sm text-zinc-300 leading-relaxed">
                    {result.soundscape}
                  </p>
                </div>
              )}

              {result.funFact && (
                <div>
                  <h3 className="text-xs font-semibold text-zinc-400">觀察小筆記</h3>
                  <p className="mt-1 text-sm text-zinc-300 leading-relaxed">
                    {result.funFact}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {result && !isRecognizing && (
        <div className="mt-6 pt-5 border-t border-white/10 space-y-3">
          <h3 className="text-xs font-semibold text-zinc-300">
            {narratorStyle === "monologue"
              ? "和畫面裡的主角對話"
              : "對這張圖片繼續提問"}
          </h3>

          {result.followUpSuggestions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {result.followUpSuggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isAskingQa}
                  onClick={() => onAskQuestion(suggestion)}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-200 bg-[#1C1F26] border border-white/10 rounded-md hover:bg-white/10 transition-colors text-left cursor-pointer disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          {qaList.length > 0 && (
            <div className="max-h-44 overflow-y-auto space-y-2.5 pr-1">
              {qaList.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg bg-[#0B0C0F] border border-white/10 p-3 space-y-1.5"
                >
                  <p className="text-xs font-semibold text-white">問：{entry.question}</p>
                  <p className="text-sm text-zinc-300 leading-relaxed">{entry.answer}</p>
                  <button
                    type="button"
                    onClick={() => onSpeakText(entry.answer)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#FDA4AF] hover:underline cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    朗讀這段回答
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmitQuestion} className="flex items-center gap-2">
            <input
              type="text"
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              placeholder={
                narratorStyle === "monologue"
                  ? "問問牠/它現在的心情或秘密..."
                  : "例如：這是什麼材質做的？"
              }
              disabled={isAskingQa}
              className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#0B0C0F] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus-visible:outline-2 focus-visible:outline-[#E11D48]"
            />
            <button
              type="submit"
              disabled={!questionInput.trim() || isAskingQa}
              aria-label="送出問題"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#E11D48] text-white hover:bg-[#BE123C] disabled:bg-zinc-700 disabled:text-zinc-400 transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </aside>
  );
}
