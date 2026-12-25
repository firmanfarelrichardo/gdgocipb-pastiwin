import { randomBytes } from 'node:crypto';
import path from 'node:path';
import {
  MAX_UPLOAD_FILE_SIZE_BYTES,
  UploadDocumentResponseSchema,
  type UploadedDocType,
} from '@temuinrekan/shared';
import { Router, type NextFunction, type Request, type Response } from 'express';
import multer, { MulterError } from 'multer';
import { requireSupabaseAdmin } from '../config/supabase.js';
import {
  DOCX_MIME_TYPE,
  PDF_MIME_TYPE,
  extractDocxPlaceholders,
  extractPdfText,
} from '../lib/docProcessor.js';
import { AppError } from '../lib/errors.js';
import {
  createWorkspaceMiddleware,
  lookupWorkspaceInSupabase,
  type WorkspaceLookupFn,
} from '../middleware/workspace.js';

export interface DocumentsRouteDeps {
  lookupWorkspace: WorkspaceLookupFn;
  uploadToStorage: (input: {
    storagePath: string;
    buffer: Buffer;
    contentType: string;
  }) => Promise<string>;
  insertUploadedDocument: (record: {
    id: string;
    workspace_id: string;
    file_name: string;
    doc_type: UploadedDocType;
    storage_path: string;
    file_url: string;
    detected_placeholders_json: string[];
    extracted_text: string | null;
  }) => Promise<void>;
  extractPdf: typeof extractPdfText;
  extractPlaceholders: typeof extractDocxPlaceholders;
}

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_FILE_SIZE_BYTES,
    files: 1,
  },
});

function detectUploadedDocType(
  fileName: string,
  mimeType: string,
): { docType: UploadedDocType; ext: 'pdf' | 'docx'; normalizedMime: string } | null {
  const ext = path.extname(fileName).toLowerCase();
  const mime = mimeType.toLowerCase();

  if (ext === '.pdf' && (mime === PDF_MIME_TYPE || mime === 'application/octet-stream')) {
    return { docType: 'UPLOADED_PDF', ext: 'pdf', normalizedMime: PDF_MIME_TYPE };
  }

  if (
    ext === '.docx' &&
    (mime === DOCX_MIME_TYPE ||
      mime === 'application/zip' ||
      mime === 'application/octet-stream')
  ) {
    return { docType: 'FILLED_DOCX', ext: 'docx', normalizedMime: DOCX_MIME_TYPE };
  }

  return null;
}

function createSupabaseDocumentsDeps(): DocumentsRouteDeps {
  return {
    lookupWorkspace: lookupWorkspaceInSupabase,
    async uploadToStorage({ storagePath, buffer, contentType }) {
      const supabase = requireSupabaseAdmin();
      const uploadRes = await supabase.storage
        .from('uploaded-templates')
        .upload(storagePath, buffer, { contentType, upsert: true });

      if (uploadRes.error) {
        throw new AppError(
          500,
          'INTERNAL_ERROR',
          `Gagal mengunggah berkas ke Supabase Storage: ${uploadRes.error.message}`,
        );
      }

      // Gunakan skema storage:// internal agar GET /api/proposals/:id/file membuat signed URL aman.
      return `storage://uploaded-templates/${storagePath}`;
    },
    async insertUploadedDocument(record) {
      const supabase = requireSupabaseAdmin();
      const { error } = await supabase.from('uploaded_documents').insert(record);
      if (error) {
        throw new AppError(
          500,
          'INTERNAL_ERROR',
          `Gagal mencatat metadata berkas unggahan: ${error.message}`,
        );
      }
    },
    extractPdf: extractPdfText,
    extractPlaceholders: extractDocxPlaceholders,
  };
}

function handleSingleFileUpload(req: Request, res: Response, next: NextFunction): void {
  uploadMiddleware.single('file')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(
          new AppError(
            400,
            'VALIDATION_ERROR',
            'Ukuran berkas melebihi batas maksimal 5 MB.',
          ),
        );
        return;
      }
      next(new AppError(400, 'VALIDATION_ERROR', `Gagal membaca unggahan: ${err.message}`));
      return;
    }
    next(err);
  });
}

export function createDocumentsRouter(customDeps?: Partial<DocumentsRouteDeps>): Router {
  const deps: DocumentsRouteDeps = {
    ...createSupabaseDocumentsDeps(),
    ...customDeps,
  };

  const router = Router();
  const requireWs = createWorkspaceMiddleware({
    allowQueryParam: false,
    lookupWorkspace: deps.lookupWorkspace,
  });

  router.post('/upload', requireWs, handleSingleFileUpload, async (req, res, next) => {
    try {
      const file = req.file;
      if (!file) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Berkas dokumen wajib diunggah pada field multipart "file".',
        );
      }

      const detected = detectUploadedDocType(file.originalname, file.mimetype);
      if (!detected) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Format berkas tidak didukung. Unggah dokumen .pdf atau .docx (maks. 5 MB).',
        );
      }

      if (file.size > MAX_UPLOAD_FILE_SIZE_BYTES) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Ukuran berkas melebihi batas maksimal 5 MB.',
        );
      }

      const workspaceId = req.workspaceId!;
      const uploadedDocId = `doc_${randomBytes(4).toString('hex')}`;
      const safeFileName = path.basename(file.originalname).replace(/[^\w.\- ()]/g, '_');
      const storagePath = `${workspaceId}/${uploadedDocId}.${detected.ext}`;

      let detectedPlaceholders: string[] = [];
      let extractedText: string | null = null;

      if (detected.docType === 'UPLOADED_PDF') {
        extractedText = await deps.extractPdf(file.buffer, 2000);
      } else {
        detectedPlaceholders = deps.extractPlaceholders(file.buffer);
      }

      const fileUrl = await deps.uploadToStorage({
        storagePath,
        buffer: file.buffer,
        contentType: detected.normalizedMime,
      });

      await deps.insertUploadedDocument({
        id: uploadedDocId,
        workspace_id: workspaceId,
        file_name: safeFileName,
        doc_type: detected.docType,
        storage_path: storagePath,
        file_url: fileUrl,
        detected_placeholders_json: detectedPlaceholders,
        extracted_text: extractedText,
      });

      const responsePayload = UploadDocumentResponseSchema.parse({
        uploadedDocId,
        fileName: safeFileName,
        docType: detected.docType,
        detectedPlaceholders,
        fileUrl,
      });

      res.status(201).json(responsePayload);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
