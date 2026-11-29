import { Utensils } from "lucide-react";

import { FileCard } from "@/components/shared/file-card";
import { copy } from "@/lib/copy/it";
import { formatLongDate } from "@/lib/format";
import type { FileItem } from "@/server/services/files.service";

import { FileButtons } from "./file-buttons";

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
 * Dieta in corso nella home (C-02, C5): sempre la dieta, nella card in
 * evidenza sulla menta con "Apri PDF" e "Scarica", "Nuovo" finché il cliente
 * non la apre. Senza dieta in corso il riquadro resta, vuoto e tratteggiato,
 * senza pulsanti.
 */
export function LatestFile({ file }: { file: FileItem | null }) {
  return (
    <section aria-labelledby="home-diet" className="flex flex-col gap-3">
      <h2 id="home-diet" className="sr-only">
        {copy.domain.fileCategory.diet}
      </h2>
      {file ? (
        <FileCard
          variant="featured"
          title={file.title}
          badge={file.firstReadAt ? "current" : "new"}
          eyebrow={copy.domain.fileCategory.diet}
          meta={formatLongDate(file.uploadedAt)}
          note={file.note}
        >
          <FileButtons id={file.id} title={file.title} />
        </FileCard>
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
