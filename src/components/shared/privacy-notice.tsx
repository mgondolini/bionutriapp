import { TriangleAlert } from "lucide-react";

import { PRIVACY_POLICY_VERSION } from "@/lib/constants/domain";
import { copy } from "@/lib/copy/it";
import type { PrivacyBlock, StudioPrivacy } from "@/lib/privacy/notice";

const t = copy.privacy;

function Block({ block }: { block: PrivacyBlock }) {
  if (typeof block === "string")
    return <p className="text-sm leading-relaxed">{block}</p>;
  if ("list" in block)
    return (
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed">
        {block.list.map((item) => (
          <li key={item.text}>
            {item.label ? (
              <>
                <strong className="font-semibold">{item.label}</strong>
                {": "}
              </>
            ) : null}
            {item.text}
          </li>
        ))}
      </ul>
    );
  // Righe a schede invece di una tabella: a 390 px tre colonne spezzano le parole.
  const [, ...labels] = block.table.head;
  return (
    <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-card text-sm leading-snug">
      {block.table.rows.map(([title, ...cells]) => (
        <li key={title} className="flex flex-col gap-1.5 px-4 py-3">
          <p className="font-semibold break-words">{title}</p>
          <dl className="flex flex-col gap-1">
            {cells.map((cell, index) => (
              <div key={labels[index]}>
                <dt className="text-xs font-semibold text-muted-foreground">
                  {labels[index]}
                </dt>
                <dd className="break-words">{cell}</dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}

/**
 * Testo dell'informativa privacy (NF-06), lo stesso nella pagina /privacy e
 * nel pannello del modulo di attivazione. Il titolare viene dallo studio
 * (white label). Con `copy.privacy.draft` mostra l'avviso della bozza.
 */
export function PrivacyNoticeContent({ privacy }: { privacy: StudioPrivacy }) {
  return (
    <div className="flex flex-col gap-6">
      {t.draft ? (
        <div
          role="note"
          className="flex items-start gap-3 rounded-xl border-2 border-warning-foreground bg-warning p-4 text-sm text-warning-foreground"
        >
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0"
          />
          <div className="flex flex-col gap-1">
            <p className="font-bold">{t.reviewBanner}</p>
            <p>{t.reviewNote}</p>
          </div>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          {t.version(PRIVACY_POLICY_VERSION)}
        </p>
        <p className="text-sm leading-relaxed">{t.intro(privacy.appName)}</p>
      </div>
      {t.sections(privacy).map((section) => (
        <section key={section.title} className="flex flex-col gap-2.5">
          <h2 className="text-[17px] font-bold">{section.title}</h2>
          {section.blocks.map((block, index) => (
            <Block key={index} block={block} />
          ))}
        </section>
      ))}
    </div>
  );
}
