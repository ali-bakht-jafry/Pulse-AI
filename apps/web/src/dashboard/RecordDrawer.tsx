import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, X } from 'lucide-react';
import { getRecord, ms, utc } from './api';

export function RecordDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<'response' | 'request'>('response');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const query = useQuery({
    queryKey: ['record', id],
    queryFn: ({ signal }) => getRecord(id, signal),
  });
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element?.showModal();
    return () => {
      element?.close();
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, []);
  const record = query.data?.data;
  const body = record
    ? tab === 'request'
      ? JSON.stringify(record.requestPayload, null, 2)
      : record.bodyKind === 'empty'
        ? 'No response body was received.'
        : record.bodyKind === 'text'
          ? String(record.responseBody)
          : JSON.stringify(record.responseBody, null, 2)
    : '';
  return (
    <dialog
      ref={dialog}
      className="record-dialog"
      aria-labelledby="record-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-inner">
        <header className="drawer-header">
          <div>
            <span className="eyebrow">REQUEST INSPECTOR</span>
            <h2 id="record-title">A closer look.</h2>
          </div>
          <button className="icon-button" aria-label="Close record details" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {query.isPending ? (
          <div className="panel-state" role="status">
            Loading record details…
          </div>
        ) : query.isError ? (
          <div className="panel-state" role="alert">
            <h3>Unable to load this request</h3>
            <p>{query.error.message}</p>
            <button className="button" onClick={() => void query.refetch()}>
              Retry details
            </button>
          </div>
        ) : (
          record && (
            <>
              <div className="drawer-summary">
                <span className={'status-badge ' + (record.success ? 'success' : 'failure')}>
                  {record.success ? 'Successful' : 'Failed'} ·{' '}
                  {record.statusCode ?? 'No HTTP response'}
                </span>
                <span className="mono">{ms(record.latencyMs)} ms</span>
              </div>
              <dl className="detail-grid">
                <div>
                  <dt>Endpoint</dt>
                  <dd className="endpoint-detail">
                    {record.method} {record.endpoint}
                  </dd>
                </div>
                <div>
                  <dt>Requested at · UTC</dt>
                  <dd>{utc(record.requestedAt)}</dd>
                </div>
                <div>
                  <dt>Record ID</dt>
                  <dd className="mono">{record.id}</dd>
                </div>
                <div>
                  <dt>Response size</dt>
                  <dd>
                    {record.responseBytes === null
                      ? 'Unknown'
                      : `${record.responseBytes.toLocaleString()} bytes`}
                  </dd>
                </div>
              </dl>
              {record.errorMessage && (
                <p className="inline-warning">
                  {record.errorCode}: {record.errorMessage}
                </p>
              )}
              {record.bodyTruncated && (
                <p className="inline-warning">
                  The response exceeded the storage limit. Its body is unavailable.
                </p>
              )}
              <div className="body-toolbar">
                <div className="segmented" role="group" aria-label="Payload view">
                  <button
                    aria-pressed={tab === 'response'}
                    onClick={() => {
                      setTab('response');
                      setCopied(false);
                    }}
                  >
                    Response
                  </button>
                  <button
                    aria-pressed={tab === 'request'}
                    onClick={() => {
                      setTab('request');
                      setCopied(false);
                    }}
                  >
                    Request
                  </button>
                </div>
                <button
                  className="icon-button"
                  aria-label="Copy displayed payload"
                  onClick={() => {
                    setCopyError(false);
                    if (!navigator.clipboard) {
                      setCopyError(true);
                      return;
                    }
                    void navigator.clipboard
                      .writeText(body ?? '')
                      .then(() => setCopied(true))
                      .catch(() => setCopyError(true));
                  }}
                >
                  {copied ? (
                    <Check size={17} aria-hidden="true" />
                  ) : (
                    <Copy size={17} aria-hidden="true" />
                  )}
                </button>
              </div>
              <p className="code-caption">
                {tab === 'request' ? 'application/json' : (record.contentType ?? 'No content type')}
                <span role="status">
                  {copied
                    ? 'Copied to clipboard'
                    : copyError
                      ? 'Copy unavailable; select the text instead.'
                      : ''}
                </span>
              </p>
              <pre tabIndex={0} aria-label={tab === 'request' ? 'Request JSON' : 'Response body'}>
                <code>{body}</code>
              </pre>
            </>
          )
        )}
      </div>
    </dialog>
  );
}
