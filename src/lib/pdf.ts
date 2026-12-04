import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy } from 'pdfjs-dist';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export type { PDFDocumentProxy };

/** Width of every page in annotation units. Heights scale with the page's aspect ratio. */
export const PAGE_UNITS = 1000;

export async function loadPdf(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  return pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
}

export async function countPages(file: File): Promise<number> {
  const doc = await loadPdf(await file.arrayBuffer());
  const n = doc.numPages;
  void doc.destroy();
  return n;
}
