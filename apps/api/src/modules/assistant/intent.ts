import { z } from 'zod';

export const timezoneSchema = z
  .string()
  .min(1)
  .max(100)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, 'Use a valid IANA timezone');
export const questionSchema = z
  .object({ question: z.string().trim().min(1).max(2000), timezone: timezoneSchema.default('UTC') })
  .strict();
export const intentShape = z
  .object({
    operation: z.enum([
      'statistics',
      'slowest',
      'failures',
      'incidents',
      'recent_activity',
      'latency_trend',
      'payload_summary',
    ]),
    from: z.iso.datetime({ offset: true }).nullable(),
    to: z.iso.datetime({ offset: true }).nullable(),
    relativePeriod: z.enum(['today', 'last24h', 'this_week']).nullable(),
    timezone: timezoneSchema,
    limit: z.number().int().min(1).max(100),
    success: z.boolean().nullable(),
  })
  .strict();
export type Intent = z.infer<typeof intentShape>;
export function needsDateClarification(question: string) {
  return /\b(?:last|next)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\brecently\b|a while/i.test(
    question,
  );
}
function localDate(stamp: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(stamp);
  return ['year', 'month', 'day'].map((key) => parts.find((p) => p.type === key)!.value).join('-');
}
export function startOfZonedDate(date: string, timezone: string) {
  const midpoint = Date.parse(date + 'T00:00:00Z');
  let left = midpoint - 36 * 3_600_000,
    right = midpoint + 36 * 3_600_000;
  while (left < right) {
    const middle = Math.floor((left + right) / 2);
    if (localDate(new Date(middle), timezone) < date) left = middle + 1;
    else right = middle;
  }
  return new Date(left);
}
export function resolveIntent(raw: unknown, timezone: string, now = new Date()) {
  const intent = intentShape.parse(raw);
  if (intent.timezone !== timezone) throw new Error('Intent timezone mismatch');
  if (
    (intent.from === null) !== (intent.to === null) ||
    (intent.from !== null && intent.relativePeriod !== null)
  )
    throw new Error('Ambiguous intent range');
  let from: Date, to: Date;
  if (intent.from && intent.to) {
    from = new Date(intent.from);
    to = new Date(intent.to);
  } else {
    to = now;
    if (intent.relativePeriod === 'today' || intent.relativePeriod === 'this_week') {
      let date = localDate(now, timezone);
      if (intent.relativePeriod === 'this_week') {
        const calendar = new Date(date + 'T00:00:00Z');
        calendar.setUTCDate(calendar.getUTCDate() - ((calendar.getUTCDay() + 6) % 7));
        date = calendar.toISOString().slice(0, 10);
      }
      from = startOfZonedDate(date, timezone);
    } else from = new Date(to.getTime() - 86_400_000);
  }
  const span = to.getTime() - from.getTime();
  if (!Number.isFinite(span) || span <= 0 || span > 30 * 86_400_000)
    throw new Error('Range must be ordered and at most thirty days');
  return { ...intent, from, to };
}
export type ResolvedIntent = ReturnType<typeof resolveIntent>;
export function deterministicIntent(question: string, timezone: string): Intent {
  const q = question.toLowerCase();
  const operation = /payload|content|structure/.test(q)
    ? 'payload_summary'
    : /incident|spike/.test(q)
      ? 'incidents'
      : /fail|error|unsuccessful/.test(q)
        ? 'failures'
        : /trend/.test(q)
          ? 'latency_trend'
          : /slowest|slow requests|slow checks/.test(q)
            ? 'slowest'
            : /recent|latest/.test(q)
              ? 'recent_activity'
              : 'statistics';
  return {
    operation,
    from: null,
    to: null,
    relativePeriod: /this week/.test(q) ? 'this_week' : /today/.test(q) ? 'today' : 'last24h',
    timezone,
    limit: 20,
    success: null,
  };
}
