import type { InputMode } from "../types";

interface HeaderProps {
  onTriggerUpload: () => void;
  onSelectMode: (mode: InputMode) => void;
  historyCount: number;
}

export function Header({ onTriggerUpload, onSelectMode, historyCount }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0C0F]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-8 px-6 py-3.5">
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E11D48]"
        >
          識物之聲
        </a>

        <nav
          aria-label="主要導覽"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400"
        >
          <a
            href="#workspace"
            onClick={() => onSelectMode("camera")}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            即時拍照
          </a>
          <a
            href="#persona-bar"
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            說話人格
          </a>
          <a
            href="#samples"
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            圖鑑範例
          </a>
          <a
            href="#history"
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            聲音收藏{historyCount > 0 ? ` (${historyCount})` : ""}
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onTriggerUpload}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#E11D48] rounded-lg hover:bg-[#BE123C] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
          >
            上傳圖片
          </button>
        </div>
      </div>
    </header>
  );
}
