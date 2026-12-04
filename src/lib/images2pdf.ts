import { PDFDocument } from 'pdf-lib';

const A4 = { w: 595.28, h: 841.89 };

/** Downscale and re-encode a photo as JPEG so phone pictures stay small on slow networks. */
async function toJpeg(file: File, maxSide = 1800, quality = 0.72): Promise<{ bytes: ArrayBuffer; w: number; h: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob: Blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process image.'))), 'image/jpeg', quality),
  );
  return { bytes: await blob.arrayBuffer(), w, h };
}

/** Turns photos of handwritten or printed pages into one A4 PDF, one photo per page. */
export async function imagesToPdf(files: File[], name: string): Promise<File> {
  const pdf = await PDFDocument.create();
  for (const file of files) {
    const img = await toJpeg(file);
    const embedded = await pdf.embedJpg(img.bytes);
    const landscape = img.w > img.h;
    const pw = landscape ? A4.h : A4.w;
    const ph = landscape ? A4.w : A4.h;
    const page = pdf.addPage([pw, ph]);
    const scale = Math.min((pw - 24) / img.w, (ph - 24) / img.h);
    const dw = img.w * scale;
    const dh = img.h * scale;
    page.drawImage(embedded, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
  }
  const bytes = await pdf.save();
  return new File([bytes], name.replace(/\.[^.]+$/, '') + '.pdf', { type: 'application/pdf' });
}
