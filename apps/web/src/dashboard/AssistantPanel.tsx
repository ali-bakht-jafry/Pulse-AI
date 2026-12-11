import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Database, Send, Sparkles, Square } from 'lucide-react';
import { askAssistant } from './insights-api';
import type { AssistantAnswer } from './insights-api';
import { UsagePanel } from './UsagePanel';
import './insights.css';

const prompts = [
  'How is the API performing today?',
  'Show the slowest checks',
  'Any failed requests in the last 24 hours?',
];
export default function AssistantPanel() {
  const [question, setQuestion] = useState(''),
    [asked, setAsked] = useState(''),
    [answer, setAnswer] = useState<AssistantAnswer | null>(null),
    [partial, setPartial] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<string | null>(null);
  const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
  const [timezone, setTimezone] = useState(localTimezone);
  const controller = useRef<AbortController | null>(null),
    input = useRef<HTMLTextAreaElement>(null);
  const client = useQueryClient();
  useEffect(() => () => controller.current?.abort(), []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!question.trim() || busy) return;
    setBusy(true);
    setError(null);
    setAnswer(null);
    setPartial('');
    setAsked(question.trim());
    const abort = new AbortController();
    controller.current = abort;
    try {
      const result = await askAssistant(
        question.trim(),
        timezone,
        abort.signal,
        (text) => setPartial((previous) => (previous + text).slice(0, 16000)),
        () => {},
      );
      setAnswer(result);
      setPartial('');
    } catch (error) {
      setError(
        abort.signal.aborted
          ? 'Answer stopped. Partial text is not a final answer.'
          : error instanceof Error
            ? error.message
            : 'The assistant is unavailable.',
      );
    } finally {
      setBusy(false);
      controller.current = null;
      void client.invalidateQueries({ queryKey: ['ai-usage'] });
    }
  }
  return (
    <div className="ai-grid">
      <section className="panel assistant-panel" aria-labelledby="assistant-heading">
        <div className="assistant-intro">
          <span className="panel-icon">
            <Sparkles size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 id="assistant-heading">A conversation with your data.</h2>
            <p>Explore performance, failures and trends using your recorded monitoring history.</p>
          </div>
        </div>
        <div className="assistant-suggestions">
          {prompts.map((prompt) => (
            <button
              key={prompt}
              disabled={busy}
              onClick={() => {
                setQuestion(prompt);
                input.current?.focus();
              }}
            >
              {prompt}
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          ))}
        </div>
        <form onSubmit={(event) => void submit(event)} className="assistant-compose">
          <label htmlFor="assistant-question">What would you like to understand?</label>
          <textarea
            id="assistant-question"
            ref={input}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={2000}
            rows={4}
            disabled={busy}
            placeholder="Ask about your recorded API performance…"
          />
          <div className="compose-footer">
            <label>
              Time zone
              <select
                value={timezone}
                disabled={busy}
                onChange={(event) => setTimezone(event.target.value)}
              >
                {[...new Set([localTimezone, 'UTC'])].map((zone) => (
                  <option key={zone}>{zone}</option>
                ))}
              </select>
            </label>
            <span className="question-counter">{question.length}/2000</span>
            {busy ? (
              <button type="button" className="button" onClick={() => controller.current?.abort()}>
                <Square size={13} aria-hidden="true" />
                Stop answer
              </button>
            ) : (
              <button className="button refresh-button" type="submit" disabled={!question.trim()}>
                <Send size={14} aria-hidden="true" />
                Ask assistant
              </button>
            )}
          </div>
        </form>
        {busy && (
          <p className="assistant-status" role="status">
            {partial ? 'Receiving an explanation…' : 'Retrieving relevant monitoring facts…'}
          </p>
        )}
        {error && (
          <p className="inline-warning" role="alert">
            {error}
          </p>
        )}
        {(partial || answer) && (
          <article className="assistant-answer" aria-label="Assistant response">
            <p className="asked-question">{asked}</p>
            <div className="answer-mode">
              <Database size={14} aria-hidden="true" />
              {answer?.mode === 'ai'
                ? 'AI-assisted explanation'
                : answer?.mode === 'cache'
                  ? 'Cached response'
                  : answer
                    ? 'Measured facts · fallback'
                    : 'Partial explanation · not final'}
            </div>
            <p className="answer-text">{answer?.answer ?? partial}</p>
            {answer?.reason && (
              <p className="usage-caption">
                {answer.reason === 'unconfigured'
                  ? 'AI connection is unavailable; this answer was generated deterministically from measured data.'
                  : answer.reason === 'quota'
                    ? 'The shared hourly AI budget is exhausted. These are measured-data results.'
                    : 'AI output was unavailable or could not be validated. Measured-data results are shown.'}
              </p>
            )}
            {answer && (
              <details className="source-facts">
                <summary>View measured source data</summary>
                <p>
                  {answer.facts.range.from} to {answer.facts.range.to} ·{' '}
                  {answer.facts.range.timezone}
                </p>
                <pre tabIndex={0}>{JSON.stringify(answer.facts.values, null, 2)}</pre>
              </details>
            )}
          </article>
        )}
        <footer className="assistant-footnote">
          Read-only analysis. Measured facts remain available when the AI provider or budget is
          unavailable. AI explanations cannot establish root cause.
        </footer>
      </section>
      <UsagePanel />
    </div>
  );
}
