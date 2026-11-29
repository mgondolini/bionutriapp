"use client";

import { Check, Link2 } from "lucide-react";
import { useId, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { redirectIfSignedOut } from "@/lib/auth/session-expired";
import { copy } from "@/lib/copy/it";
import { cn } from "@/lib/utils";
import { useHydrated } from "@/lib/use-hydrated";
import { setSessionMeetingAction } from "@/server/actions/journeys.actions";
import { setSessionMeetingSchema } from "@/server/validation/journeys.schema";

const t = copy.journeys.admin.steps;
const m = copy.journeys.admin.meeting;

/** Prefisso richiesto per attivare "Collega link" (lo schema controlla il resto). */
const MEET_PREFIX = "https://meet.google.com/";

export type StepState = "done" | "active" | "locked";

/** Chip di stato del passaggio: testo sempre scritto, non solo colore. */
export function StepChip({
  children,
  tone,
}: {
  children: ReactNode;
  tone: "mint" | "wash" | "muted";
}) {
  return (
    <span
      className={cn(
        "rounded-full px-3 py-1 text-xs font-semibold text-foreground",
        tone === "mint" && "bg-mint",
        tone === "wash" && "bg-wash",
        tone === "muted" && "bg-admin-hover",
      )}
    >
      {children}
    </span>
  );
}

export function stateChip(state: StepState) {
  return state === "done" ? (
    <StepChip tone="wash">{t.chip.done}</StepChip>
  ) : state === "active" ? (
    <StepChip tone="mint">{t.chip.todo}</StepChip>
  ) : (
    <StepChip tone="muted">{t.chip.waiting}</StepChip>
  );
}

/**
 * Riquadro di un passaggio: cerchio con il numero (spunta se fatto), titolo,
 * chip e contenuto. Un passaggio bloccato ha bordo tratteggiato e cerchio
 * spento, ma il testo resta a pieno contrasto (4,5:1): i comandi sono
 * disabilitati, il motivo è scritto.
 */
export function Step({
  n,
  state,
  title,
  chip,
  children,
}: {
  n: number;
  state: StepState;
  title: string;
  chip: ReactNode;
  children: ReactNode;
}) {
  const ids = useId();
  return (
    <section
      aria-labelledby={`${ids}-title`}
      className={cn(
        "flex gap-4 rounded-[20px] bg-card p-5 sm:gap-5 sm:p-6",
        state === "locked" && "border border-dashed border-admin-field",
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full text-[15px] font-bold",
          state === "done" && "bg-foreground text-white",
          state === "active" && "bg-action text-foreground",
          state === "locked" && "bg-admin-hover text-admin-muted",
        )}
      >
        {state === "done" ? (
          <>
            <Check aria-hidden="true" className="size-4" />
            <span className="sr-only">{n}</span>
          </>
        ) : (
          n
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 id={`${ids}-title`} className="text-[17px] font-bold">
            {title}
          </h4>
          {chip}
        </div>
        {children}
      </div>
    </section>
  );
}

/**
 * Passaggio 3: il link Meet del check. Salvato, mostra il link con
 * "Modifica"; in modifica, campo e "Collega link" (attivo solo con il
 * prefisso Meet; lo schema e la Server Action controllano il formato
 * completo). Sta dentro il form della sessione: Invio salva il link, non il
 * form.
 */
export function MeetStepContent({
  sessionId,
  savedUrl,
  locked,
}: {
  sessionId: string;
  savedUrl: string | null;
  locked: boolean;
}) {
  const ids = useId();
  const hydrated = useHydrated();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(savedUrl ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const trimmed = value.trim();
  const hasPrefix = trimmed.startsWith(MEET_PREFIX);
  const canSave = hydrated && !locked && !isPending && hasPrefix;

  const save = () => {
    if (!canSave) return;
    const parsed = setSessionMeetingSchema.safeParse({
      sessionId,
      meetingUrl: value,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? null);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await setSessionMeetingAction({
        sessionId,
        meetingUrl: value,
      });
      if (redirectIfSignedOut(result)) return;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setEditing(false);
      toast.success(m.saved);
    });
  };

  if (savedUrl && !editing) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-wash py-2.5 pr-2.5 pl-4">
        <Link2 aria-hidden="true" className="size-[18px] shrink-0" />
        <a
          href={savedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-w-0 flex-1 truncate font-semibold underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {savedUrl}
        </a>
        <span className="text-[13px] text-admin-muted">{t.meet.visible}</span>
        <Button
          type="button"
          variant="neutral"
          onClick={() => {
            setValue(savedUrl);
            setEditing(true);
          }}
        >
          {t.meet.edit}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p id={`${ids}-hint`} className="text-[15px] text-admin-muted">
        {t.meet.hint}
      </p>
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor={`${ids}-url`}>{t.meet.label}</FieldLabel>
        <div className="flex flex-wrap gap-3">
          <Input
            id={`${ids}-url`}
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                save();
              }
            }}
            placeholder={m.placeholder}
            disabled={locked || isPending}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${ids}-hint`}
            className="min-w-0 flex-1 basis-56"
          />
          <Button
            type="button"
            variant="action"
            onClick={save}
            disabled={!canSave}
          >
            {t.meet.save}
          </Button>
        </div>
        {error ? <FieldError>{error}</FieldError> : null}
      </Field>
      {!locked && trimmed.length > 8 && !hasPrefix ? (
        <span
          role="status"
          className="w-fit rounded-full bg-warm px-3 py-1 text-[13px] font-semibold text-foreground"
        >
          {t.meet.prefixWarning}
        </span>
      ) : null}
    </div>
  );
}
