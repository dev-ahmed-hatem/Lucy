import { useRef, useState } from 'react';
import { api } from '../api';
import { LucyMark, SendIcon } from '../icons';

type ChatResp = { choices?: Array<{ message?: { content?: string } }> };

type Turn = { role: 'user' | 'assistant' | 'error'; content: string };

const PROVIDERS = [
  { id: 'ollama',     label: 'Ollama (local)' },
  { id: 'groq',       label: 'Groq · free' },
  { id: 'gemini',     label: 'Gemini · free' },
  { id: 'openrouter', label: 'OpenRouter · free' },
  { id: 'cerebras',   label: 'Cerebras · free' },
  { id: 'mistral',    label: 'Mistral · free' },
];

export function ChatPlaceholder() {
  const [provider, setProvider] = useState('ollama');
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setTurns((t) => [...t, { role: 'user', content: text }]);
    setInput('');
    setBusy(true);
    try {
      const r = await api<ChatResp>('/chat', {
        method: 'POST',
        body: JSON.stringify({
          provider_id: provider,
          messages: [{ role: 'user', content: text }],
        }),
      });
      const reply = r.choices?.[0]?.message?.content ?? '(empty response)';
      setTurns((t) => [...t, { role: 'assistant', content: reply }]);
    } catch (e) {
      setTurns((t) => [...t, { role: 'error', content: String(e) }]);
    } finally {
      setBusy(false);
      taRef.current?.focus();
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="h-full flex flex-col -my-10 -mx-10 px-10 py-10">
      <header className="mb-8 animate-slide-up">
        <div className="flex items-center gap-3 mb-3">
          <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-zinc-500">
            Smoke test
          </span>
          <span className="h-px flex-1 bg-gradient-to-r from-white/[0.12] to-transparent" />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight gradient-text leading-[1.1]">
          Say hi to Lucy.
        </h1>
        <p className="mt-2 text-zinc-400 max-w-xl">
          Lightweight chat to confirm Lucy can reach a model. The full agent loop comes online once OpenHands is wired in.
        </p>
      </header>

      {/* Provider chips */}
      <div className="mb-5 flex flex-wrap gap-2 animate-slide-up">
        {PROVIDERS.map((p) => (
          <button
            key={p.id}
            onClick={() => setProvider(p.id)}
            className={
              'text-[11px] px-3 py-1.5 rounded-full border transition-colors font-mono ' +
              (provider === p.id
                ? 'bg-gradient-brand text-white border-transparent shadow-glow-sm'
                : 'bg-white/[0.02] border-white/[0.06] text-zinc-400 hover:text-zinc-100 hover:border-white/[0.12]')
            }
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Conversation */}
      <div className="flex-1 overflow-auto glass p-6 space-y-5 animate-slide-up">
        {turns.length === 0 ? (
          <Empty />
        ) : (
          turns.map((t, i) => <Bubble key={i} turn={t} />)
        )}
        {busy && <TypingIndicator />}
      </div>

      {/* Composer */}
      <div className="mt-5 glass p-3 animate-slide-up">
        <div className="flex items-end gap-3">
          <textarea
            ref={taRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            rows={2}
            placeholder="Ask Lucy something… (Enter to send, Shift+Enter for newline)"
            className="flex-1 resize-none bg-transparent text-sm placeholder:text-zinc-600 focus:outline-none px-3 py-2"
          />
          <button
            onClick={send}
            disabled={busy || !input.trim()}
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

function Empty() {
  return (
    <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center py-12">
      <LucyMark size={48} />
      <p className="mt-5 text-zinc-400 text-sm max-w-sm">
        Pick a provider above and send Lucy a message. Try{' '}
        <span className="text-zinc-200">"Reverse a string in Python"</span> to start.
      </p>
    </div>
  );
}

function Bubble({ turn }: { turn: Turn }) {
  if (turn.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] px-4 py-3 rounded-2xl rounded-br-md bg-gradient-brand-soft border border-white/[0.06] text-zinc-100 whitespace-pre-wrap">
          {turn.content}
        </div>
      </div>
    );
  }
  if (turn.role === 'error') {
    return (
      <div className="flex items-start gap-3">
        <span className="shrink-0 mt-1 h-6 w-6 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-300 flex items-center justify-center text-[10px] font-bold">!</span>
        <div className="text-sm text-rose-200 font-mono whitespace-pre-wrap break-all">
          {turn.content}
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-3">
      <LucyMark size={28} className="shrink-0 mt-0.5" />
      <div className="max-w-[80%] text-zinc-200 leading-relaxed whitespace-pre-wrap">
        {turn.content}
      </div>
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
