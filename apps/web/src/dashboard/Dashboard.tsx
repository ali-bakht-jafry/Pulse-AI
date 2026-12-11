import { lazy, Suspense, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  Braces,
  CheckCheck,
  CircleCheck,
  Clock3,
  ExternalLink,
  Globe2,
  History,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Timer,
  TriangleAlert,
  Zap,
} from 'lucide-react';
import { getRecords, getStatistics, ms, utc } from './api';
import type { HistoryFilters, Range } from './api';
import { HistoryPanel } from './HistoryPanel';
import { RecordDrawer } from './RecordDrawer';
import { useRealtime } from './use-realtime';
import './dashboard.css';

const LatencyChart = lazy(() => import('./LatencyChart'));
const AssistantPanel = lazy(() => import('./AssistantPanel'));
const IncidentsPanel = lazy(() => import('./IncidentsPanel'));
const PayloadsPanel = lazy(() => import('./PayloadsPanel'));
type View = 'overview' | 'history' | 'assistant' | 'incidents' | 'payloads';
const viewFromHash = (): View =>
  ['history', 'assistant', 'incidents', 'payloads'].includes(window.location.hash.slice(1))
    ? (window.location.hash.slice(1) as View)
    : 'overview';
const ranges: Record<Range, string> = {
  '24h': 'Last 24 hours',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
};
const initialFilters: HistoryFilters = {
  outcome: 'all',
  sortBy: 'requestedAt',
  sortOrder: 'desc',
  page: 1,
};

