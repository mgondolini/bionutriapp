"use client";

import { RefreshCw } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { ROUTES } from "@/lib/constants/domain";
import { copy } from "@/lib/copy/it";
import {
  PULL_REFRESH_SLOP,
  PULL_REFRESH_THRESHOLD,
  pullOffset,
  shouldRefresh,
} from "@/lib/pwa/pull-to-refresh";
import { cn } from "@/lib/utils";

import { usePwa } from "./pwa-provider";

const t = copy.pullToRefresh;

/** Diametro dell'indicatore (px): parte nascosto sopra lo schermo. */
const INDICATOR_SIZE = 40;

/** Il gesto non parte da campi, finestre aperte o zone che lo escludono. */
function blockedTarget(target: EventTarget | null): boolean {
  if (document.querySelector('[role="dialog"], [role="alertdialog"]')) {
    return true;
  }
  if (!(target instanceof Element)) return false;
  if (
    target.closest(
      'input, textarea, select, [contenteditable="true"], [data-no-pull-refresh]',
    )
  ) {
    return true;
  }
  // un riquadro interno già scorso verso il basso scorre lui, non la pagina
  for (let el: Element | null = target; el; el = el.parentElement) {
    if (el.scrollTop > 0) return true;
  }
  return false;
}

/**
 * "Trascina giù per aggiornare" nell'app installata: iOS non offre il gesto
 * nelle PWA aperte dalla schermata Home (Safari sì, quindi nel browser resta
 * quello nativo). Dalla cima della pagina, oltre la soglia, il rilascio
 * richiede di nuovo i dati al server (`router.refresh`, senza ricaricare
 * l'app). Escluso il visualizzatore dei PDF, dove le dita servono allo zoom.
 */
export function PullToRefresh() {
  const { device } = usePwa();
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<"idle" | "refreshing" | "done">("idle");
  const indicatorRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<SVGSVGElement>(null);

  const enabled =
    device?.installed === true &&
    !pathname.startsWith(`${ROUTES.client.home}/file/`);

  useEffect(() => {
    if (!enabled) return;
    let startX = 0;
    let startY = 0;
    let tracking = false;
    let active = false;
    let offset = 0;

    const paint = (value: number, animate: boolean) => {
      const indicator = indicatorRef.current;
      const icon = iconRef.current;
      if (!indicator || !icon) return;
      indicator.style.transition = animate
        ? "transform 200ms, opacity 200ms"
        : "";
      indicator.style.transform = `translate(-50%, ${value - INDICATOR_SIZE}px)`;
      indicator.style.opacity = String(
        Math.min(1, value / PULL_REFRESH_THRESHOLD),
      );
      icon.style.transform = `rotate(${value * 4}deg)`;
    };

    const reset = () => {
      tracking = false;
      active = false;
      offset = 0;
    };

    const onStart = (event: TouchEvent) => {
      reset();
      if (event.touches.length !== 1 || window.scrollY > 0) return;
      if (blockedTarget(event.target)) return;
      const touch = event.touches[0]!;
      startX = touch.clientX;
      startY = touch.clientY;
      tracking = true;
    };

    const onMove = (event: TouchEvent) => {
      if (!tracking) return;
      if (event.touches.length !== 1) {
        if (active) paint(0, true);
        reset();
        return;
      }
      const touch = event.touches[0]!;
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (!active) {
        // verso l'alto o di lato è uno scorrimento normale
        if (dy < -PULL_REFRESH_SLOP || Math.abs(dx) > Math.abs(dy)) {
          if (Math.abs(dx) > PULL_REFRESH_SLOP || dy < -PULL_REFRESH_SLOP) {
            reset();
          }
          return;
        }
        if (dy <= PULL_REFRESH_SLOP) return;
        if (window.scrollY > 0) {
          reset();
          return;
        }
        active = true;
      }
      // niente rimbalzo della pagina mentre l'indicatore segue il dito
      if (event.cancelable) event.preventDefault();
      offset = pullOffset(dy);
      paint(offset, false);
    };

    const onEnd = (event: TouchEvent) => {
      if (!active) {
        reset();
        return;
      }
      const refresh = event.type === "touchend" && shouldRefresh(offset);
      reset();
      if (!refresh) {
        paint(0, true);
        return;
      }
      paint(PULL_REFRESH_THRESHOLD, true);
      setStatus("refreshing");
      startTransition(() => router.refresh());
    };

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd);
    document.addEventListener("touchcancel", onEnd);
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
    };
  }, [enabled, router]);

  // dati arrivati: l'indicatore risale e il lettore di schermo lo annuncia
  useEffect(() => {
    if (status !== "refreshing" || isPending) return;
    const indicator = indicatorRef.current;
    if (indicator) {
      indicator.style.transition = "transform 200ms, opacity 200ms";
      indicator.style.transform = `translate(-50%, ${-INDICATOR_SIZE}px)`;
      indicator.style.opacity = "0";
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fine della transizione di router.refresh
    setStatus("done");
    const timer = window.setTimeout(() => setStatus("idle"), 2000);
    return () => window.clearTimeout(timer);
  }, [status, isPending]);

  if (!enabled) return null;

  return (
    <>
      <div
        ref={indicatorRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-[calc(env(safe-area-inset-top)+8px)] left-1/2 z-50 flex size-10 items-center justify-center rounded-full border border-border bg-card text-primary-ink shadow-md"
        style={{
          transform: `translate(-50%, ${-INDICATOR_SIZE}px)`,
          opacity: 0,
        }}
      >
        <RefreshCw
          ref={iconRef}
          className={cn(
            "size-5",
            status === "refreshing" &&
              "animate-spin motion-reduce:animate-none",
          )}
        />
      </div>
      <p role="status" className="sr-only">
        {status === "refreshing"
          ? t.refreshing
          : status === "done"
            ? t.done
            : null}
      </p>
    </>
  );
}
