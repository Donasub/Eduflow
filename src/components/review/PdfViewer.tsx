import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import type { PDFDocumentProxy } from '../../lib/pdf';
import { PAGE_UNITS } from '../../lib/pdf';

export interface PageSize {
  width: number; // PDF points at scale 1
  height: number;
}

export async function readPageSizes(doc: PDFDocumentProxy): Promise<PageSize[]> {
  const sizes: PageSize[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    sizes.push({ width: vp.width, height: vp.height });
  }
  return sizes;
}

/** Renders one page into a canvas once it scrolls near the viewport. */
const PdfCanvas = memo(function PdfCanvas({ doc, pageNumber, cssWidth, size }: { doc: PDFDocumentProxy; pageNumber: number; cssWidth: number; size: PageSize }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), { rootMargin: '800px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || cssWidth <= 0) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    const timer = setTimeout(async () => {
      const page = await doc.getPage(pageNumber);
      if (cancelled) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = (cssWidth / size.width) * dpr;
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      if (!canvas) return;
      // Render offscreen first so the old image stays until the new one is ready (no flicker on zoom).
      const off = document.createElement('canvas');
      off.width = Math.floor(viewport.width);
      off.height = Math.floor(viewport.height);
      const ctx = off.getContext('2d')!;
      task = page.render({ canvas: off, canvasContext: ctx, viewport });
      try {
        await task.promise;
        if (cancelled) return;
        canvas.width = off.width;
        canvas.height = off.height;
        canvas.getContext('2d')!.drawImage(off, 0, 0);
        setRendered(true);
      } catch {
        /* render cancelled */
      }
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      task?.cancel();
    };
  }, [visible, cssWidth, doc, pageNumber, size.width]);

  return (
    <div ref={wrapRef} className="absolute inset-0">
      {!rendered && <div className="absolute inset-0 animate-pulse bg-stone-100" />}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
});

export function PdfViewer({
  doc,
  sizes,
  zoom,
  renderOverlay,
}: {
  doc: PDFDocumentProxy;
  sizes: PageSize[];
  zoom: number;
  renderOverlay: (page: number, unitsHeight: number) => ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setContainerWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const base = Math.min(containerWidth - 24, 900);
  const cssWidth = Math.max(240, Math.round(base * zoom));

  return (
    <div ref={containerRef} className="w-full">
      {containerWidth > 0 && (
        <div className="flex flex-col items-center gap-5 py-5" style={{ minWidth: cssWidth + 24 }}>
          {sizes.map((size, i) => {
            const cssHeight = (cssWidth * size.height) / size.width;
            return (
              <div key={i} data-page={i + 1} className="relative shrink-0 bg-white shadow-[0_2px_12px_rgba(20,32,27,0.12)] ring-1 ring-black/5" style={{ width: cssWidth, height: cssHeight }}>
                <PdfCanvas doc={doc} pageNumber={i + 1} cssWidth={cssWidth} size={size} />
                {renderOverlay(i + 1, (PAGE_UNITS * size.height) / size.width)}
                <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[11px] text-ink-soft">{i + 1}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
