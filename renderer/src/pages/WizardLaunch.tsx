import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, BACKEND_URL } from '../api';
import { StepHeader } from '../components/StepHeader';
import { LucyMark, ArrowLeftIcon, ArrowRightIcon, CheckIcon, AlertIcon } from '../icons';

type OllamaStatus = { installed: boolean };
type KeyStatus = { providers: Record<string, boolean> };
type ChatResp = { choices?: Array<{ message?: { content?: string } }> };
type Rec = { recommendation: { model_id: string } };

type Phase = 'picking' | 'running' | 'pass' | 'fail';

export function WizardLaunch() {
  const [phase, setPhase] = useState<Phase>('picking');
  const [provider, setProvider] = useState<string | null>(null);
  const [reply, setReply] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [modelId, setModelId] = useState<string | null>(null);
  const navigate = useNavigate();

  // Step 1: auto-pick provider — Ollama if installed, else first saved key
  useEffect(() => {
    (async () => {
      const ollama = await api<OllamaStatus>('/wizard/ollama/status');
      const keys = await api<KeyStatus>('/wizard/apikeys');
      let picked: string | null = null;
      if (ollama.installed) picked = 'ollama';
      else {
        const k = Object.entries(keys.providers).find(([, v]) => v);
        picked = k ? k[0] : null;
      }
      setProvider(picked);

      const rec = await api<Rec>('/wizard/recommend').catch(() => null);
      setModelId(rec?.recommendation.model_id ?? null);
    })();
  }, []);

  const runTest = async () => {
    if (!provider) return;
    setPhase('running');
    setReply('');
    setError(null);
    try {
      const r = await api<ChatResp>('/chat', {
        method: 'POST',
        body: JSON.stringify({
          provider_id: provider,
          messages: [{ role: 'user', content: 'Reply with the word READY in all caps and nothing else.' }],
          temperature: 0.0,
          max_tokens: 16,
        }),
      });
      const text = (r.choices?.[0]?.message?.content ?? '').trim();
      setReply(text);
      setPhase(text.toUpperCase().includes('READY') ? 'pass' : 'fail');
    } catch (e) {
      setError(String(e));
      setPhase('fail');
    }
  };

  const launch = async () => {
    // Mark wizard complete and jump to chat
    await fetch(`${BACKEND_URL}/wizard/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model_id: modelId,
        default_provider: provider ?? 'ollama',
        skipped_steps: [],
      }),
    }).catch(() => {});
    navigate('/chat');
  };

  return (
    <div>
      <StepHeader
        step="07"
        title="Say hello to Lucy."
        subtitle="One last check — Lucy will send herself a test prompt to confirm everything's wired up."
      />

      {provider === null ? (
        <div className="glass p-6 border-amber-400/20 bg-amber-500/[0.04] animate-slide-up">
          <div className="flex items-start gap-3">
            <AlertIcon size={20} className="text-amber-300 mt-0.5 shrink-0" />
            <div>
              <div className="font-medium text-amber-100">No provider configured yet</div>
              <p className="text-sm text-zinc-400 mt-1">
                Either install the inference engine (step 03) or add at least one free API key (step 06).
              </p>
              <div className="mt-3 flex gap-2">
                <Link to="/wizard/install" className="btn-ghost text-[12px]">← Install Ollama</Link>
                <Link to="/wizard/apikeys" className="btn-ghost text-[12px]">← Add API key</Link>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="glass p-7 animate-slide-up space-y-6">
          <div className="flex items-center gap-3 text-sm">
            <span className="text-zinc-500">Testing through</span>
            <span className="font-mono px-2.5 py-1 rounded-md bg-violet-500/15 border border-violet-400/20 text-violet-200">
              {provider}
            </span>
            {modelId && provider === 'ollama' && (
              <span className="font-mono text-zinc-500">· {modelId}</span>
            )}
          </div>

          {phase === 'picking' && (
            <button onClick={runTest} className="btn-primary">
              Run smoke test
              <ArrowRightIcon size={16} />
            </button>
          )}

          {phase === 'running' && (
            <div className="flex items-center gap-3 text-zinc-300">
              <LucyMark size={28} />
              <div className="flex items-center gap-1.5">
                <span className="dot bg-zinc-400 animate-pulse-soft" style={{ animationDelay: '0ms' }} />
                <span className="dot bg-zinc-400 animate-pulse-soft" style={{ animationDelay: '180ms' }} />
                <span className="dot bg-zinc-400 animate-pulse-soft" style={{ animationDelay: '360ms' }} />
              </div>
              <span className="text-sm text-zinc-500">Lucy is thinking…</span>
            </div>
          )}

          {(phase === 'pass' || phase === 'fail') && (
            <div className="flex items-start gap-3">
              <LucyMark size={28} className="shrink-0 mt-0.5" />
              <div className={
                'flex-1 px-4 py-3 rounded-2xl rounded-tl-md border ' +
                (phase === 'pass'
                  ? 'bg-emerald-500/[0.06] border-emerald-400/20 text-emerald-50'
                  : 'bg-rose-500/[0.06] border-rose-400/20 text-rose-50')
              }>
                <div className="font-mono text-sm whitespace-pre-wrap break-words">
                  {reply || error || '(no response)'}
                </div>
              </div>
            </div>
          )}

          {phase === 'pass' && (
            <div className="pt-2 border-t border-white/[0.05] flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm text-emerald-300">
                <CheckIcon size={14} /> Lucy is online.
              </span>
              <button onClick={launch} className="btn-primary">
                Launch Lucy <ArrowRightIcon size={16} />
              </button>
            </div>
          )}

          {phase === 'fail' && (
            <div className="pt-2 border-t border-white/[0.05] flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm text-rose-300">
                <AlertIcon size={14} /> Smoke test didn't pass.
              </span>
              <button onClick={runTest} className="btn-primary">Retry</button>
            </div>
          )}
        </div>
      )}

      <div className="mt-10 flex justify-start items-center animate-slide-up">
        <Link to="/wizard/apikeys" className="btn-ghost">
          <ArrowLeftIcon size={14} /> Back
        </Link>
      </div>
    </div>
  );
}
