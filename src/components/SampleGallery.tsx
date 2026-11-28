import { useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { SAMPLE_SPECIMENS } from "../constants/samples";
import type { SampleSpecimen } from "../types";

interface SampleGalleryProps {
  activeSampleId: string | null;
  onSelectSample: (sample: SampleSpecimen) => void;
}

export function SampleGallery({ activeSampleId, onSelectSample }: SampleGalleryProps) {
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  return (
    <section id="samples" aria-labelledby="samples-heading" className="pt-10 border-t border-white/10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h2 id="samples-heading" className="font-display text-xl font-bold text-white">
            精選圖鑑範例
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            選一張照片試試看，搭配上方的「說話人格」感受截然不同的聽覺驚喜。
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {SAMPLE_SPECIMENS.map((sample) => {
          const isActive = activeSampleId === sample.id;
          const isBroken = failedIds[sample.id];

          return (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSelectSample(sample)}
              className={`group text-left rounded-xl border bg-[#14161B] overflow-hidden transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E11D48] ${
                isActive
                  ? "border-[#E11D48] ring-2 ring-[#E11D48]/30"
                  : "border-white/10 hover:border-white/25"
              }`}
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#0B0C0F]">
                {!isBroken ? (
                  <img
                    src={sample.imageUrl}
                    alt={sample.title}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedIds((prev) => ({ ...prev, [sample.id]: true }))
                    }
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-zinc-500 p-4">
                    <ImageIcon className="w-6 h-6 text-zinc-500" aria-hidden="true" />
                    <span className="text-xs font-medium">{sample.title}</span>
                  </div>
                )}
              </div>

              <div className="p-4">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <span>{sample.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#FDA4AF]">點選開口說</span>
                </div>
                <p className="mt-1 font-display text-base font-semibold text-white">
                  {sample.title}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400 truncate">{sample.hint}</p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
