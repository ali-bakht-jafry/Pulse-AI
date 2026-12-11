import { useQuery } from '@tanstack/react-query';
import { getHealth } from './lib/health';

export function App() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => getHealth(signal),
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8 sm:px-10 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <a
          href="/"
          className="flex items-center gap-3 text-xl font-semibold tracking-tight text-slate-950"
        >
          <span
            aria-hidden="true"
            className="grid size-10 place-items-center rounded-xl bg-slate-950 text-lg text-white"
          >
            P
          </span>
          PulseAI
        </a>
        <span className="text-sm text-slate-500">API monitoring &amp; insights</span>
      </header>
      <section aria-labelledby="overview-title" className="my-auto py-16">
        <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-blue-700">
          Workspace
        </p>
        <h1
          id="overview-title"
          className="max-w-2xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl"
        >
          A clearer view of every response.
        </h1>
        <p className="mt-5 max-w-xl text-base leading-7 text-slate-600">
          Monitoring history and operational insights will appear here as the dashboard is built.
        </p>
        <div className="mt-10 max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-950">Service connection</h2>
          <div role="status" aria-live="polite" className="mt-3 text-sm leading-6 text-slate-600">
            {health.isPending ? (
              <p>Checking service connection…</p>
            ) : health.isError ? (
              <div>
                <p>The service is unavailable. Try connecting again.</p>
                <button
                  type="button"
                  onClick={() => void health.refetch()}
                  disabled={health.isFetching}
                  className="mt-3 rounded-lg bg-slate-950 px-4 py-2 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {health.isFetching ? 'Connecting…' : 'Retry connection'}
                </button>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-green-800">
                <span aria-hidden="true" className="size-2 rounded-full bg-green-700" />
                Service connected
              </p>
            )}
          </div>
        </div>
      </section>
      <footer className="text-xs text-slate-500">
        Built for measured data. Dashboard development is in progress.
      </footer>
    </main>
  );
}
