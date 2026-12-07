"use client";

import "pdfjs-dist/web/pdf_viewer.css";

// Prima la libreria: pdf_viewer.mjs legge globalThis.pdfjsLib al caricamento
import * as pdfjsLib from "pdfjs-dist";
import {
  EventBus,
  LinkTarget,
  PDFLinkService,
  PDFViewer,
} from "pdfjs-dist/web/pdf_viewer.mjs";
import { ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  PDF_MAX_CANVAS_PIXELS,
  PDF_MAX_ZOOM,
  PDFJS_ASSETS_PATH,
} from "@/lib/constants/domain";
import { copy } from "@/lib/copy/it";

const t = copy.files.viewer;

// Worker servito dal sito (CSP worker-src 'self'), stessa versione di pdfjs-dist.
pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS_ASSETS_PATH}/pdf.worker.min.mjs`;

/**
 * Opzioni di PDF.js:
 * - un solo download completo (niente richieste a intervalli): l'URL
 *   firmato scade dopo 60 secondi, una richiesta successiva fallirebbe;
 * - niente WebAssembly né eval: la CSP non li permette, PDF.js usa i
 *   decodificatori JavaScript di riserva;
 * - cmaps e font standard dal sito, per i PDF senza font incorporati.
 */
const OPTIONS = {
  cMapUrl: `${PDFJS_ASSETS_PATH}/cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${PDFJS_ASSETS_PATH}/standard_fonts/`,
  wasmUrl: `${PDFJS_ASSETS_PATH}/wasm/`,
  iccUrl: `${PDFJS_ASSETS_PATH}/iccs/`,
  useWasm: false,
  isEvalSupported: false,
  disableRange: true,
  disableStream: true,
  disableAutoFetch: true,
};

/** Passi dei pulsanti +/− (fattore di zoom per clic). */
const ZOOM_STEP = 1.25;
/** Ritardo del ridisegno durante il pizzico: intanto la pagina si ingrandisce con i CSS. */
const ZOOM_DRAWING_DELAY = 400;

/**
 * I testi del visualizzatore li mette l'app: questo servizio di traduzione
 * non traduce nulla (le etichette delle pagine le scrive `labelPages`).
 */
const NO_L10N = {
  getLanguage: () => "it",
  getDirection: () => "ltr",
  get: async (_ids: unknown, _args: unknown, fallback?: string) =>
    fallback ?? "",
  translate: async () => {},
  translateOnce: async () => {},
  destroy: async () => {},
  pause: () => {},
  resume: () => {},
} as unknown as ConstructorParameters<typeof PDFViewer>[0]["l10n"];

type Zoom = { scale: number; fit: number };

/**
 * Visualizzatore di PDF.js (lo stesso di Firefox) senza la sua interfaccia:
 * disegna solo le pagine vicine a quelle in vista e le ridisegna a ogni
 * zoom, così il testo resta nitido anche ingrandito. Zoom con due dita
 * (TouchManager di PDF.js), Ctrl/Cmd + rotellina o pizzico del trackpad, e
 * con i pulsanti +/−. I link interni portano alla loro pagina, quelli
 * esterni si aprono in una nuova scheda.
 */
export default function PdfDocument({
  url,
  onError,
  onPages,
  onData,
}: {
  url: string;
  onError: () => void;
  onPages?: (count: number) => void;
  /** Contenuto del PDF già scaricato (per condividerlo: l'URL firmato scade). */
  onData?: (data: Uint8Array) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<PDFViewer | null>(null);
  const zoomRef = useRef<Zoom>({ scale: 1, fit: 1 });
  const callbacks = useRef({ onError, onPages, onData });
  const [loaded, setLoaded] = useState(false);
  const [zoom, setZoom] = useState<Zoom>({ scale: 1, fit: 1 });

  useEffect(() => {
    callbacks.current = { onError, onPages, onData };
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const abort = new AbortController();
    const eventBus = new EventBus();
    const linkService = new PDFLinkService({
      eventBus,
      externalLinkTarget: LinkTarget.BLANK,
      externalLinkRel: "noopener noreferrer",
    });
    const viewer = new PDFViewer({
      container,
      eventBus,
      linkService,
      l10n: NO_L10N,
      removePageBorders: true,
      annotationMode: pdfjsLib.AnnotationMode.ENABLE,
      maxCanvasPixels: PDF_MAX_CANVAS_PIXELS,
      imagesRightClickMinSize: -1,
    });
    linkService.setViewer(viewer);
    viewerRef.current = viewer;
    let pages = 0;
    let fitting = true;
    /** Larghezza della prima pagina a scala 1, letta una volta all'apertura (pixel CSS). */
    let baseWidth = 0;
    /** Larghezza del riquadro dell'ultimo adattamento (le barre di Safari cambiano solo l'altezza). */
    let lastWidth = 0;

    /**
     * Scala "a tutta larghezza" dalle dimensioni del PDF, non dalla pagina
     * mentre si ingrandisce: non può diventare 0, infinita o non numerica
     * (altrimenti zoom e pulsanti restavano bloccati).
     */
    const fitScale = () => {
      const fit = baseWidth ? container.clientWidth / baseWidth : NaN;
      return Number.isFinite(fit) && fit > 0 ? fit : viewer.currentScale;
    };

    const fitWidth = () => {
      lastWidth = container.clientWidth;
      viewer.currentScaleValue = "page-width";
    };

    const labelPages = () => {
      for (const page of container.querySelectorAll<HTMLElement>(
        ".page[data-page-number]",
      )) {
        page.setAttribute(
          "aria-label",
          t.pageLabel(Number(page.dataset.pageNumber), pages),
        );
      }
    };

    eventBus.on("pagesinit", () => {
      // in pixel CSS a scala 1 (le unità di PDF.js, non i punti del PDF)
      const page = viewer.getPageView(0);
      if (page?.width && page.scale) baseWidth = page.width / page.scale;
      fitWidth();
      labelPages();
    });
    eventBus.on(
      "scalechanging",
      ({ scale, presetValue }: { scale: number; presetValue?: string }) => {
        fitting = presetValue === "page-width";
        const next = { scale, fit: fitting ? scale : fitScale() };
        if (!Number.isFinite(next.scale) || !Number.isFinite(next.fit)) {
          fitWidth();
          return;
        }
        zoomRef.current = next;
        setZoom(next);
      },
    );

    // Con un'altra larghezza (rotazione, finestra) la pagina torna a tutta
    // larghezza solo se l'utente non l'aveva ingrandita.
    const resize = new ResizeObserver(() => {
      if (pages && fitting && container.clientWidth !== lastWidth) fitWidth();
    });
    resize.observe(container);

    /**
     * Scala entro i limiti: non più piccola della larghezza, al massimo
     * PDF_MAX_ZOOM volte. 1 (nessun cambio) se i valori non sono validi.
     */
    const clampFactor = (factor: number) => {
      const { scale, fit } = zoomRef.current;
      const target = Math.min(
        Math.max(scale * factor, fit),
        fit * PDF_MAX_ZOOM,
      );
      const result = target / scale;
      return Number.isFinite(result) && result > 0 ? result : 1;
    };

    // PDF.js arrotonda la scala al centesimo: i piccoli passi del pizzico
    // si accumulano finché cambiano davvero la scala (come nel visualizzatore
    // di Firefox), altrimenti andrebbero persi
    let pinchFactor = 1;
    new pdfjsLib.TouchManager({
      container,
      signal: abort.signal,
      isPinchingDisabled: () => !pages,
      onPinching: (
        origin: [number, number],
        previous: number,
        distance: number,
        dx: number,
        dy: number,
      ) => {
        pinchFactor *= distance / previous;
        const factor = clampFactor(pinchFactor);
        const { scale } = zoomRef.current;
        if (Math.round(scale * factor * 100) === Math.round(scale * 100)) {
          if (dx || dy) viewer.panBy(dx, dy);
          return;
        }
        pinchFactor = 1;
        viewer.updateScale({
          drawingDelay: ZOOM_DRAWING_DELAY,
          scaleFactor: factor,
          origin,
          pan: [dx, dy],
        });
      },
      onPinchEnd: () => {
        pinchFactor = 1;
      },
      onPanning: (dx: number, dy: number) => viewer.panBy(dx, dy),
    });

    // Safari su iPhone: il pizzico sul documento non deve ingrandire tutta
    // la pagina (eventi gesture solo di WebKit)
    for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
      container.addEventListener(type, (event) => event.preventDefault(), {
        passive: false,
        signal: abort.signal,
      });
    }

    // Ctrl/Cmd + rotellina e pizzico del trackpad (che arriva come ctrl + rotellina)
    container.addEventListener(
      "wheel",
      (event) => {
        if (!pages || !(event.ctrlKey || event.metaKey)) return;
        event.preventDefault();
        viewer.updateScale({
          drawingDelay: ZOOM_DRAWING_DELAY,
          scaleFactor: clampFactor(Math.exp(-event.deltaY / 100)),
          origin: [event.clientX, event.clientY],
        });
      },
      { passive: false, signal: abort.signal },
    );

    const task = pdfjsLib.getDocument({ url, ...OPTIONS });
    task.promise.then(
      (document) => {
        if (abort.signal.aborted) return;
        pages = document.numPages;
        viewer.setDocument(document);
        linkService.setDocument(document);
        setLoaded(true);
        callbacks.current.onPages?.(pages);
        if (callbacks.current.onData) {
          document.getData().then(
            (data) => {
              if (!abort.signal.aborted) callbacks.current.onData?.(data);
            },
            () => {},
          );
        }
      },
      () => {
        if (!abort.signal.aborted) callbacks.current.onError();
      },
    );

    return () => {
      abort.abort();
      resize.disconnect();
      viewerRef.current = null;
      viewer.cleanup();
      void task.destroy();
    };
  }, [url]);

  const zoomBy = (factor: number) => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const { scale, fit } = zoomRef.current;
    const target = Math.min(Math.max(scale * factor, fit), fit * PDF_MAX_ZOOM);
    // a tutta larghezza si torna con il valore predefinito di PDF.js, così
    // segue anche i cambi di larghezza; con valori non validi si riparte da lì
    if (!Number.isFinite(target) || target <= fit * 1.001) {
      viewer.currentScaleValue = "page-width";
    } else {
      viewer.currentScale = target;
    }
  };

  const percent = Math.round((zoom.scale / zoom.fit) * 100);
  const atFit = percent <= 100;
  const atMax = percent >= PDF_MAX_ZOOM * 100;

  return (
    <div className="relative h-[calc(100dvh-9rem)] min-h-80 overflow-hidden rounded-[20px] border bg-muted">
      <div
        ref={containerRef}
        className="absolute inset-0 touch-pan-x touch-pan-y overflow-auto overscroll-contain [&_.page]:overflow-hidden [&_.page]:rounded-xl [&_.page]:shadow-[0_0_0_1px_var(--border)]"
      >
        <div className="pdfViewer" />
      </div>
      {loaded ? (
        <div
          role="group"
          aria-label={t.zoom}
          className="absolute right-3 bottom-3 flex items-center gap-1 rounded-full border bg-card p-1 shadow-sm"
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full"
            onClick={() => zoomBy(1 / ZOOM_STEP)}
            disabled={atFit}
            aria-label={t.zoomOut}
          >
            <ZoomOut aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-w-16 rounded-full px-2 tabular-nums"
            onClick={() => zoomBy(0)}
            disabled={atFit}
          >
            {t.zoomPercent(percent)}
            <span className="sr-only">{t.zoomReset}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full"
            onClick={() => zoomBy(ZOOM_STEP)}
            disabled={atMax}
            aria-label={t.zoomIn}
          >
            <ZoomIn aria-hidden="true" />
          </Button>
        </div>
      ) : (
        <p
          role="status"
          className="absolute inset-x-0 top-0 px-4 py-10 text-center text-sm text-muted-foreground"
        >
          {t.loading}
        </p>
      )}
    </div>
  );
}
