import { Trash2, Volume2 } from "lucide-react";
import { NARRATOR_STYLES } from "../constants/samples";
import type { HistoryItem } from "../types";

interface HistorySectionProps {
  items: HistoryItem[];
  onSelectHistory: (item: HistoryItem) => void;
  onClearHistory: () => void;
}

export function HistorySection({
  items,
  onSelectHistory,
  onClearHistory,
}: HistorySectionProps) {
  return (
    <section id="history" aria-labelledby="history-heading" className="pt-10 border-t border-white/10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h2 id="history-heading" className="font-display text-xl font-bold text-white">
            聲音圖鑑收藏冊
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            每一張辨識過的影像都連同色彩採樣與圖釘標註一起保存，隨時點選重溫。
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 bg-[#14161B] border border-white/10 rounded-lg hover:text-white hover:bg-[#1C1F26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            清除收藏
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#14161B] p-8 text-center">
          <p className="text-sm text-zinc-400">
            收藏冊目前還是空的。完成第一次辨識後，您的專屬聲音圖鑑卡片就會出現在這裡。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => {
            const timeLabel = new Date(item.createdAt).toLocaleTimeString("zh-TW", {
              hour: "2-digit",
              minute: "2-digit",
            });
            const styleLabel =
              NARRATOR_STYLES.find((s) => s.id === item.narratorStyle)?.label ?? "博物圖鑑";

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectHistory(item)}
                className="flex flex-col rounded-xl border border-white/10 bg-[#14161B] p-3.5 text-left hover:border-white/25 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E11D48]"
              >
                <div className="flex items-center gap-4 w-full">
                  <img
                    src={item.thumbnailDataUrl}
                    alt={item.result.title}
                    referrerPolicy="no-referrer"
                    className="h-16 w-20 rounded-lg object-cover bg-[#0B0C0F] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                      <span>{item.result.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{styleLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{timeLabel}</span>
                    </div>
                    <p className="mt-0.5 font-display text-sm font-semibold text-white truncate">
                      {item.result.title}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#FDA4AF]">
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      點選重播解說
                    </p>
                  </div>
                </div>

                {item.paletteColors && item.paletteColors.length > 0 && (
                  <div className="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-[#0B0C0F]">
                    {item.paletteColors.map((hex) => (
                      <div
                        key={hex}
                        className="flex-1 h-full"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
