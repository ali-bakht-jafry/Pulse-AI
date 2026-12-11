import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { ShieldCheck, ShieldAlert } from 'lucide-react';
import { ms, utc } from './api';
import './insights.css';

const incidentsSchema = z.object({
  data: z.array(
    z.object({
      id: z.uuid(),
      recordId: z.uuid(),
      detectedAt: z.iso.datetime(),
      severity: z.enum(['warning', 'critical']),
      baselineMs: z.number(),
      observedMs: z.number(),
      baselineSamples: z.number(),
      baselineStart: z.iso.datetime(),
      baselineEnd: z.iso.datetime(),
      description: z.string(),
      enrichmentState: z.enum(['pending', 'fallback', 'completed']),
      hypotheses: z.array(z.string()),
      recommendations: z.array(z.string()),
      model: z.string().nullable(),
    }),
  ),
  meta: z.object({ total: z.number(), totalPages: z.number() }),
});
export default function IncidentsPanel() {
  const [severity, setSeverity] = useState('all'),
    [days, setDays] = useState('1'),
    [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['incidents', severity, days, page],
    queryFn: async ({ signal }) => {
      const to = new Date(),
        from = new Date(to.getTime() - Number(days) * 86_400_000),
        params = new URLSearchParams({
          from: from.toISOString(),
          to: to.toISOString(),
          page: String(page),
          pageSize: '10',
        });
      if (severity !== 'all') params.set('severity', severity);
      const response = await fetch('/api/incidents?' + params, { signal });
      if (!response.ok) throw Error('Incident history is temporarily unavailable.');
      return incidentsSchema.parse(await response.json());
    },
    refetchInterval: 60_000,
  });
  return (
    <section className="panel incidents-panel" aria-labelledby="incidents-heading">
      <div className="panel-heading">
        <div>
          <h2 id="incidents-heading">Latency worth investigating.</h2>
          <p>Measured deviations from prior successful checks.</p>
        </div>
        <ShieldAlert size={22} aria-hidden="true" />
      </div>
      <div className="insight-controls">
        <label>
          Severity
          <select
            value={severity}
            onChange={(e) => {
              setSeverity(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All severities</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
        </label>
        <label>
          Incident time range
          <select
            value={days}
            onChange={(e) => {
              setDays(e.target.value);
              setPage(1);
            }}
          >
            <option value="1">Last 24 hours</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
          </select>
        </label>
        <button className="button" onClick={() => void query.refetch()}>
          Refresh incidents
        </button>
      </div>
      <p className="insight-policy">
        A response must exceed twice the mean of at least 12 prior successful checks in 24 hours.
        Critical starts at four times the baseline. Transport failures have no comparable response
        timing.
      </p>
      {query.isPending ? (
        <div className="panel-state" role="status">
          Loading incidents...
        </div>
      ) : query.isError ? (
        <div className="panel-state" role="alert">
          Incident history is unavailable.{' '}
          <button className="button" onClick={() => void query.refetch()}>
            Retry incidents
          </button>
        </div>
      ) : !query.data.data.length ? (
        <div className="panel-state">
          <ShieldCheck size={32} aria-hidden="true" />
          <h3>No incidents in this range</h3>
          <p>
            No qualifying latency deviation has been recorded. A cold baseline needs 12 successful
            checks before detection starts.
          </p>
        </div>
      ) : (
        <div className="incident-list">
          {query.data.data.map((incident) => (
            <article className="incident-card" key={incident.id}>
              <div className="incident-card-top">
                <span className={'severity-badge ' + incident.severity}>{incident.severity}</span>
                <time dateTime={incident.detectedAt}>{utc(incident.detectedAt)} UTC</time>
                <span className="usage-caption">
                  {incident.enrichmentState === 'completed'
                    ? 'AI-assisted hypotheses'
                    : incident.enrichmentState === 'pending'
                      ? 'Measured report · enrichment pending'
                      : 'Measured report · fallback guidance'}
                </span>
              </div>
              <h3>
                {ms(incident.observedMs)} ms{' '}
                <span className="usage-caption">
                  against a {ms(incident.baselineMs)} ms baseline
                </span>
              </h3>
              <p>{incident.description}</p>
              <div className="incident-guidance">
                <div>
                  <h4>Potential causes · unconfirmed</h4>
                  <ul>
                    {incident.hypotheses.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4>Recommended checks</h4>
                  <ul>
                    {incident.recommendations.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <details className="source-facts">
                <summary>View baseline evidence</summary>
                <p>
                  {incident.baselineSamples} successful samples from {incident.baselineStart} to{' '}
                  {incident.baselineEnd} (exclusive). Snapshot remains fixed after detection.
                </p>
                <p>
                  Record {incident.recordId}
                  {incident.model ? ' · Model ' + incident.model : ''}
                </p>
              </details>
            </article>
          ))}
        </div>
      )}
      {query.data && (
        <div className="insight-pagination">
          <span>{query.data.meta.total} recorded incidents</span>
          <button className="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous incidents
          </button>
          <span>
            Page {page} of {Math.max(1, query.data.meta.totalPages)}
          </span>
          <button
            className="button"
            disabled={page >= query.data.meta.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next incidents
          </button>
        </div>
      )}
    </section>
  );
}
