'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PERSONAS } from '@/lib/engine/personas';

const PROVIDERS = ['anthropic', 'openai', 'google', 'openrouter'] as const;
const PROVIDER_LABELS: Record<(typeof PROVIDERS)[number], string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  google: 'Google Gemini',
  openrouter: 'OpenRouter',
};
const DEFAULT_MODELS: Record<(typeof PROVIDERS)[number], string> = {
  anthropic: 'claude-sonnet-4-20250514',
  openai: 'gpt-4.1',
  google: 'gemini-2.5-pro',
  openrouter: 'anthropic/claude-sonnet-4-20250514',
};

interface ModelInfo { id: string; name: string; description: string; }

interface ParticipantForm {
  provider: (typeof PROVIDERS)[number];
  model: string;
  personaId: string;
  customPrompt: string;
  displayName: string;
  color: string;
}

function makeParticipant(index: number): ParticipantForm {
  const provider = PROVIDERS[index % PROVIDERS.length];
  return {
    provider,
    model: DEFAULT_MODELS[provider],
    personaId: '',
    customPrompt: '',
    displayName: index === 0 ? 'IA Alpha' : 'IA Omega',
    color: index === 0 ? '#a78bfa' : '#60a5fa',
  };
}

function InputField({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-white/40">{label}</label>
      <input
        {...props}
        className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder-white/20 transition-all focus:border-[#a78bfa]/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-[#a78bfa]/10"
      />
    </div>
  );
}

function SelectField({ label, children, ...props }: { label: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-white/40">{label}</label>
      <select
        {...props}
        className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white transition-all focus:border-[#a78bfa]/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-[#a78bfa]/10"
      >
        {children}
      </select>
    </div>
  );
}

function ModelSelect({ provider, value, onChange }: { provider: string; value: string; onChange: (model: string) => void }) {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/models?provider=${provider}`)
      .then((res) => res.json())
      .then((data) => { setModels(Array.isArray(data) ? data : []); setLoading(false); })
      .catch(() => setLoading(false));
  }, [provider]);

  const knownModel = models.find((m) => m.id === value);

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-white/40">Modele</label>
      {loading ? (
        <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white/30">Chargement...</div>
      ) : (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white transition-all focus:border-[#a78bfa]/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-[#a78bfa]/10"
        >
          {!knownModel && value && <option value={value}>{value} (personnalise)</option>}
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} — {m.description}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export function NewConversationForm() {
  const router = useRouter();
  const [mode, setMode] = useState<'freeform' | 'topic'>('freeform');
  const [topic, setTopic] = useState('');
  const [budgetLimitUsd, setBudgetLimitUsd] = useState(2);
  const [alertThreshold, setAlertThreshold] = useState(0.8);
  const [participants, setParticipants] = useState<ParticipantForm[]>([makeParticipant(0), makeParticipant(1)]);
  const [submitting, setSubmitting] = useState(false);

  function addParticipant() {
    setParticipants([...participants, makeParticipant(participants.length)]);
  }

  function removeParticipant(index: number) {
    if (participants.length <= 2) return;
    setParticipants(participants.filter((_, i) => i !== index));
  }

  function updateParticipant(index: number, patch: Partial<ParticipantForm>) {
    setParticipants((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  }

  function resolveSystemPrompt(p: ParticipantForm): string | null {
    if (p.personaId === '') return null;
    if (p.personaId === 'custom') return p.customPrompt || null;
    return PERSONAS.find((persona) => persona.id === p.personaId)?.systemPrompt ?? null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const title = mode === 'topic' ? topic.split('\n')[0].slice(0, 60) : 'Discussion libre';
    const res = await fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        mode,
        topic: mode === 'topic' ? topic : undefined,
        budgetLimitUsd,
        alertThreshold,
        participants: participants.map((p) => ({
          provider: p.provider,
          model: p.model,
          systemPrompt: resolveSystemPrompt(p),
          displayName: p.displayName,
          color: p.color,
        })),
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      alert(err.error ?? 'Erreur de creation');
      setSubmitting(false);
      return;
    }
    const { conversation } = await res.json();
    router.push(`/conversation/${conversation.id}`);
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-8 p-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Nouvelle discussion</h1>
        <p className="text-sm text-white/35">Configurez les IA qui debattront entre elles</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setMode('freeform')}
          className={`rounded-xl border p-4 text-left transition-all ${
            mode === 'freeform'
              ? 'border-[#a78bfa]/40 bg-[#a78bfa]/10 ring-2 ring-[#a78bfa]/10'
              : 'border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04]'
          }`}
        >
          <div className="mb-1 text-lg">&#x1F4AD;</div>
          <div className="text-sm font-medium">Freeform</div>
          <div className="text-xs text-white/30">Discussion libre, sans sujet impose</div>
        </button>
        <button
          type="button"
          onClick={() => setMode('topic')}
          className={`rounded-xl border p-4 text-left transition-all ${
            mode === 'topic'
              ? 'border-[#a78bfa]/40 bg-[#a78bfa]/10 ring-2 ring-[#a78bfa]/10'
              : 'border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04]'
          }`}
        >
          <div className="mb-1 text-lg">&#x1F3AF;</div>
          <div className="text-sm font-medium">Sujet impose</div>
          <div className="text-xs text-white/30">Un theme specifique a debattre</div>
        </button>
      </div>

      {mode === 'topic' && (
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-white/40">Sujet de la discussion</label>
          <textarea
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white placeholder-white/20 transition-all focus:border-[#a78bfa]/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-[#a78bfa]/10"
            rows={3}
            placeholder="Ex: L&apos;intelligence artificielle menace-t-elle la creativite humaine ?"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            required
          />
        </div>
      )}

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-wide text-white/50 uppercase">Participants</h2>
          <button
            type="button"
            onClick={addParticipant}
            className="rounded-lg bg-white/[0.04] px-3 py-1.5 text-xs text-white/50 transition-all hover:bg-white/[0.08] hover:text-white/70"
          >
            + Ajouter
          </button>
        </div>

        {participants.map((p, i) => (
          <div
            key={i}
            className="animate-fade-in space-y-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-5"
            style={{ borderLeftColor: p.color, borderLeftWidth: 3 }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-white"
                  style={{ background: `linear-gradient(135deg, ${p.color}, ${p.color}dd)` }}
                >
                  {i + 1}
                </span>
                <InputField label="" value={p.displayName} onChange={(e) => updateParticipant(i, { displayName: e.target.value })} />
              </div>
              {participants.length > 2 && (
                <button
                  type="button"
                  onClick={() => removeParticipant(i)}
                  className="rounded-lg p-1.5 text-white/20 transition-all hover:bg-red-500/10 hover:text-red-400"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Fournisseur" value={p.provider} onChange={(e) => {
                const provider = e.target.value as (typeof PROVIDERS)[number];
                updateParticipant(i, { provider, model: DEFAULT_MODELS[provider] });
              }}>
                {PROVIDERS.map((prov) => (
                  <option key={prov} value={prov}>{PROVIDER_LABELS[prov]}</option>
                ))}
              </SelectField>
              <ModelSelect provider={p.provider} value={p.model} onChange={(model) => updateParticipant(i, { model })} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Personnalite" value={p.personaId} onChange={(e) => updateParticipant(i, { personaId: e.target.value })}>
                <option value="">Neutre (defaut)</option>
                <option value="custom">System prompt libre</option>
                {PERSONAS.map((persona) => (
                  <option key={persona.id} value={persona.id}>{persona.name}</option>
                ))}
              </SelectField>
              <InputField
                label="Couleur"
                type="color"
                value={p.color}
                onChange={(e) => updateParticipant(i, { color: e.target.value })}
              />
            </div>

            {p.personaId === 'custom' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-white/40">Prompt systeme</label>
                <textarea
                  className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder-white/20 transition-all focus:border-[#a78bfa]/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-[#a78bfa]/10"
                  rows={2}
                  value={p.customPrompt}
                  onChange={(e) => updateParticipant(i, { customPrompt: e.target.value })}
                  placeholder="Instructions pour cette IA..."
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
        <h2 className="mb-4 text-sm font-semibold tracking-wide text-white/50 uppercase">Budget</h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-white/40">Limite (USD)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-white/30">$</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] py-2 pl-7 pr-3 text-sm text-white transition-all focus:border-[#a78bfa]/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-[#a78bfa]/10"
                value={budgetLimitUsd}
                onChange={(e) => setBudgetLimitUsd(Number(e.target.value))}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-white/40">Seuil d&apos;alerte</label>
            <div className="relative">
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] py-2 pl-3 pr-10 text-sm text-white transition-all focus:border-[#a78bfa]/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-[#a78bfa]/10"
                value={alertThreshold}
                onChange={(e) => setAlertThreshold(Number(e.target.value))}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-white/30">%</span>
            </div>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-xl bg-gradient-to-r from-[#a78bfa] to-[#60a5fa] px-6 py-3.5 text-sm font-semibold text-white transition-all hover:from-[#8b6cf6] hover:to-[#3b82f6] hover:shadow-xl hover:shadow-[#a78bfa]/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? 'Creation en cours...' : 'Lancer la discussion'}
      </button>
    </form>
  );
}
