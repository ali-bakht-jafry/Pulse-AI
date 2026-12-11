import type { Prisma } from '../../generated/prisma/client.js';

export const TARGET = 'https://httpbin.org/anything';
export const MAX_RESPONSE_BYTES = 256 * 1024;
export type Payload = { id: string; timestamp: string; sample: number; tags: string[] };
export type Observation = {
  requestedAt: Date;
  completedAt: Date;
  latencyMs: number;
  statusCode: number | null;
  success: boolean;
  requestPayload: Payload;
  bodyKind: 'json' | 'text' | 'empty';
  responseBody: Prisma.InputJsonValue | null;
  contentType: string | null;
  responseBytes: number | null;
  bodyTruncated: boolean;
  errorCode: string | null;
  errorMessage: string | null;
};
export type Claim = { id: string; leaseToken: string };
export type ClaimResult =
  | { state: 'claimed'; claim: Claim }
  | { state: 'busy' | 'duplicate' | 'uncertain'; runId?: string };
export interface MonitoringRepository {
  claim(): Promise<ClaimResult>;
  complete(claim: Claim, observation: Observation): Promise<string | null>;
}
