import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  groupPdfItemsIntoRows,
  type PdfPageLines,
  type PdfTextItemInput,
} from './dataImportPdfParser.ts';

let workerConfigured = false;

function ensurePdfWorker() {
  if (!workerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

export async function readPdfToPages(buffer: ArrayBuffer): Promise<PdfPageLines[]> {
  ensurePdfWorker();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    verbosity: 0,
  });
  const pdfDoc = await loadingTask.promise;

  try {
    const pages: PdfPageLines[] = [];
    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const items: PdfTextItemInput[] = [];

      for (const rawItem of textContent.items) {
        if (
          rawItem &&
          typeof rawItem === 'object' &&
          'str' in rawItem &&
          typeof rawItem.str === 'string' &&
          'transform' in rawItem &&
          Array.isArray(rawItem.transform)
        ) {
          if (rawItem.str.trim().length === 0) continue;
          items.push({
            x: Number(rawItem.transform[4] ?? 0),
            y: Number(rawItem.transform[5] ?? 0),
            width: 'width' in rawItem && typeof rawItem.width === 'number' ? rawItem.width : undefined,
            str: rawItem.str,
          });
        }
      }

      pages.push({
        pageNumber: pageNum,
        rows: groupPdfItemsIntoRows(items),
      });
    }
    return pages;
  } finally {
    await loadingTask.destroy();
  }
}
