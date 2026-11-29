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
}: {
  url: string;
  onError: () => void;
  onPages?: (count: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<PDFViewer | null>(null);
  const zoomRef = useRef<Zoom>({ scale: 1, fit: 1 });
  const callbacks = useRef({ onError, onPages });
  const [loaded, setLoaded] = useState(false);
  const [zoom, setZoom] = useState<Zoom>({ scale: 1, fit: 1 });

  useEffect(() => {
    callbacks.current = { onError, onPages };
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

    /** Scala "a tutta larghezza" senza cambiare quella attuale. */
    const fitScale = () => {
      const page = viewer.getPageView(0);
      if (!page) return viewer.currentScale;
      return (container.clientWidth / page.width) * page.scale;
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
      viewer.currentScaleValue = "page-width";
      labelPages();
    });
    eventBus.on(
      "scalechanging",
      ({ scale, presetValue }: { scale: number; presetValue?: string }) => {
        fitting = presetValue === "page-width";
        const next = { scale, fit: fitting ? scale : fitScale() };
        zoomRef.current = next;
        setZoom(next);
      },
    );

    // Con un'altra larghezza (rotazione, finestra) la pagina torna a tutta
    // larghezza solo se l'utente non l'aveva ingrandita.
    const resize = new ResizeObserver(() => {
      if (pages && fitting) viewer.currentScaleValue = "page-width";
    });
    resize.observe(container);

    /** Scala entro i limiti: non più piccola della larghezza, al massimo PDF_MAX_ZOOM volte. */
    const clampFactor = (factor: number) => {
      const { scale, fit } = zoomRef.current;
      const target = Math.min(
        Math.max(scale * factor, fit),
        fit * PDF_MAX_ZOOM,
      );
      return target / scale;
    };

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
        viewer.updateScale({
          drawingDelay: ZOOM_DRAWING_DELAY,
          scaleFactor: clampFactor(distance / previous),
          origin,
          pan: [dx, dy],
        });
      },
      onPanning: (dx: number, dy: number) => viewer.panBy(dx, dy),
    });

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
    // segue anche i cambi di larghezza
    if (target <= fit * 1.001) viewer.currentScaleValue = "page-width";
    else viewer.currentScale = target;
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
