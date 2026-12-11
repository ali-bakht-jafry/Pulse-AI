import { useQuery } from '@tanstack/react-query';
import { Gauge, RefreshCw } from 'lucide-react';
import { getUsage } from './insights-api';

export function UsagePanel() {
  const usage = useQuery({
    queryKey: ['ai-usage'],
    queryFn: ({ signal }) => getUsage(signal),
    refetchInterval: 60_000,
  });
  const data = usage.data;
  return (
    <aside className="panel usage-panel" aria-labelledby="usage-title">
      <div className="panel-heading">
        <div>
          <span className="panel-icon">
            <Gauge size={19} aria-hidden="true" />
          </span>
          <h2 id="usage-title">AI usage &amp; budget</h2>
          <p>One shared budget across all AI features.</p>
        </div>
        <button
          className="icon-button"
          aria-label="Refresh AI usage"
          disabled={usage.isFetching}
          onClick={() => void usage.refetch()}
        >
          <RefreshCw size={14} aria-hidden="true" />
        </button>
      </div>
      {usage.isPending ? (
        <p role="status" className="usage-content">
          Loading usage…
        </p>
      ) : usage.isError ? (
        <div className="usage-content" role="alert">
          <p>Usage is unavailable.</p>
          <button className="button" onClick={() => void usage.refetch()}>
            Retry usage
          </button>
        </div>
      ) : (
        data && (
          <div className="usage-content">
            {!data.providerConfigured && (
              <p className="inline-warning">
                AI connection is not configured. Measured-data answers remain available.
              </p>
            )}
            <div className="quota-number">
              {data.used}
              <span> / {data.limit} calls</span>
            </div>
            <p className="muted-text">Trailing 60 minutes · {data.remaining} remaining</p>
            <div
              className="quota-track"
              role="progressbar"
              aria-label="Hourly AI calls used"
              aria-valuemin={0}
              aria-valuemax={data.limit}
              aria-valuenow={data.used}
            >
              <span style={{ width: Math.min(100, (data.used / data.limit) * 100) + '%' }} />
            </div>
            <dl className="usage-facts">
              <div>
                <dt>Input tokens</dt>
                <dd>{data.inputTokens?.toLocaleString() ?? '—'}</dd>
              </div>
              <div>
                <dt>Output tokens</dt>
                <dd>{data.outputTokens?.toLocaleString() ?? '—'}</dd>
              </div>
              <div>
                <dt>Equivalent paid usage</dt>
                <dd>
                  {data.equivalentUsd === null
                    ? '—'
                    : new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'USD',
                        minimumFractionDigits: 6,
                        maximumFractionDigits: 6,
                      }).format(data.equivalentUsd)}
                </dd>
              </div>
            </dl>
            <p className="usage-caption">
              An estimate from known returned tokens, not billed charges.{' '}
              {data.unknownUsageCalls > 0
                ? `${data.unknownUsageCalls} attempts have unknown token usage.`
                : 'No unknown token usage in this window.'}
            </p>
            <div className="usage-divider" />
            <p className="eyebrow">SELECTED MODEL</p>
            <p className="mono usage-model">{data.model}</p>
            <p className="usage-caption">
              Cache: {data.cache.hits} hits / {data.cache.misses} misses since process startup.
              Reservations, failures and interrupted calls all consume budget.
            </p>
          </div>
        )
      )}
    </aside>
  );
}
