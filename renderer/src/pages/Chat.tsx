import { useEffect, useMemo, useRef, useState } from 'react';
import { api, BACKEND_URL } from '../api';
import {
  AlertIcon, ChatIcon, CheckIcon, ChevronDownIcon, FileIcon, GitHubIcon,
  LucyMark, SearchIcon, SendIcon, SparkleIcon, TerminalIcon, XIcon,
} from '../icons';

// ─── Event types matching backend/app/agent/loop.py ───────────────────────

type Evt =
  | { type: 'stream_open'; session_id: string }
  | { type: 'user_message'; content: string }
  | { type: 'assistant_text'; content: string }
  | { type: 'tool_call_start'; id: string; name: string; args: Record<string, unknown> }
  | { type: 'tool_pending_approval'; id: string; name: string; args: Record<string, unknown>; preview: string | null }
  | { type: 'tool_approved'; id: string }
  | { type: 'tool_rejected'; id: string; reason: string | null }
  | { type: 'tool_result'; id: string; ok: boolean; output: string; display: Record<string, unknown> | null }
  | { type: 'final_answer'; content: string }
  | { type: 'iteration_limit'; limit: number }
  | { type: 'error'; message: string }
  | { type: 'turn_done' };

// ─── Page ───────────────────────────────────────────────────────────────────

type Session = { id: string; workspace: string; provider_id: string; confirmation_mode: boolean };

