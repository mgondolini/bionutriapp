"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { BellOff, BellRing, CalendarPlus, RotateCcw } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { toast } from "sonner";

import { FormMessage } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { redirectIfSignedOut } from "@/lib/auth/session-expired";
import {
  JOURNEY_APPOINTMENT_TYPES,
  JOURNEY_NOTE_MAX,
  JOURNEY_SESSION_STATUSES,
} from "@/lib/constants/domain";
import { copy } from "@/lib/copy/it";
import {
  googleCalendarUrl,
  sessionMinutes,
  type CalendarEvent,
} from "@/lib/domain/journeys/calendar";
import { sessionLabel } from "@/lib/domain/journeys/labels";
import { formatLongDate } from "@/lib/format";
import { useHydrated } from "@/lib/use-hydrated";
import {
  restoreSessionDateAction,
  updateSessionAction,
} from "@/server/actions/journeys.actions";
import type {
  StaffJourneys,
  StaffSessionView,
} from "@/server/services/journeys.service";
import {
  sessionFormSchema,
  type SessionFormValues,
} from "@/server/validation/journeys.schema";

import { SegmentedControl } from "./segmented-control";
import {
  MeetStepContent,
  Step,
  StepChip,
  stateChip,
  type StepState,
} from "./session-steps";

const t = copy.journeys;
const st = copy.journeys.admin.steps;

/** Evento dello staff (A17): "📸 Giulia Bianchi - Check 8", invito all'email del cliente. */
function staffEvent(
  session: StaffSessionView,
  client: StaffJourneys["client"],
  meetingUrl: string | null,
): CalendarEvent {
  const fullName = `${client.firstName} ${client.lastName}`.trim();
  return {
    uid: `${session.id}@nutrify`,
    title: t.ics.staffTitle(sessionLabel(session.name), fullName, session.type),
    description: t.ics.staffDescription(fullName),
    date: session.date,
    time: session.time,
    durationMinutes: sessionMinutes(session.type),
    meetingUrl,
    attendeeEmail: client.email,
  };
}

function valuesOf(session: StaffSessionView): SessionFormValues {
  return {
    date: session.date,
    time: session.time ?? "",
    status: session.status,
    appointmentType: session.appointmentType,
    note: session.note ?? "",
  };
}

/**
 * Dettaglio del check selezionato (A17, A19) in passaggi, uno sotto
 * l'altro: 1) tipo di appuntamento, data, ora, stato e nota, salvati con la
 * stessa Server Action di prima (un cambio di data o ora arriva al cliente
 * con una push); 2) l'evento in Google Calendar, che per l'online crea il
 * Meet (abilitato con il passaggio 1 salvato e l'ora); 3) solo online, il
 * link Meet incollato nell'app. Cambiare il tipo rimette da fare anche il
 * passaggio 2 (l'evento va rifatto). In ambulatorio un link già salvato
 * resta nei dati ma non compare, né qui né al cliente. Con lo stato
 * Completata o Saltata i passaggi 2 e 3 non servono e non compaiono.
 */
