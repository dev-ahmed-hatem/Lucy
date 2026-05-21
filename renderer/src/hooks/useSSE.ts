import { useEffect, useRef, useState } from 'react';
import { BACKEND_URL } from '../api';

export type SSEPhase = 'idle' | 'open' | 'event' | 'error' | 'done';

type Options<T> = {
  /** Auto-connect on mount. Default true. */
  enabled?: boolean;
  /** Called for each parsed JSON event. */
  onEvent?: (data: T) => void;
  /** Called once when the stream ends (server closed). */
  onDone?: () => void;
  /** Called on transport error or JSON parse failure. */
  onError?: (msg: string) => void;
};

type Result<T> = {
  events: T[];
  last: T | null;
  phase: SSEPhase;
  error: string | null;
  start: () => void;
  stop: () => void;
};

/**
 * Minimal SSE consumer. Connects to `BACKEND_URL + path` and parses each
 * `data:` line as JSON. EventSource has no streaming-POST support — only GET.
 * If you need POST + SSE, use `useStreamingPost` below.
 */
export function useSSE<T = unknown>(path: string, opts: Options<T> = {}): Result<T> {
  const { enabled = true, onEvent, onDone, onError } = opts;
  const [events, setEvents] = useState<T[]>([]);
  const [last, setLast] = useState<T | null>(null);
  const [phase, setPhase] = useState<SSEPhase>('idle');
  const [error, setError] = useState<string | null>(null);
  const esRef = useRef<EventSource | null>(null);

  const stop = () => {
    esRef.current?.close();
    esRef.current = null;
  };

  const start = () => {
    stop();
    setEvents([]);
    setLast(null);
    setError(null);
    setPhase('open');

    const es = new EventSource(BACKEND_URL + path);
    esRef.current = es;

    es.onmessage = (msg) => {
      try {
        const data = JSON.parse(msg.data) as T;
        setEvents((arr) => [...arr, data]);
        setLast(data);
        setPhase('event');
        onEvent?.(data);
      } catch (e) {
        const m = `Bad SSE payload: ${String(e)}`;
        setError(m);
        setPhase('error');
        onError?.(m);
      }
    };

    es.onerror = () => {
      // EventSource fires onerror on stream close too — treat as 'done' if we
      // got at least one event, otherwise as an error.
      if (esRef.current) {
        if (last || events.length > 0) {
          setPhase('done');
          onDone?.();
        } else {
          const m = "Couldn't reach the backend SSE stream.";
          setError(m);
          setPhase('error');
          onError?.(m);
        }
        stop();
      }
    };
  };

  useEffect(() => {
    if (enabled) start();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, enabled]);

  return { events, last, phase, error, start, stop };
}

/**
 * POST + SSE variant. Uses fetch's streaming body — EventSource can't POST.
 * Parses each `data: {...}` chunk and yields the parsed JSON via onEvent.
 */
export function useStreamingPost<T = unknown>(
  path: string,
  body: unknown,
  opts: Options<T> = {},
): Result<T> {
  const { enabled = true, onEvent, onDone, onError } = opts;
  const [events, setEvents] = useState<T[]>([]);
  const [last, setLast] = useState<T | null>(null);
  const [phase, setPhase] = useState<SSEPhase>('idle');
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const stop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
  };

  const start = async () => {
    stop();
    setEvents([]);
    setLast(null);
    setError(null);
    setPhase('open');
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const r = await fetch(BACKEND_URL + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      if (!r.ok || !r.body) {
        const m = `Stream failed: ${r.status} ${r.statusText}`;
        setError(m);
        setPhase('error');
        onError?.(m);
        return;
      }

      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        // SSE separates events with a blank line; each event has lines like "data: {...}"
        let nl: number;
        while ((nl = buffer.indexOf('\n\n')) !== -1) {
          const block = buffer.slice(0, nl);
          buffer = buffer.slice(nl + 2);
          for (const raw of block.split('\n')) {
            if (!raw.startsWith('data:')) continue;
            const payload = raw.slice(5).trim();
            if (!payload) continue;
            try {
              const data = JSON.parse(payload) as T;
              setEvents((arr) => [...arr, data]);
              setLast(data);
              setPhase('event');
              onEvent?.(data);
            } catch (e) {
              const m = `Bad SSE payload: ${String(e)}`;
              setError(m);
              setPhase('error');
              onError?.(m);
            }
          }
        }
      }
      setPhase('done');
      onDone?.();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        const m = String(e);
        setError(m);
        setPhase('error');
        onError?.(m);
      }
    } finally {
      abortRef.current = null;
    }
  };

  useEffect(() => {
    if (enabled) void start();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return { events, last, phase, error, start, stop };
}
