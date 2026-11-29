import { Utensils } from "lucide-react";

import { OpenFileButton } from "@/components/shared/open-file-button";
import { copy } from "@/lib/copy/it";
import { formatLongDate } from "@/lib/format";
import type { FileItem } from "@/server/services/files.service";

import { DietDownloadButton } from "./diet-download-button";

const t = copy.client.home;

/** Riquadro bianco con le posate accanto al titolo. */
function DietTitle({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-card p-3 text-foreground">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-mint">
        <Utensils aria-hidden="true" className="size-5" />
      </span>
      <h3 className="min-w-0 text-[19px] leading-tight font-bold break-words">
        {title}
      </h3>
    </div>
  );
}

/**
 * Dieta in corso nella home (C-02, C5): sempre la dieta, sulla menta, con
 * "Nuovo" (pesca) finché il cliente non la apre. Senza dieta in corso il
 * riquadro resta, vuoto e tratteggiato, senza pulsanti.
 */
export function LatestFile({ file }: { file: FileItem | null }) {
  return (
    <section aria-labelledby="home-diet" className="flex flex-col gap-3">
      <h2 id="home-diet" className="sr-only">
        {copy.domain.fileCategory.diet}
      </h2>
      {file ? (
        <article className="flex flex-col gap-3 rounded-[20px] bg-mint p-5 text-mint-foreground">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <span className="flex flex-wrap items-center gap-2 font-bold">
              <span className="rounded-full bg-mint-foreground px-2.5 py-1 leading-none text-mint">
                {copy.files.currentBadge}
              </span>
              {copy.domain.fileCategory.diet}
            </span>
            <span className="flex items-center gap-2">
              {formatLongDate(file.validFrom ?? file.uploadedAt)}
              {file.firstReadAt ? null : (
                <span className="rounded-full bg-warm px-2.5 py-1 text-xs leading-none font-semibold text-foreground">
                  {copy.files.newBadge}
                </span>
              )}
            </span>
          </div>
          <DietTitle title={file.title} />
          {file.note ? (
            <blockquote
              aria-label={copy.files.noteLabel}
              className="rounded-xl bg-white/60 px-3.5 py-3 text-sm leading-normal whitespace-pre-line"
            >
              {file.note}
            </blockquote>
          ) : null}
          <div className="flex gap-2.5">
            <OpenFileButton
              fileId={file.id}
              title={file.title}
              mode="view"
              label={t.diet.open}
              variant="default"
              icon="eye"
              className="h-12 flex-1 rounded-xl"
            />
            <DietDownloadButton fileId={file.id} />
          </div>
        </article>
      ) : (
        <article className="flex flex-col gap-3 rounded-[20px] border-2 border-dashed border-input bg-wash p-5 text-foreground">
          <span className="flex flex-wrap items-center gap-2 text-[12.5px] font-bold">
            <span className="rounded-full bg-card px-2.5 py-1 leading-none">
              {t.diet.upcoming}
            </span>
            {copy.domain.fileCategory.diet}
          </span>
          <DietTitle title={t.diet.title} />
          <p className="text-sm leading-normal">{t.diet.upcomingText}</p>
        </article>
      )}
    </section>
  );
}