export function Chat() {
  const [session, setSession] = useState<Session | null>(null);
  const [events, setEvents] = useState<Evt[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [provider, setProvider] = useState('ollama');
  const [confirmMode, setConfirmMode] = useState(true);
  const transcriptRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new events
  useEffect(() => {
    transcriptRef.current?.scrollTo({ top: transcriptRef.current.scrollHeight, behavior: 'smooth' });
  }, [events]);

  // Create the session on mount / when provider or confirm-mode change
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const s = await api<Session>('/agent/sessions', {
        method: 'POST',
        body: JSON.stringify({ provider_id: provider, confirmation_mode: confirmMode }),
      });
      if (cancelled) return;
      setSession(s);
      setEvents([]);
    })().catch(() => {});
    return () => { cancelled = true; };
  }, [provider, confirmMode]);

  // Subscribe to the session's SSE stream
  useEffect(() => {
    if (!session) return;
    const es = new EventSource(`${BACKEND_URL}/agent/sessions/${session.id}/stream`);
    es.onmessage = (msg) => {
      try {
        const evt = JSON.parse(msg.data) as Evt;
        setEvents((arr) => [...arr, evt]);
        if (evt.type === 'turn_done') setBusy(false);
      } catch {/* ignore */}
    };
    es.onerror = () => { /* heartbeat or disconnect — let auto-retry handle it */ };
    return () => es.close();
  }, [session?.id]);

  const send = async () => {
    if (!session || busy || !input.trim()) return;
    setBusy(true);
    const content = input;
    setInput('');
    try {
      await api('/agent/sessions/' + session.id + '/messages', {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
    } catch (e) {
      setEvents((arr) => [...arr, { type: 'error', message: String(e) }]);
      setBusy(false);
    }
  };

  const approve = async (toolCallId: string, approved: boolean) => {
    if (!session) return;
    await api('/agent/sessions/' + session.id + '/approve', {
      method: 'POST',
      body: JSON.stringify({ tool_call_id: toolCallId, approved }),
    });
  };

  // Map results to their tool_call_start ids for the renderer
  const resultsById = useMemo(() => {
    const m: Record<string, Extract<Evt, { type: 'tool_result' }>> = {};
    for (const e of events) {
      if (e.type === 'tool_result') m[e.id] = e;
    }
    return m;
  }, [events]);

  const approvalsById = useMemo(() => {
    const m: Record<string, 'pending' | 'approved' | 'rejected'> = {};
    for (const e of events) {
      if (e.type === 'tool_pending_approval') m[e.id] = 'pending';
      else if (e.type === 'tool_approved') m[e.id] = 'approved';
      else if (e.type === 'tool_rejected') m[e.id] = 'rejected';
    }
    return m;
  }, [events]);

  return (
    <div className="h-full flex flex-col -my-10 -mx-10">
      {/* ── Header ──────────────────────────────────────── */}
      <header className="px-10 pt-8 pb-5 border-b border-white/[0.05] flex items-baseline gap-4">
        <h1 className="text-2xl font-semibold tracking-tight gradient-text">Chat with Lucy</h1>
        <div className="ml-auto flex items-center gap-3">
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className="text-[12px] font-mono bg-black/40 border border-white/[0.06] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-violet-400/40"
            disabled={busy}
          >
            <option value="ollama">ollama (local)</option>
            <option value="groq">groq</option>
            <option value="gemini">gemini</option>
            <option value="openrouter">openrouter</option>
            <option value="cerebras">cerebras</option>
            <option value="mistral">mistral</option>
          </select>
          <label className="flex items-center gap-2 text-[11px] text-zinc-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={confirmMode}
              onChange={(e) => setConfirmMode(e.target.checked)}
              disabled={busy}
              className="accent-violet-500"
            />
            Confirm before each tool
          </label>
          {session && (
            <span className="text-[10px] font-mono text-zinc-500 truncate max-w-[28ch]">
              {session.workspace}
            </span>
          )}
        </div>
      </header>

      {/* ── Transcript ──────────────────────────────────── */}
      <div ref={transcriptRef} className="flex-1 overflow-auto px-10 py-8 space-y-5">
        {events.length === 0 ? <EmptyState /> : null}
        {events.map((e, i) => (
          <EventBlock
            key={i}
            evt={e}
            result={e.type === 'tool_call_start' ? resultsById[e.id] : undefined}
            approval={e.type === 'tool_pending_approval' ? approvalsById[e.id] : undefined}
            onApprove={(ok) => approve('id' in e ? (e as { id: string }).id : '', ok)}
          />
        ))}
        {busy && <TypingIndicator />}
      </div>

      {/* ── Composer ────────────────────────────────────── */}
      <div className="px-10 pb-8">
        <div className="glass p-3 flex items-end gap-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder={session ? 'Ask Lucy to do something… (Enter to send)' : 'Spinning up Lucy…'}
            rows={2}
            disabled={!session || busy}
            className="flex-1 resize-none bg-transparent text-sm placeholder:text-zinc-600 focus:outline-none px-3 py-2 disabled:opacity-50"
          />
          <button
            onClick={send}
            disabled={!session || busy || !input.trim()}
            className="btn-primary !px-4 !py-2.5"
            aria-label="Send"
          >
            <SendIcon size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Subcomponents ─────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center py-12">
      <LucyMark size={56} />
      <p className="mt-6 text-zinc-300 text-base max-w-md">
        Lucy is ready. Try <span className="text-zinc-100">"List the files in this workspace"</span>{' '}
        or <span className="text-zinc-100">"Create a hello.py and run it"</span>.
      </p>
      <p className="mt-2 text-zinc-500 text-sm">She'll ask before running anything that touches your machine.</p>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-3">
      <LucyMark size={28} />
      <div className="flex items-center gap-1.5">
        <span className="dot bg-zinc-400 animate-pulse-soft" style={{ animationDelay: '0ms' }} />
        <span className="dot bg-zinc-400 animate-pulse-soft" style={{ animationDelay: '180ms' }} />
        <span className="dot bg-zinc-400 animate-pulse-soft" style={{ animationDelay: '360ms' }} />
      </div>
    </div>
  );
}

function EventBlock({
  evt, result, approval, onApprove,
}: {
  evt: Evt;
  result?: Extract<Evt, { type: 'tool_result' }>;
  approval?: 'pending' | 'approved' | 'rejected';
  onApprove: (ok: boolean) => void;
}) {
  switch (evt.type) {
    case 'user_message':
      return (
        <div className="flex justify-end">
          <div className="max-w-[80%] px-4 py-3 rounded-2xl rounded-br-md bg-gradient-brand-soft border border-white/[0.06] text-zinc-100 whitespace-pre-wrap">
            {evt.content}
          </div>
        </div>
      );

    case 'assistant_text':
      return (
        <div className="flex items-start gap-3">
          <LucyMark size={28} className="shrink-0 mt-0.5" />
          <div className="max-w-[85%] text-zinc-200 leading-relaxed whitespace-pre-wrap">{evt.content}</div>
        </div>
      );

    case 'final_answer':
      return (
        <div className="flex items-start gap-3">
          <LucyMark size={28} className="shrink-0 mt-0.5" />
          <div className="max-w-[85%] px-4 py-3 rounded-2xl rounded-tl-md border border-emerald-400/15 bg-emerald-500/[0.04] text-zinc-100 whitespace-pre-wrap">
            {evt.content}
          </div>
        </div>
      );

    case 'tool_call_start':
      return <ToolCard evt={evt} result={result} approval={approval} onApprove={onApprove} />;

    case 'tool_pending_approval':
    case 'tool_approved':
    case 'tool_rejected':
    case 'tool_result':
      return null;  // Folded into the matching ToolCard

    case 'iteration_limit':
      return <Bare tone="warn">Lucy hit her step limit ({evt.limit}). Send another message to continue.</Bare>;

    case 'error':
      return <Bare tone="error">{evt.message}</Bare>;

    case 'turn_done':
    case 'stream_open':
      return null;
  }
}

function Bare({ tone, children }: { tone: 'warn' | 'error'; children: React.ReactNode }) {
  const cls = tone === 'error'
    ? 'bg-rose-500/[0.06] border-rose-400/20 text-rose-200'
    : 'bg-amber-500/[0.06] border-amber-400/20 text-amber-200';
  return (
    <div className={'flex items-start gap-2 px-4 py-2.5 rounded-xl border text-sm ' + cls}>
      <AlertIcon size={14} className="mt-0.5" />
      <div>{children}</div>
    </div>
  );
}

function ToolCard({
  evt, result, approval, onApprove,
}: {
  evt: Extract<Evt, { type: 'tool_call_start' }>;
  result?: Extract<Evt, { type: 'tool_result' }>;
  approval?: 'pending' | 'approved' | 'rejected';
  onApprove: (ok: boolean) => void;
}) {
  const [open, setOpen] = useState(true);

  const meta = TOOL_META[evt.name] ?? { Icon: SparkleIcon, label: evt.name };

  const headline = useMemo(() => describe(evt.name, evt.args), [evt.name, evt.args]);

  const status: 'pending' | 'approved' | 'rejected' | 'done' | 'fail' | 'running' =
    approval === 'pending' ? 'pending'
    : approval === 'rejected' ? 'rejected'
    : result ? (result.ok ? 'done' : 'fail')
    : 'running';

  const ring = {
    pending:  'border-violet-400/30 bg-violet-500/[0.06]',
    rejected: 'border-zinc-500/30 bg-zinc-500/[0.04]',
    done:     'border-emerald-400/20 bg-emerald-500/[0.04]',
    fail:     'border-rose-400/20 bg-rose-500/[0.04]',
    running:  'border-white/[0.08] bg-white/[0.02]',
    approved: 'border-white/[0.08] bg-white/[0.02]',
  }[status];

  return (
    <div className={'rounded-2xl border ' + ring}>
      <div
        className="px-4 py-3 flex items-center gap-3 cursor-pointer"
        onClick={() => setOpen((v) => !v)}
      >
        <meta.Icon size={16} />
        <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">{meta.label}</span>
        <span className="flex-1 truncate font-mono text-[13px] text-zinc-200">{headline}</span>
        <StatusChip status={status} />
        <ChevronDownIcon
          size={14}
          className={'text-zinc-500 transition-transform ' + (open ? '' : '-rotate-90')}
        />
      </div>

      {open && (
        <div className="border-t border-white/[0.06] px-4 py-3 space-y-3">
          {/* args preview */}
          <ArgsBlock name={evt.name} args={evt.args} />

          {/* approval bar */}
          {status === 'pending' && (
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.05]">
              <span className="text-xs text-violet-300">Lucy is waiting for your approval.</span>
              <div className="flex gap-2">
                <button onClick={() => onApprove(false)} className="btn-ghost text-[12px] !py-1.5">
                  <XIcon size={12} /> Reject
                </button>
                <button onClick={() => onApprove(true)} className="btn-primary text-[12px] !py-1.5 !px-3">
                  <CheckIcon size={12} /> Approve
                </button>
              </div>
            </div>
          )}

          {/* result */}
          {result && (
            <details open className="text-xs">
              <summary className="cursor-pointer text-[11px] uppercase tracking-wider text-zinc-500 hover:text-zinc-300">
                Output
              </summary>
              <ResultBody name={evt.name} result={result} />
            </details>
          )}
        </div>
      )}
    </div>
  );
}

