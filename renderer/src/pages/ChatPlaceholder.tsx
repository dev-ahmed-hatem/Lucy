import { useState } from 'react';
import { api } from '../api';

type ChatResp = { choices?: Array<{ message?: { content?: string } }> };

export function ChatPlaceholder() {
  const [input, setInput] = useState('Write a Python function that reverses a string.');
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);
  const [provider, setProvider] = useState('ollama');

  const send = async () => {
    setBusy(true);
    setOut('');
    try {
      const r = await api<ChatResp>('/chat', {
        method: 'POST',
        body: JSON.stringify({
          provider_id: provider,
          messages: [
            { role: 'system', content: 'You are AHO, a coding assistant.' },
            { role: 'user', content: input },
          ],
        }),
      });
      setOut(r.choices?.[0]?.message?.content ?? JSON.stringify(r, null, 2));
    } catch (e) {
      setOut(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <h2 className="text-2xl font-semibold mb-2">Chat (smoke test)</h2>
      <p className="text-slate-400 mb-6">
        Placeholder until the OpenHands agent runtime is wired in. Confirms the LLM router can reach a backend.
      </p>

      <div className="flex gap-2 mb-3 text-sm">
        <label className="text-slate-400">Provider:</label>
        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          className="bg-slate-900 border border-slate-800 rounded px-2 py-1"
        >
          <option value="ollama">ollama (local)</option>
          <option value="groq">groq (free)</option>
          <option value="gemini">gemini (free)</option>
          <option value="openrouter">openrouter (free)</option>
          <option value="cerebras">cerebras (free)</option>
          <option value="mistral">mistral (free)</option>
        </select>
      </div>

      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        rows={4}
        className="w-full bg-slate-900 border border-slate-800 rounded p-3 font-mono text-sm"
      />
      <button
        onClick={send}
        disabled={busy}
        className="mt-3 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded disabled:opacity-50"
      >
        {busy ? 'Thinking…' : 'Send'}
      </button>

      {out && (
        <pre className="mt-6 p-4 bg-slate-900 border border-slate-800 rounded whitespace-pre-wrap text-sm">{out}</pre>
      )}
    </div>
  );
}
