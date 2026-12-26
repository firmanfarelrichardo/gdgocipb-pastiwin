import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToBuffer } from '@react-pdf/renderer';
import {
  DEFAULT_DOCX_TEMPLATE_FILE,
  DEFAULT_PDF_TEMPLATE_FILE,
  type AiProposalContent,
} from '@temuinrekan/shared';
import Docxtemplater from 'docxtemplater';
import { PDFParse } from 'pdf-parse';
import PizZip from 'pizzip';
import {
  ProposalPdfDocument,
  type ProposalPdfDocumentProps,
} from '../templates/ProposalPdfDocument.js';
import { AppError } from './errors.js';

export const PDF_MIME_TYPE = 'application/pdf';
export const DOCX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLACEHOLDER_REGEX = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function extractMergedParagraphTexts(xmlContent: string): string[] {
  const paragraphs = xmlContent.match(/<w:p\b[\s\S]*?<\/w:p>/g) ?? [];
  const results: string[] = [];

  for (const para of paragraphs) {
    const textMatches = para.match(/<w:t\b[^>]*>[\s\S]*?<\/w:t>/g) ?? [];
    if (textMatches.length === 0) continue;
    const merged = textMatches
      .map((node) => decodeXmlEntities(node.replace(/<w:t\b[^>]*>/, '').replace(/<\/w:t>$/, '')))
      .join('');
    if (merged) {
      results.push(merged);
    }
  }

  return results;
}

/**
 * Mode 1 (UPLOADED_PDF): Ekstraksi teks PDF deterministik Tier 0 (0 LLM call), maks 2.000 karakter.
 */
export async function extractPdfText(
  buffer: Buffer,
  maxChars: number = 2000,
): Promise<string> {
  if (!buffer || buffer.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Berkas PDF kosong dan tidak dapat dibaca.');
  }

  const header = buffer.subarray(0, 8).toString('latin1');
  if (!header.includes('%PDF')) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Format berkas bukan dokumen PDF yang valid.');
  }

  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const result = await parser.getText();
    const cleaned = (result.text ?? '')
      .replace(/\n*--\s*\d+\s+of\s+\d+\s*--\n*/gi, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return cleaned.slice(0, maxChars);
  } catch {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Berkas PDF rusak, terenkripsi, atau tidak dapat diproses.',
    );
  } finally {
    await parser.destroy().catch(() => {});
  }
}

/**
 * Mode 2 (FILLED_DOCX): Deteksi variabel {{placeholder}} secara aman terhadap pemecahan XML run Word.
 * Mengembalikan daftar nama variabel unik tanpa kurung kurawal (mis. ["nama_mitra", "alamat_mitra"]).
 */
export function extractDocxPlaceholders(buffer: Buffer): string[] {
  if (!buffer || buffer.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Berkas .docx kosong dan tidak dapat dibaca.');
  }

  let zip: PizZip;
  try {
    zip = new PizZip(buffer);
  } catch {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Berkas .docx tidak valid atau korup (gagal membaca arsip OOXML).',
    );
  }

  if (!zip.files['word/document.xml']) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Berkas tidak memiliki struktur word/document.xml yang valid.',
    );
  }

  const found = new Set<string>();
  const xmlPaths = Object.keys(zip.files).filter(
    (filePath) =>
      filePath === 'word/document.xml' ||
      /^word\/header\d+\.xml$/i.test(filePath) ||
      /^word\/footer\d+\.xml$/i.test(filePath),
  );

  for (const xmlPath of xmlPaths) {
    const file = zip.file(xmlPath);
    if (!file) continue;
    const xml = file.asText();
    const paragraphs = extractMergedParagraphTexts(xml);
    for (const text of paragraphs) {
      for (const match of text.matchAll(PLACEHOLDER_REGEX)) {
        const key = match[1]?.trim();
        if (key) {
          found.add(key);
        }
      }
    }
  }

  return Array.from(found);
}

/**
 * Mode 2 (FILLED_DOCX): Merender dokumen .docx baru dengan mengganti seluruh {{placeholder}}
 * menggunakan docxtemplater + pizzip tanpa merusak kop surat/styling asli.
 */
