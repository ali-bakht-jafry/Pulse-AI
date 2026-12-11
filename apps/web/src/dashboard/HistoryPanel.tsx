import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ListFilter,
  Radio,
} from 'lucide-react';
import type { HistoryFilters, RecordSummary } from './api';
import { ms, utc } from './api';

type Props = {
  records: RecordSummary[];
  total: number;
  totalPages: number;
  filters: HistoryFilters;
  onFilters: (filters: HistoryFilters) => void;
  onInspect: (id: string) => void;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  pending: boolean;
  onUpdate: () => void;
};
export function HistoryPanel({
  records,
  total,
  totalPages,
  filters,
  onFilters,
  onInspect,
  loading,
  error,
  onRetry,
  pending,
  onUpdate,
}: Props) {
  function sort(sortBy: HistoryFilters['sortBy']) {
    onFilters({
      ...filters,
      page: 1,
      sortBy,
      sortOrder: filters.sortBy === sortBy && filters.sortOrder === 'desc' ? 'asc' : 'desc',
    });
  }
  return (
    <section className="panel history-panel" aria-labelledby="history-heading" data-records>
      <div className="panel-heading history-heading">
        <div>
          <h2 id="history-heading">
            Request history <span className="count-label">{loading || error ? '—' : total}</span>
          </h2>
          <p>Every response, with the details that matter.</p>
        </div>
        <label className="select-wrap">
          <ListFilter size={15} aria-hidden="true" />
          <span className="sr-only">Filter by outcome</span>
          <select
            value={filters.outcome}
            onChange={(e) =>
              onFilters({
                ...filters,
                page: 1,
                outcome: e.target.value as HistoryFilters['outcome'],
              })
            }
          >
            <option value="all">All outcomes</option>
            <option value="true">Successful</option>
            <option value="false">Failed</option>
          </select>
        </label>
      </div>
      {pending && (
        <div className="new-results" role="status">
          <span>
            <Radio size={14} aria-hidden="true" />
            New monitoring results are available.
          </span>
          <button onClick={onUpdate}>Update history</button>
        </div>
      )}
      {loading ? (
        <div className="table-skeleton" role="status" aria-label="Loading request history">
          {[0, 1, 2, 3].map((i) => (
            <div className="skeleton-row" key={i} />
          ))}
          <span className="sr-only">Loading request history…</span>
        </div>
      ) : error ? (
        <div className="panel-state" role="alert">
          <h3>History is unavailable</h3>
          <p>We couldn’t retrieve these requests. Your filters have been preserved.</p>
          <button className="button" onClick={onRetry}>
            Retry history
          </button>
        </div>
      ) : records.length === 0 ? (
        <div className="panel-state">
          <div className="empty-icon">
            <ListFilter size={24} aria-hidden="true" />
          </div>
          <h3>No requests in this view</h3>
          <p>
            Try a different time range or outcome. New monitoring results will appear as they
            arrive.
          </p>
          {filters.outcome !== 'all' && (
            <button
              className="button"
              onClick={() => onFilters({ ...filters, page: 1, outcome: 'all' })}
            >
              Clear outcome filter
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="mobile-table-hint">Scroll to view status, latency and request details.</p>
          <div className="table-scroll" tabIndex={0} aria-label="Scrollable request history">
            <table>
              <caption className="sr-only">
                Monitoring requests. All timestamps are UTC. Select Inspect to view request and
                response details.
              </caption>
              <thead>
                <tr>
                  <th
                    scope="col"
                    aria-sort={
                      filters.sortBy === 'requestedAt'
                        ? filters.sortOrder === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                    }
                  >
                    <button onClick={() => sort('requestedAt')}>
                      Timestamp <span className="utc-label">UTC</span>
                      {filters.sortBy === 'requestedAt' &&
                        (filters.sortOrder === 'asc' ? (
                          <ArrowUp size={13} aria-hidden="true" />
                        ) : (
                          <ArrowDown size={13} aria-hidden="true" />
                        ))}
                    </button>
                  </th>
                  <th scope="col">Endpoint</th>
                  <th
                    scope="col"
                    aria-sort={
                      filters.sortBy === 'statusCode'
                        ? filters.sortOrder === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                    }
                  >
                    <button onClick={() => sort('statusCode')}>
                      Status
                      {filters.sortBy === 'statusCode' &&
                        (filters.sortOrder === 'asc' ? (
                          <ArrowUp size={13} aria-hidden="true" />
                        ) : (
                          <ArrowDown size={13} aria-hidden="true" />
                        ))}
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={
                      filters.sortBy === 'latencyMs'
                        ? filters.sortOrder === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                    }
                  >
                    <button onClick={() => sort('latencyMs')}>
                      Latency
                      {filters.sortBy === 'latencyMs' &&
                        (filters.sortOrder === 'asc' ? (
                          <ArrowUp size={13} aria-hidden="true" />
                        ) : (
                          <ArrowDown size={13} aria-hidden="true" />
                        ))}
                    </button>
                  </th>
                  <th scope="col" className="align-right">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <time dateTime={record.requestedAt}>{utc(record.requestedAt)}</time>
                    </td>
                    <td>
                      <div className="endpoint-cell">
                        <span className="method-tag">{record.method}</span>
                        <span className="mono" title={record.endpoint}>
                          httpbin.org/anything
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={'status-badge ' + (record.success ? 'success' : 'failure')}>
                        <span aria-hidden="true" className="status-dot" />
                        {record.statusCode ?? 'Network error'}
                        <span className="sr-only">
                          {' '}
                          · {record.success ? 'Successful' : 'Failed'}
                        </span>
                      </span>
                    </td>
                    <td>
                      <span className="latency-value mono">
                        {ms(record.latencyMs)}
                        <span> ms</span>
                      </span>
                    </td>
                    <td className="align-right">
                      <button
                        className="inspect-button"
                        aria-label={'Inspect request at ' + utc(record.requestedAt)}
                        onClick={() => onInspect(record.id)}
                      >
                        Inspect
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <footer className="table-footer">
        <span>
          {loading
            ? 'Loading requests…'
            : error
              ? 'History unavailable'
              : total === 0
                ? 'No results'
                : `Showing ${(filters.page - 1) * 10 + 1}–${Math.min(filters.page * 10, total)} of ${total.toLocaleString()} requests`}
        </span>
        <div className="pagination">
          <button
            className="icon-button"
            aria-label="Previous page"
            disabled={filters.page <= 1 || loading}
            onClick={() => onFilters({ ...filters, page: filters.page - 1 })}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <span>
            Page {filters.page} of {Math.max(1, totalPages)}
          </span>
          <button
            className="icon-button"
            aria-label="Next page"
            disabled={filters.page >= totalPages || loading}
            onClick={() => onFilters({ ...filters, page: filters.page + 1 })}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </footer>
    </section>
  );
}