const TOOL_META: Record<string, { Icon: React.ComponentType<{ size?: number }>; label: string }> = {
  bash:         { Icon: TerminalIcon, label: 'shell' },
  read_file:    { Icon: FileIcon,     label: 'read' },
  write_file:   { Icon: FileIcon,     label: 'write' },
  edit_file:    { Icon: FileIcon,     label: 'edit' },
  glob_files:   { Icon: SearchIcon,   label: 'glob' },
  grep:         { Icon: SearchIcon,   label: 'grep' },
  gh:           { Icon: GitHubIcon,   label: 'gh' },
  final_answer: { Icon: ChatIcon,     label: 'reply' },
};

function describe(name: string, args: Record<string, unknown>): string {
  switch (name) {
    case 'bash':         return `$ ${args.command ?? ''}`;
    case 'read_file':    return String(args.path ?? '');
    case 'write_file':   return String(args.path ?? '');
    case 'edit_file':    return String(args.path ?? '');
    case 'glob_files':   return String(args.pattern ?? '');
    case 'grep':         return String(args.pattern ?? '');
    case 'gh':           return 'gh ' + (Array.isArray(args.args) ? (args.args as unknown[]).join(' ') : '');
    case 'final_answer': return String(args.summary ?? '').slice(0, 80);
    default:             return JSON.stringify(args).slice(0, 100);
  }
}