export function renderFilledDocx(
  templateBuffer: Buffer,
  variables: Record<string, string>,
): Buffer {
  let zip: PizZip;
  try {
    zip = new PizZip(templateBuffer);
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', 'Template .docx tidak valid.');
  }

  try {
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      delimiters: { start: '{{', end: '}}' },
      nullGetter: () => '-',
    });

    doc.render(variables);

    const rendered = doc.getZip().generate({
      type: 'nodebuffer',
      compression: 'DEFLATE',
    });

    return Buffer.from(rendered);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Kesalahan render template .docx.';
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Gagal mengisi template .docx: ${detail}`,
    );
  }
}

/**
 * Mode 3 (AI_PDF): Merender Proposal PDF bermerek bisnis dengan @react-pdf/renderer.
 */
export async function renderProposalPdfBuffer(
  props: Omit<ProposalPdfDocumentProps, 'generatedDateLabel'> & {
    generatedDateLabel?: string;
    content: AiProposalContent;
  },
): Promise<Buffer> {
  const generatedDateLabel =
    props.generatedDateLabel ??
    new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

  const element = ProposalPdfDocument({
    sender: props.sender,
    partner: props.partner,
    content: props.content,
    generatedDateLabel,
  });

  const pdfBuffer = await renderToBuffer(element as Parameters<typeof renderToBuffer>[0]);
  return Buffer.from(pdfBuffer);
}

/**
 * Membangun arsip OOXML .docx standar yang valid untuk pengujian maupun pembuatan berkas contoh.
 */
export function createSimpleDocxBuffer(
  lines: Array<{ text: string; bold?: boolean; heading?: boolean }>,
): Buffer {
  const paragraphsXml = lines
    .map((line) => {
      const sizeHalfPt = line.heading ? 28 : 22;
      const boldTag = line.bold || line.heading ? '<w:b/>' : '';
      const colorTag = line.heading ? '<w:color w:val="162A22"/>' : '<w:color w:val="1F2421"/>';
      const spacingAfter = line.heading ? 180 : 120;
      return `<w:p><w:pPr><w:spacing w:after="${spacingAfter}" w:line="276" w:lineRule="auto"/></w:pPr><w:r><w:rPr>${boldTag}${colorTag}<w:sz w:val="${sizeHalfPt}"/><w:szCs w:val="${sizeHalfPt}"/></w:rPr><w:t xml:space="preserve">${escapeXml(line.text)}</w:t></w:r></w:p>`;
    })
    .join('');

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphsXml}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const zip = new PizZip();
  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('_rels/.rels', relsXml);
  zip.file('word/document.xml', documentXml);

  return Buffer.from(zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' }));
}

export function resolveBundledTemplateCandidates(fileName: string): string[] {
  const safeName = path.basename(fileName);
  return [
    path.resolve(__dirname, '../templates', safeName),
    path.resolve(__dirname, '../../src/templates', safeName),
    path.resolve(process.cwd(), 'apps/api/src/templates', safeName),
    path.resolve(process.cwd(), 'src/templates', safeName),
    path.resolve(__dirname, '../../../web/public/templates', safeName),
    path.resolve(process.cwd(), 'apps/web/public/templates', safeName),
  ];
}

export async function loadBundledTemplateFile(fileName: string): Promise<Buffer> {
  const candidates = resolveBundledTemplateCandidates(fileName);
  for (const candidate of candidates) {
    try {
      return await fs.readFile(candidate);
    } catch {
      // Try next candidate path.
    }
  }
  throw new AppError(
    404,
    'NOT_FOUND',
    `Berkas template bawaan ${path.basename(fileName)} tidak ditemukan di server.`,
  );
}

export async function loadDefaultTemplateForMode(
  docType: 'UPLOADED_PDF' | 'FILLED_DOCX',
): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
  const fileName =
    docType === 'FILLED_DOCX' ? DEFAULT_DOCX_TEMPLATE_FILE : DEFAULT_PDF_TEMPLATE_FILE;
  const mimeType = docType === 'FILLED_DOCX' ? DOCX_MIME_TYPE : PDF_MIME_TYPE;
  const buffer = await loadBundledTemplateFile(fileName);
  return { fileName, mimeType, buffer };
}
