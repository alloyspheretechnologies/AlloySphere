import 'server-only';

/** How much of a document one tool call returns, so a long file never fills the AI's context. */
export const PAGES_PER_READ = 20;
const MAX_CHARS = 40_000;

export interface PdfText {
  total_pages: number;
  pages: { page: number; text: string }[];
  /** Where to continue, or null at the end. */
  next_page: number | null;
}

/** The text of a PDF, page by page. Pictures and charts are not read. Throws when the file is not a readable PDF. */
export async function readPdf(bytes: Uint8Array, fromPage = 1): Promise<PdfText> {
  // Loaded on first use: most calls never open a PDF.
  const { extractText, getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(bytes);
  try {
    const total = pdf.numPages;
    const wanted = Array.from({ length: Math.max(0, Math.min(PAGES_PER_READ, total - fromPage + 1)) }, (_, i) => fromPage + i);
    const pages: PdfText['pages'] = [];
    let used = 0;
    for (const page of wanted) {
      const { text } = await extractText(pdf, { mergePages: true, pages: [page] });
      const clean = text.replace(/[^\S\n]+/g, ' ').trim().slice(0, MAX_CHARS);
      if (pages.length && used + clean.length > MAX_CHARS) break;
      pages.push({ page, text: clean });
      used += clean.length;
    }
    const last = pages.at(-1)?.page ?? total;
    return { total_pages: total, pages, next_page: last < total ? last + 1 : null };
  } finally {
    await pdf.loadingTask.destroy();
  }
}