export function Dashboard() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('pulseai.sidebar.collapsed') === 'true';
    } catch {
      return false;
    }
  });
  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      window.localStorage.setItem('pulseai.sidebar.collapsed', String(next));
    } catch {
      /* Navigation still works when storage is unavailable. */
    }
  }
  const [view, setView] = useState<View>(viewFromHash);
  const monitoringView = view === 'overview' || view === 'history';
  const [range, setRange] = useState<Range>('24h');
  const [filters, setFilters] = useState<HistoryFilters>(initialFilters);
  const [selected, setSelected] = useState<string | null>(null);
  const [showValues, setShowValues] = useState(false);
  const client = useQueryClient();
  const realtime = useRealtime();
  const statistics = useQuery({
    queryKey: ['statistics', range],
    queryFn: ({ signal }) => getStatistics(range, signal),
    refetchInterval: 60_000,
    enabled: monitoringView,
  });
  const records = useQuery({
    queryKey: ['records', range, filters],
    queryFn: ({ signal }) => getRecords(range, filters, signal),
    refetchInterval: realtime.pending ? false : 60_000,
    enabled: monitoringView,
  });
  useEffect(() => {
    const change = () => setView(viewFromHash());
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  const data = statistics.data?.data;
  const fetching = statistics.isFetching || records.isFetching;
  function refresh() {
    realtime.clearPending();
    void client.invalidateQueries({ queryKey: ['statistics'] });
    void client.invalidateQueries({ queryKey: ['records'] });
  }
  const connectionText = {
    connecting: 'Connecting',
    live: 'Live updates',
    reconnecting: 'Reconnecting',
    offline: 'Live updates offline',
  }[realtime.connection];
  return (
    <div className={collapsed ? 'dashboard-shell sidebar-collapsed' : 'dashboard-shell'}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="sidebar" aria-label="Workspace navigation">
        <div className="sidebar-header">
          <a className="brand" href="#overview" aria-labelledby="workspace-brand-name">
            <span className="brand-mark">
              <Activity size={22} strokeWidth={2.3} aria-hidden="true" />
            </span>
            <span id="workspace-brand-name" className="sidebar-brand-text">
              Pulse<span className="brand-light">AI</span>
              <small>API OBSERVABILITY</small>
            </span>
          </a>
          <button
            className="sidebar-toggle"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            aria-controls="workspace-nav"
          >
            {collapsed ? (
              <PanelLeftOpen size={19} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={19} aria-hidden="true" />
            )}
          </button>
        </div>
        <div className="workspace-switch">
          <span className="workspace-avatar">P</span>
          <span>
            Monitoring workspace<small>HTTP monitor</small>
          </span>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav id="workspace-nav" aria-label="Main navigation">
          <a
            href="#overview"
            title={collapsed ? 'Overview' : undefined}
            className={view === 'overview' ? 'nav-item active' : 'nav-item'}
            aria-current={view === 'overview' ? 'page' : undefined}
          >
            <LayoutDashboard size={18} aria-hidden="true" />
            <span className="sidebar-label">Overview</span>
            <span className="nav-indicator" />
          </a>
          <a
            href="#history"
            title={collapsed ? 'Request history' : undefined}
            className={view === 'history' ? 'nav-item active' : 'nav-item'}
            aria-current={view === 'history' ? 'page' : undefined}
          >
            <History size={18} aria-hidden="true" />
            <span className="sidebar-label">Request history</span>
          </a>
          <a
            href="#incidents"
            title={collapsed ? 'Incidents' : undefined}
            className={view === 'incidents' ? 'nav-item active' : 'nav-item'}
            aria-current={view === 'incidents' ? 'page' : undefined}
          >
            <ShieldAlert size={18} aria-hidden="true" />
            <span className="sidebar-label">Incidents</span>
          </a>
          <a
            href="#assistant"
            title={collapsed ? 'Assistant' : undefined}
            className={view === 'assistant' ? 'nav-item active' : 'nav-item'}
            aria-current={view === 'assistant' ? 'page' : undefined}
          >
            <Sparkles size={18} aria-hidden="true" />
            <span className="sidebar-label">Assistant</span>
          </a>
          <a
            href="#payloads"
            title={collapsed ? 'Payload insights' : undefined}
            className={view === 'payloads' ? 'nav-item active' : 'nav-item'}
            aria-current={view === 'payloads' ? 'page' : undefined}
          >
            <Braces size={18} aria-hidden="true" />
            <span className="sidebar-label">Payload insights</span>
          </a>
        </nav>
        <div className="sidebar-bottom">
          <a
            className="documentation-link"
            title={collapsed ? 'Documentation' : undefined}
            href="https://github.com/ali-bakht-jafry/Pulse-AI#readme"
            target="_blank"
            rel="noreferrer"
          >
            <BookOpen size={16} aria-hidden="true" />
            <span className="sidebar-label">Documentation</span>
            <ExternalLink size={13} aria-hidden="true" />
          </a>
          <div className="workspace-footer">
            <span className="footer-mark">
              <Activity size={14} aria-hidden="true" />
            </span>
            <span>Built for measured data.</span>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-slash">/</span>
            <strong>
              {view === 'payloads'
                ? 'Payload insights'
                : view === 'incidents'
                  ? 'Incidents'
                  : view === 'assistant'
                    ? 'Assistant'
                    : view === 'history'
                      ? 'Request history'
                      : 'Overview'}
            </strong>
          </div>
          <div className={'connection-pill ' + realtime.connection} role="status">
            <span className="status-dot" aria-hidden="true" />
            {connectionText}
          </div>
        </header>
        <main id="main-content" className="dashboard-main" tabIndex={-1}>
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="tiny-line" />
                YOUR MONITORING WORKSPACE
              </div>
              <h1>
                {view === 'payloads'
                  ? 'Payload insights'
                  : view === 'incidents'
                    ? 'Latency incidents'
                    : view === 'assistant'
                      ? 'Monitoring assistant'
                      : view === 'history'
                        ? 'Request history'
                        : 'Monitoring overview'}
                <span className="heading-dot">.</span>
              </h1>
              <p>
                {view === 'payloads'
                  ? 'Response patterns, with the evidence behind them.'
                  : view === 'incidents'
                    ? 'Measured deviations. Evidence before explanations.'
                    : view === 'assistant'
                      ? 'Useful answers, grounded in measured data.'
                      : view === 'history'
                        ? 'The complete picture behind every request.'
                        : 'A real-time pulse on your API performance.'}
              </p>
            </div>
            {monitoringView && (
              <div className="page-actions">
                <label className="range-control">
                  <Clock3 size={16} aria-hidden="true" />
                  <span className="sr-only">Time range</span>
                  <select
                    value={range}
                    onChange={(e) => {
                      setRange(e.target.value as Range);
                      setFilters({ ...filters, page: 1 });
                      realtime.clearPending();
                    }}
                  >
                    {Object.entries(ranges).map(([value, label]) => (
                      <option value={value} key={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="button refresh-button" disabled={fetching} onClick={refresh}>
                  <RefreshCw
                    size={15}
                    className={fetching ? 'refreshing' : ''}
                    aria-hidden="true"
                  />
                  {fetching ? 'Refreshing' : 'Refresh data'}
                </button>
              </div>
            )}
          </div>
          {monitoringView && (
            <div className="context-line">
              <span>
                <Globe2 size={13} aria-hidden="true" />
                <span className="mono">httpbin.org/anything</span>
                <span className="context-divider" />
                <span>POST</span>
              </span>
              <span>
                {statistics.dataUpdatedAt
                  ? `Synced ${utc(new Date(statistics.dataUpdatedAt).toISOString())} UTC`
                  : 'Waiting for monitoring data'}
              </span>
            </div>
          )}
          {realtime.connection !== 'live' && realtime.connection !== 'connecting' && (
            <div className="inline-warning" role="status">
              Live updates are interrupted. Saved data remains available; it refreshes periodically
              and when the connection recovers.
            </div>
          )}
          {monitoringView && statistics.isError && (
            <div className="error-banner" role="alert">
              <TriangleAlert size={19} aria-hidden="true" />
              <div>
                <strong>We couldn’t refresh the overview.</strong>
                <p>
                  {statistics.data ? 'Previously retrieved metrics are shown. ' : ''}Monitoring data
                  is temporarily unavailable.
                </p>
              </div>
              <button className="button" onClick={() => void statistics.refetch()}>
                Retry overview
              </button>
            </div>
          )}
          {view === 'overview' && (
            <>
              <section
                className="metric-grid"
                aria-label="Monitoring metrics"
                aria-busy={statistics.isPending}
              >
                {[
                  {
                    label: 'Total requests',
                    value: data?.total.toLocaleString() ?? '—',
                    note: 'Monitoring attempts in this range',
                    icon: Activity,
                    tone: 'neutral',
                  },
                  {
                    label: 'Success rate',
                    value: data?.successRate == null ? '—' : data.successRate.toFixed(1) + '%',
                    note: data
                      ? `${data.successful.toLocaleString()} successful requests`
                      : 'Based on HTTP responses',
                    icon: CircleCheck,
                    tone: 'green',
                  },
                  {
                    label: 'Average latency',
                    value: ms(data?.averageLatencyMs),
                    unit: data?.averageLatencyMs != null ? 'ms' : undefined,
                    note: 'HTTP responses · including non-2xx',
                    icon: Timer,
                    tone: 'neutral',
                  },
                  {
                    label: 'Failed requests',
                    value: data?.failed.toLocaleString() ?? '—',
                    note: 'HTTP errors and transport failures',
                    icon: ShieldAlert,
                    tone: data?.failed ? 'red' : 'neutral',
                  },
                ].map((metric) => (
                  <article className={'metric-card ' + metric.tone} key={metric.label}>
                    <div className="metric-top">
                      <h2>{metric.label}</h2>
                      <metric.icon size={17} aria-hidden="true" />
                    </div>
                    {statistics.isPending ? (
                      <div className="metric-skeleton" />
                    ) : (
                      <p className="metric-number">
                        {metric.value}
                        {metric.unit && <span>{metric.unit}</span>}
                      </p>
                    )}
                    <p className="metric-note">{metric.note}</p>
                  </article>
                ))}
                {statistics.isPending && (
                  <span className="sr-only" role="status">
                    Loading monitoring metrics…
                  </span>
                )}
              </section>
              <div className="visual-grid">
                <section className="panel latency-panel" aria-labelledby="latency-heading">
                  <div className="panel-heading">
                    <div>
                      <h2 id="latency-heading">Response latency</h2>
                      <p>A closer look at response times across your checks.</p>
                    </div>
                    <span className="subtle-label">ms</span>
                  </div>
                  <div className="chart-legend">
                    <span>
                      <i className="legend-line average" />
                      Average latency
                    </span>
                    <span>
                      <i className="legend-line maximum" />
                      Maximum latency
                    </span>
                    <span className="chart-period">{ranges[range]} · UTC</span>
                  </div>
                  {statistics.isPending ? (
                    <div className="chart-loading" role="status">
                      Loading latency trend…
                    </div>
                  ) : !data || !data.responses ? (
                    <div className="chart-empty">
                      <Activity size={28} aria-hidden="true" />
                      <h3>No response timings yet</h3>
                      <p>HTTP response timings will appear here as monitoring results arrive.</p>
                    </div>
                  ) : (
                    <Suspense
                      fallback={
                        <div className="chart-loading" role="status">
                          Preparing latency chart…
                        </div>
                      }
                    >
                      <LatencyChart statistics={statistics.data!} />
                    </Suspense>
                  )}
                  <div className="chart-footer">
                    <span>
                      <span className="status-dot" aria-hidden="true" />
                      Measured responses only · gaps are preserved
                    </span>
                    <button
                      className="text-button"
                      onClick={() => setShowValues(!showValues)}
                      aria-expanded={showValues}
                    >
                      {showValues ? 'Hide' : 'View'} chart data
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                  {showValues && statistics.data && (
                    <div
                      className="chart-data table-scroll"
                      tabIndex={0}
                      aria-label="Chart data table"
                    >
                      <table>
                        <caption>
                          Latency by UTC time bucket · {statistics.data.meta.bucketMinutes} minutes
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col">Time · UTC</th>
                            <th scope="col">Average · ms</th>
                            <th scope="col">Maximum · ms</th>
                          </tr>
                        </thead>
                        <tbody>
                          {statistics.data.data.trend.map((point) => (
                            <tr key={point.timestamp}>
                              <td>{utc(point.timestamp)}</td>
                              <td>{ms(point.averageLatencyMs)}</td>
                              <td>{ms(point.maximumLatencyMs)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
                <section className="panel outcome-panel" aria-labelledby="outcome-heading">
                  <div className="panel-heading">
                    <div>
                      <span className="panel-icon">
                        <CheckCheck size={19} aria-hidden="true" />
                      </span>
                      <h2 id="outcome-heading">Request outcomes</h2>
                      <p>Reliability, at a glance.</p>
                    </div>
                  </div>
                  <div className="outcome-rate">
                    {data?.successRate == null ? '—' : data.successRate.toFixed(1)}
                    {data?.successRate != null && <span>%</span>}
                  </div>
                  <p className="outcome-label">Successful monitoring attempts</p>
                  <div
                    className="outcome-track"
                    role="img"
                    aria-label={
                      data
                        ? `${data.successful} successful and ${data.failed} failed of ${data.total} attempts`
                        : 'Outcomes not yet available'
                    }
                  >
                    <span style={{ width: `${data?.successRate ?? 0}%` }} />
                  </div>
                  <div className="outcome-row">
                    <span>
                      <i className="status-dot green-dot" />
                      Successful
                    </span>
                    <strong>{data?.successful.toLocaleString() ?? '—'}</strong>
                  </div>
                  <div className="outcome-row">
                    <span>
                      <i className="status-dot red-dot" />
                      Failed
                    </span>
                    <strong>{data?.failed.toLocaleString() ?? '—'}</strong>
                  </div>
                  <div className="outcome-divider" />
                  <div className="monitor-fact">
                    <Clock3 size={15} aria-hidden="true" />
                    <span>Check interval</span>
                    <strong>Every 5 min</strong>
                  </div>
                  <div className="monitor-fact">
                    <Zap size={15} aria-hidden="true" />
                    <span>Maximum latency</span>
                    <strong>
                      {ms(data?.maximumLatencyMs)}
                      {data?.maximumLatencyMs != null ? ' ms' : ''}
                    </strong>
                  </div>
                  <div className="last-check">
                    <span className="eyebrow">LATEST CHECK IN RANGE</span>
                    <p>
                      {data?.lastRequestedAt
                        ? utc(data.lastRequestedAt) + ' UTC'
                        : 'No checks in this range'}
                    </p>
                  </div>
                </section>
              </div>
            </>
          )}
          {monitoringView && (
            <HistoryPanel
              records={records.data?.data ?? []}
              total={records.data?.meta.total ?? 0}
              totalPages={records.data?.meta.totalPages ?? 0}
              filters={filters}
              onFilters={setFilters}
              onInspect={setSelected}
              loading={records.isPending}
              error={records.isError}
              onRetry={() => void records.refetch()}
              pending={realtime.pending}
              onUpdate={refresh}
            />
          )}
          {view === 'incidents' && (
            <Suspense
              fallback={
                <div className="panel-state" role="status">
                  Loading incidents...
                </div>
              }
            >
              <IncidentsPanel />
            </Suspense>
          )}
          {view === 'payloads' && (
            <Suspense
              fallback={
                <div className="panel-state" role="status">
                  Loading payload patterns...
                </div>
              }
            >
              <PayloadsPanel />
            </Suspense>
          )}
          {view === 'assistant' && (
            <Suspense
              fallback={
                <div className="panel-state" role="status">
                  Loading assistant…
                </div>
              }
            >
              <AssistantPanel />
            </Suspense>
          )}
          <footer className="page-footer">
            <span>
              <Radio size={13} aria-hidden="true" />
              Real requests. Persisted responses. No guesswork.
            </span>
            <span>
              All timestamps in UTC
              <ArrowDownRight size={13} aria-hidden="true" />
            </span>
          </footer>
        </main>
      </div>
      {selected && <RecordDrawer key={selected} id={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
