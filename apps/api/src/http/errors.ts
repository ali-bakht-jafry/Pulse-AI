import type { ErrorRequestHandler, Request, Response } from 'express';

export function sendError(response: Response, status: number, code: string, message: string) {
  return response.status(status).json({
    error: { code, message, requestId: String(response.getHeader('X-Request-Id') ?? '') },
  });
}

export function notFound(_request: Request, response: Response) {
  sendError(response, 404, 'NOT_FOUND', 'Resource not found');
}

export const errorHandler: ErrorRequestHandler = (error: unknown, request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  const type =
    typeof error === 'object' && error !== null && 'type' in error ? error.type : undefined;
  if (type === 'entity.too.large') {
    sendError(response, 413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds the allowed size');
  } else if (type === 'entity.parse.failed') {
    sendError(response, 400, 'INVALID_JSON', 'Request body must contain valid JSON');
  } else {
    request.log.error({ code: 'INTERNAL_ERROR' }, 'Request failed');
    sendError(response, 500, 'INTERNAL_ERROR', 'An unexpected error occurred');
  }
};