export function SessionDetail({
  session,
  client,
}: {
  session: StaffSessionView;
  client: StaffJourneys["client"];
}) {
  const { pushEnabled } = client;
  const ids = useId();
  const hydrated = useHydrated();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  /** Esito dell'ultimo salvataggio in questo pannello (null = nessuno). */
  const [lastSave, setLastSave] = useState<"saved" | "notified" | null>(null);
  const [calendarOpened, setCalendarOpened] = useState(false);
  /** Tipo cambiato in questo pannello: l'evento in calendario va rifatto. */
  const [typeChanged, setTypeChanged] = useState(false);
  const form = useForm<SessionFormValues>({
    resolver: zodResolver(sessionFormSchema, undefined, {
      raw: true,
    }) as unknown as Resolver<SessionFormValues>,
    defaultValues: valuesOf(session),
  });
  const dirty = form.formState.isDirty;
  const status = useWatch({ control: form.control, name: "status" });
  const appointmentType = useWatch({
    control: form.control,
    name: "appointmentType",
  });
  const online = appointmentType === "online";
  const savedTime = form.formState.defaultValues?.time ?? "";
  const name = sessionLabel(session.name);
  // in ambulatorio il link resta nei dati ma non si usa
  const meetingUrl = online ? session.meetingUrl : null;
  const event = staffEvent(session, client, meetingUrl);
  const duration = t.admin.durationValue(event.durationMinutes);

  // passaggi: 1 fatto quando non ci sono modifiche da salvare; 2 quando
  // l'evento è stato aperto (o c'è già un link, quindi è stato creato, se
  // il tipo non è cambiato); 3, solo online, quando il link è salvato
  const step1: StepState = dirty ? "active" : "done";
  const canOpenCalendar = !dirty && savedTime !== "";
  const step2: StepState =
    calendarOpened || (meetingUrl && !typeChanged)
      ? "done"
      : canOpenCalendar
        ? "active"
        : "locked";
  const step3: StepState = meetingUrl
    ? "done"
    : step2 === "done"
      ? "active"
      : "locked";
  const open = status === "todo";
  const steps = online ? [step1, step2, step3] : [step1, step2];
  const doneCount = steps.filter((s) => s === "done").length;
  const ready = doneCount === steps.length;

  const onSubmit = form.handleSubmit((values) => {
    setError(null);
    const before = form.formState.defaultValues;
    startTransition(async () => {
      const result = await updateSessionAction({
        sessionId: session.id,
        ...values,
      });
      if (redirectIfSignedOut(result)) return;
      if (!result.ok) {
        setError(result.error);
        for (const [field, messages] of Object.entries(
          result.fieldErrors ?? {},
        )) {
          form.setError(field as keyof SessionFormValues, {
            message: messages?.[0],
          });
        }
        return;
      }
      // la push parte solo per una sessione da fare con data o ora cambiate
      const notified =
        pushEnabled &&
        values.status === "todo" &&
        (values.date !== before?.date || values.time !== before?.time);
      form.reset(values);
      setLastSave(notified ? "notified" : "saved");
      toast.success(t.admin.saved);
    });
  });

  const restore = () => {
    setError(null);
    startTransition(async () => {
      const result = await restoreSessionDateAction({ sessionId: session.id });
      if (redirectIfSignedOut(result)) return;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      form.reset({ ...form.getValues(), date: session.calculatedDate });
      toast.success(t.admin.restored);
    });
  };

  const openCalendar = () => {
    window.open(
      googleCalendarUrl(event, t.ics.meetLine),
      "_blank",
      "noopener,noreferrer",
    );
    setCalendarOpened(true);
  };

  const detailsChip = dirty ? (
    <StepChip tone="mint">{st.details.unsaved}</StepChip>
  ) : (
    <StepChip tone="wash">
      {lastSave === "notified" ? st.details.notified : st.details.saved}
    </StepChip>
  );

  return (
    <form
      method="post"
      onSubmit={onSubmit}
      noValidate
      aria-labelledby={`${ids}-title`}
      className="flex flex-col gap-4 rounded-[28px] bg-wash p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id={`${ids}-title`} className="text-xl font-bold">
          {st.header(name, formatLongDate(session.date), duration)}
        </h3>
        {open ? (
          <StepChip tone={ready ? "mint" : "muted"}>
            {ready
              ? online
                ? st.ready
                : st.readyInPerson
              : st.progress(doneCount, steps.length)}
          </StepChip>
        ) : (
          <StepChip tone="muted">
            {dirty ? st.details.unsaved : st.details.saved}
          </StepChip>
        )}
      </div>

      <Step n={1} state={step1} title={st.details.title} chip={detailsChip}>
        <Controller
          name="appointmentType"
          control={form.control}
          render={({ field }) => (
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-semibold">
                {st.details.appointmentLabel}
              </span>
              <SegmentedControl
                label={st.details.appointmentLabel}
                value={field.value}
                onChange={(value) => {
                  if (value === field.value) return;
                  field.onChange(value);
                  setCalendarOpened(false);
                  setTypeChanged(true);
                }}
                disabled={isPending}
                options={JOURNEY_APPOINTMENT_TYPES.map((value) => ({
                  value,
                  label: st.details.appointment[value],
                }))}
              />
            </div>
          )}
        />
        <div className="grid gap-4 md:grid-cols-[11rem_9rem_minmax(0,1fr)] md:items-start">
          <div className="flex flex-col gap-2">
            <Controller
              name="date"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`${ids}-date`}>
                    {t.admin.sessionDate}
                  </FieldLabel>
                  <Input
                    {...field}
                    id={`${ids}-date`}
                    type="date"
                    disabled={isPending}
                    aria-invalid={fieldState.invalid}
                    aria-describedby={`${ids}-calculated`}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <p
              id={`${ids}-calculated`}
              className="text-[13px] text-admin-muted"
            >
              {t.admin.calculatedOn(formatLongDate(session.calculatedDate))}
            </p>
            {session.modified ? (
              <Button
                type="button"
                variant="neutral"
                className="w-fit"
                onClick={restore}
                disabled={!hydrated || isPending}
              >
                <RotateCcw aria-hidden="true" />
                {t.admin.restore}
              </Button>
            ) : null}
          </div>
          <Controller
            name="time"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={`${ids}-time`}>
                  {t.admin.sessionTime}{" "}
                  <span className="font-normal text-admin-muted">
                    {t.admin.timeOptional}
                  </span>
                </FieldLabel>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  id={`${ids}-time`}
                  type="time"
                  disabled={isPending}
                  aria-invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            name="status"
            control={form.control}
            render={({ field }) => (
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold">
                  {t.admin.statusLabel}
                </span>
                <SegmentedControl
                  label={t.admin.statusLabel}
                  value={field.value}
                  onChange={field.onChange}
                  disabled={isPending}
                  options={JOURNEY_SESSION_STATUSES.map((value) => ({
                    value,
                    label: t.status[value],
                  }))}
                />
              </div>
            )}
          />
        </div>
        <Controller
          name="note"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${ids}-note`}>
                {t.admin.noteLabel}{" "}
                <span className="font-normal text-admin-muted">
                  {t.admin.noteOptional}
                </span>
              </FieldLabel>
              <textarea
                {...field}
                value={field.value ?? ""}
                id={`${ids}-note`}
                rows={2}
                maxLength={JOURNEY_NOTE_MAX}
                placeholder={t.admin.notePlaceholder}
                disabled={isPending}
                aria-invalid={fieldState.invalid}
                className="w-full rounded-[10px] border border-input bg-card px-3.5 py-2.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-mint disabled:opacity-70 aria-invalid:border-warning-foreground md:text-sm"
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-admin-line pt-4">
          <p className="flex min-w-0 flex-1 basis-64 items-start gap-2 text-[13px] text-admin-muted">
            {pushEnabled ? (
              <BellRing
                aria-hidden="true"
                className="mt-px size-[18px] shrink-0 text-foreground"
              />
            ) : (
              <BellOff
                aria-hidden="true"
                className="mt-px size-[18px] shrink-0 text-foreground"
              />
            )}
            {pushEnabled ? st.details.notify : st.details.noPush}
          </p>
          <Button
            type="submit"
            variant="action"
            disabled={!hydrated || isPending}
          >
            {pushEnabled ? st.details.save : st.details.saveNoPush}
          </Button>
        </div>
        {error ? <FormMessage>{error}</FormMessage> : null}
      </Step>

      {open ? (
        <>
          <Step
            n={2}
            state={step2}
            title={st.calendar.title}
            chip={stateChip(step2)}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="min-w-0 flex-1 basis-64 text-[15px] text-admin-muted">
                {step2 === "done"
                  ? st.calendar.opened
                  : dirty
                    ? st.calendar.needSave
                    : savedTime === ""
                      ? st.calendar.needTime
                      : online
                        ? st.calendar.hint
                        : st.calendar.hintInPerson}
              </p>
              <Button
                type="button"
                variant={step2 === "done" ? "neutral" : "action"}
                onClick={openCalendar}
                disabled={!hydrated || !canOpenCalendar}
              >
                <CalendarPlus aria-hidden="true" />
                {step2 === "done" ? st.calendar.reopen : st.calendar.open}
              </Button>
            </div>
          </Step>
          {online ? (
            <Step
              n={3}
              state={step3}
              title={st.meet.title}
              chip={stateChip(step3)}
            >
              <MeetStepContent
                key={`${session.id}-${meetingUrl}`}
                sessionId={session.id}
                savedUrl={meetingUrl}
                locked={step3 === "locked"}
              />
            </Step>
          ) : null}
        </>
      ) : (
        <p className="rounded-[20px] bg-card px-6 py-5 text-[15px] text-admin-muted">
          {st.closed(t.status[status])}
        </p>
      )}
    </form>
  );
}
