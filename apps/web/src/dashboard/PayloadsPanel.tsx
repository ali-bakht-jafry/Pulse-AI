import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Braces, Sparkles } from 'lucide-react';
import { UsagePanel } from './UsagePanel';
import './insights.css';

const factsSchema = z.object({
  range: z.object({ from: z.iso.datetime(), to: z.iso.datetime() }),
  totalMatched: z.number(),
  sampled: z.number(),
  sampleLimit: z.number(),
  categories: z.record(z.string(), z.number()),
  commonFields: z.array(z.object({ name: z.string(), count: z.number() })),
  echoMatches: z.number(),
  echoMismatches: z.number(),
  echoUnknown: z.number(),
  truncated: z.number(),
  analysisLimited: z.number(),
  knownBytes: z.number(),
  unknownBytes: z.number(),
  averageKnownBytes: z.number().nullable(),
});
const summarySchema = z.object({
  summary: z.string(),
  mode: z.enum(['ai', 'cache', 'fallback']),
  reason: z.string().nullable(),
  facts: factsSchema,
});
type Summary = z.infer<typeof summarySchema>;
export default function PayloadsPanel() {
  const [days, setDays] = useState('1'),
    [summary, setSummary] = useState<Summary | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<string | null>(null);
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['payloads', days],
    queryFn: async ({ signal }) => {
      const to = new Date(Math.floor(Date.now() / 60_000) * 60_000),
        from = new Date(to.getTime() - Number(days) * 86_400_000),
        params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
      const response = await fetch('/api/payloads?' + params, { signal });
      if (!response.ok) throw Error('Payload patterns are unavailable.');
      return factsSchema.parse((await response.json()).data);
    },
    refetchInterval: 60_000,
  });
  const facts = query.data;
  const stale = !!summary && !!facts && JSON.stringify(summary.facts) !== JSON.stringify(facts);
  async function summarize() {
    if (!facts || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/ai/payload-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(facts.range),
      });
      if (!response.ok)
        throw Error(
          response.status === 429
            ? 'Too many summary requests. Try again shortly.'
            : 'The summary is unavailable. Your measured patterns remain available.',
        );
      setSummary(summarySchema.parse((await response.json()).data));
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The summary is unavailable.');
    } finally {
      setBusy(false);
      void client.invalidateQueries({ queryKey: ['ai-usage'] });
    }
  }
  return (
    <div className="ai-grid">
      <section className="panel payloads-panel" aria-labelledby="payloads-heading">
        <div className="panel-heading">
          <div>
            <h2 id="payloads-heading">Understand what comes back.</h2>
            <p>Response structure patterns from your stored monitoring data.</p>
          </div>
          <Braces size={23} aria-hidden="true" />
        </div>
        <div className="insight-controls">
          <label>
            Payload time range
            <select
              value={days}
              disabled={busy}
              onChange={(e) => {
                setDays(e.target.value);
                setSummary(null);
                setError(null);
              }}
            >
              <option value="1">Last 24 hours</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
            </select>
          </label>
          <button
            className="button"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Refresh patterns
          </button>
        </div>
        {query.isPending ? (
          <div className="panel-state" role="status">
            Analyzing stored response structures...
          </div>
        ) : query.isError ? (
          <div className="panel-state" role="alert">
            Payload patterns are unavailable.{' '}
            <button className="button" onClick={() => void query.refetch()}>
              Retry patterns
            </button>
          </div>
        ) : (
          facts && (
            <div className="payload-content">
              <p className="sample-note">
                Latest <strong>{facts.sampled}</strong> of <strong>{facts.totalMatched}</strong>{' '}
                matching responses · sample limit {facts.sampleLimit}. Patterns describe this sample
                only.
              </p>
              {!facts.sampled ? (
                <div className="panel-state">
                  <Braces size={30} aria-hidden="true" />
                  <h3>No payloads in this range</h3>
                  <p>Patterns appear after monitoring responses are saved.</p>
                </div>
              ) : (
                <>
                  <div className="payload-categories">
                    {Object.entries(facts.categories).map(([category, count]) => (
                      <article key={category}>
                        <span>{category.replaceAll('-', ' ')}</span>
                        <strong>{count}</strong>
                        <small>sampled responses</small>
                      </article>
                    ))}
                  </div>
                  <dl className="payload-facts">
                    <div>
                      <dt>Echo matched</dt>
                      <dd>{facts.echoMatches}</dd>
                    </div>
                    <div>
                      <dt>Echo differed</dt>
                      <dd>{facts.echoMismatches}</dd>
                    </div>
                    <div>
                      <dt>Echo unavailable</dt>
                      <dd>{facts.echoUnknown}</dd>
                    </div>
                    <div>
                      <dt>Average known size</dt>
                      <dd>
                        {facts.averageKnownBytes === null
                          ? 'Unavailable'
                          : facts.averageKnownBytes + ' bytes'}
                      </dd>
                    </div>
                    <div>
                      <dt>Unknown byte counts</dt>
                      <dd>{facts.unknownBytes}</dd>
                    </div>
                    <div>
                      <dt>Truncated bodies</dt>
                      <dd>{facts.truncated}</dd>
                    </div>
                  </dl>
                  {!!facts.analysisLimited && (
                    <p className="inline-warning">
                      {facts.analysisLimited} responses reached the bounded structure-analysis
                      limit. Results may omit deeper fields.
                    </p>
                  )}
                  <div className="payload-fields">
                    <h3>Common top-level fields</h3>
                    <p>
                      Sanitized names and occurrence counts; response values remain private to the
                      inspector.
                    </p>
                    <div>
                      {facts.commonFields.length
                        ? facts.commonFields.map((field) => (
                            <span className="field-chip" key={field.name}>
                              <code>{field.name}</code>
                              <strong>{field.count}</strong>
                            </span>
                          ))
                        : 'No object fields in this sample.'}
                    </div>
                  </div>
                  <div className="payload-summary">
                    <div className="payload-summary-heading">
                      <h3>Pattern summary</h3>
                      <button
                        className="button refresh-button"
                        disabled={busy}
                        onClick={() => void summarize()}
                      >
                        <Sparkles size={14} aria-hidden="true" />
                        {busy ? 'Preparing summary...' : 'Summarize patterns'}
                      </button>
                    </div>
                    <p className="usage-caption">
                      Uses the shared AI budget when available; measured-data fallback is always
                      supported.
                    </p>
                    {busy && <p role="status">Preparing a summary from measured features...</p>}
                    {error && (
                      <p className="inline-warning" role="alert">
                        {error}
                      </p>
                    )}
                    {summary && (
                      <>
                        <p className="answer-mode">
                          {summary.mode === 'ai'
                            ? 'AI-assisted summary'
                            : summary.mode === 'cache'
                              ? 'Cached summary'
                              : 'Measured patterns · fallback'}
                        </p>
                        {stale && (
                          <p className="inline-warning">
                            Patterns have refreshed since this summary. Generate a new summary for
                            the current sample.
                          </p>
                        )}
                        <p className="answer-text">{summary.summary}</p>
                      </>
                    )}
                  </div>
                </>
              )}
              <p className="usage-caption">
                Range: {facts.range.from} to {facts.range.to} (exclusive). Non-JSON, empty, missing
                sizes and truncated bodies remain explicit.
              </p>
            </div>
          )
        )}
      </section>
      <UsagePanel />
    </div>
  );
}
