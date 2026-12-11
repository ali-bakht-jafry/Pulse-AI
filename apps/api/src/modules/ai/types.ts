export type Purpose = 'intent' | 'answer' | 'incident' | 'payload';
export type Message = { role: 'system' | 'user'; content: string };
export type Tokens = {
  input: number | null;
  output: number | null;
  reasoning?: number;
  cached?: number;
};
export type ProviderResult = { text: string; tokens: Tokens };
export type ProviderInput = {
  messages: Message[];
  schema?: Record<string, unknown>;
  signal?: AbortSignal;
};
export interface Provider {
  complete(input: ProviderInput): Promise<ProviderResult>;
  stream(input: ProviderInput, delta: (text: string) => void): Promise<ProviderResult>;
}
export type AiResult =
  | { ok: true; text: string; callId: string; tokens: Tokens }
  | {
      ok: false;
      reason: 'unconfigured' | 'quota' | 'database' | 'prompt_limit' | 'provider' | 'aborted';
    };
