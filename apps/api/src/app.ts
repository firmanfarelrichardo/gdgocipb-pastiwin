import { SERVICE_NAME, type ApiErrorPayload, type HealthResponse } from '@temuinrekan/shared';
import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { ZodError } from 'zod';
import { AppError } from './lib/errors.js';
import { createAgentsRouter } from './routes/agents.js';
import { createDocumentsRouter } from './routes/documents.js';
import { createLeadsRouter } from './routes/leads.js';
import { createOutreachRouter } from './routes/outreach.js';
import { createProposalsRouter } from './routes/proposals.js';
import { createWorkspaceRouter } from './routes/workspace.js';

export interface CreateAppOptions {
  allowedOrigins: string[];
  mountRoutes?: (app: Express) => void;
  disableDefaultRoutes?: boolean;
}

export function createApp(options: CreateAppOptions): Express {
  const app = express();
  app.set('trust proxy', 1);
  const originSet = new Set(options.allowedOrigins);

  app.use(
    helmet({
      // Allow cross-origin PDF/DOCX embeds and SSE between Vercel web app and API host.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || originSet.has(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Workspace-Id'],
    }),
  );

  app.use(express.json({ limit: '2mb' }));

  app.get('/health', (_req: Request, res: Response<HealthResponse>) => {
    res.status(200).json({
      status: 'ok',
      service: SERVICE_NAME,
      timestamp: new Date().toISOString(),
    });
  });

  if (options.mountRoutes) {
    options.mountRoutes(app);
  }

  if (!options.disableDefaultRoutes) {
    app.use('/api/workspace', createWorkspaceRouter());
    app.use('/api/documents', createDocumentsRouter());
    app.use('/api/agents', createAgentsRouter());
    app.use('/api/leads', createLeadsRouter());
    app.use('/api/proposals', createProposalsRouter());
    app.use('/api/outreach', createOutreachRouter());
  }

  app.use((_req: Request, _res: Response, next: NextFunction) => {
    next(new AppError(404, 'NOT_FOUND', 'Endpoint tidak ditemukan.'));
  });

  app.use(
    (
      err: unknown,
      _req: Request,
      res: Response<ApiErrorPayload>,
      _next: NextFunction,
    ) => {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({
          error: {
            code: err.code,
            message: err.message,
            ...(err.action ? { action: err.action } : {}),
          },
        });
        return;
      }

      if (err instanceof ZodError) {
        const summary = err.issues
          .map((issue) => `${issue.path.join('.') || 'payload'}: ${issue.message}`)
          .join('; ');
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: summary || 'Payload tidak lolos validasi.',
          },
        });
        return;
      }

      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Terjadi kesalahan internal pada server.',
        },
      });
    },
  );

  return app;
}