function StatusChip({ status }: { status: 'pending' | 'approved' | 'rejected' | 'done' | 'fail' | 'running' }) {
  const map = {
    pending:  { label: 'waiting',  cls: 'bg-violet-500/15 text-violet-200 border-violet-400/30' },
    approved: { label: 'approved', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/20' },
    rejected: { label: 'rejected', cls: 'bg-zinc-500/15 text-zinc-300 border-zinc-400/20' },
    done:     { label: 'done',     cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/20' },
    fail:     { label: 'failed',   cls: 'bg-rose-500/15 text-rose-300 border-rose-400/20' },
    running:  { label: 'running',  cls: 'bg-white/[0.06] text-zinc-300 border-white/[0.1]' },
  }[status];
  return (
    <span className={'shrink-0 text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md border ' + map.cls}>
      {map.label}
    </span>
  );
}

function ArgsBlock({ name, args }: { name: string; args: Record<string, unknown> }) {
  if (name === 'edit_file') {
    const old_s = String(args.old_string ?? '');
    const new_s = String(args.new_string ?? '');
    return (
      <pre className="text-[11px] font-mono p-3 rounded-lg bg-black/40 border border-white/[0.05] overflow-x-auto">
        <div className="text-rose-300/80">- {old_s.split('\n').join('\n- ')}</div>
        <div className="text-emerald-300/80">+ {new_s.split('\n').join('\n+ ')}</div>
      </pre>
    );
  }
  if (name === 'write_file') {
    const content = String(args.content ?? '');
    return (
      <pre className="text-[11px] font-mono p-3 rounded-lg bg-black/40 border border-white/[0.05] overflow-x-auto whitespace-pre-wrap">
        {content.slice(0, 800)}{content.length > 800 ? `\n… (${content.length - 800} more chars)` : ''}
      </pre>
    );
  }
  return null;
}

function ResultBody({ name, result }: { name: string; result: Extract<Evt, { type: 'tool_result' }> }) {
  // edit/write display has a `diff` field — render it specially
  const display = result.display as Record<string, unknown> | null;
  const diff = display && typeof display.diff === 'string' ? display.diff : null;

  if (diff && (name === 'edit_file' || name === 'write_file')) {
    return (
      <pre className="mt-2 text-[11px] font-mono p-3 rounded-lg bg-black/40 border border-white/[0.05] overflow-x-auto whitespace-pre">
        {diff.split('\n').map((line, i) => (
          <div
            key={i}
            className={
              line.startsWith('+') && !line.startsWith('+++') ? 'text-emerald-300/80'
              : line.startsWith('-') && !line.startsWith('---') ? 'text-rose-300/80'
              : line.startsWith('@@') ? 'text-violet-300/80'
              : 'text-zinc-400'
            }
          >
            {line || ' '}
          </div>
        ))}
      </pre>
    );
  }

  return (
    <pre className={
      'mt-2 text-[11px] font-mono p-3 rounded-lg bg-black/40 border border-white/[0.05] overflow-x-auto whitespace-pre-wrap break-words ' +
      (result.ok ? 'text-zinc-300' : 'text-rose-200')
    }>
      {result.output}
    </pre>
  );
}
