'use client';

import { useEffect, useRef } from 'react';
import { useConversationStore, type Bubble } from '@/stores/conversationStore';
import { CostGauge } from './CostGauge';

function BubbleMessage({ bubble, isStreaming }: { bubble: Bubble; isStreaming: boolean }) {
  const prefix = bubble.displayName.slice(0, 2).toUpperCase();
  const hue = bubble.color ? parseInt(bubble.color.slice(1, 3), 16) : 260;

  return (
    <div className="animate-fade-in flex gap-3">
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
        style={{ background: `linear-gradient(135deg, ${bubble.color || '#a78bfa'}, ${bubble.color || '#60a5fa'}dd)` }}
      >
        {prefix}
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <span className="text-xs font-medium" style={{ color: bubble.color || '#a78bfa' }}>{bubble.displayName}</span>
          {isStreaming && <span className="text-xs text-white/30">ecrit...</span>}
        </div>
        <div className={`rounded-xl bg-white/[0.04] p-4 ring-1 ring-white/[0.06] ${isStreaming ? 'animate-pulse-glow' : ''}`}>
          <p className={`whitespace-pre-wrap text-sm leading-relaxed ${isStreaming ? 'streaming-cursor' : ''}`}>
            {bubble.content}
          </p>
        </div>
      </div>
    </div>
  );
}

export function ConversationView({ conversationId }: { conversationId: string }) {
  const { load, start, pause, resume, stop, status, bubbles, totalCostUsd, budgetLimitUsd, alertThreshold, error } =
    useConversationStore();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void load(conversationId);
  }, [conversationId, load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [bubbles.length]);

  const isRunning = status === 'running';

  return (
    <div className="flex h-screen flex-col">
      <div className="shrink-0 border-b border-white/[0.06] bg-[#0c0c14] px-6 py-4">
        <CostGauge totalCostUsd={totalCostUsd} budgetLimitUsd={budgetLimitUsd} alertThreshold={alertThreshold} />
      </div>

      <div className="flex items-center gap-3 border-b border-white/[0.06] bg-[#0c0c14] px-6 py-3">
        {(status === 'idle' || status === 'paused' || status === 'stopped') && (
          <button
            onClick={() => (status === 'paused' ? resume() : start())}
            className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#a78bfa] to-[#60a5fa] px-5 py-2 text-sm font-medium text-white transition-all hover:from-[#8b6cf6] hover:to-[#3b82f6] hover:shadow-lg hover:shadow-[#a78bfa]/20 active:scale-[0.98]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
            {status === 'paused' ? 'Reprendre' : 'Demarrer'}
          </button>
        )}
        {status === 'running' && (
          <button
            onClick={() => pause()}
            className="flex items-center gap-2 rounded-lg bg-amber-600/20 px-5 py-2 text-sm font-medium text-amber-400 transition-all hover:bg-amber-600/30 active:scale-[0.98]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>
            Pause
          </button>
        )}
        {status === 'budget_paused' && (
          <button
            onClick={() => resume(budgetLimitUsd * 2)}
            className="flex items-center gap-2 rounded-lg bg-red-600/20 px-5 py-2 text-sm font-medium text-red-400 transition-all hover:bg-red-600/30 active:scale-[0.98]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" /></svg>
            Doubler le budget
          </button>
        )}
        <button
          onClick={() => stop()}
          className="flex items-center gap-2 rounded-lg bg-white/[0.06] px-5 py-2 text-sm font-medium text-white/60 transition-all hover:bg-white/[0.10] hover:text-white/80 active:scale-[0.98]"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h12v12H6z" /></svg>
          Stop
        </button>

        {error && (
          <span className="ml-auto rounded-lg bg-red-500/10 px-3 py-1 text-sm text-red-400">{error}</span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {bubbles.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-4 text-4xl opacity-30">&#x1F916;</div>
            <p className="text-sm text-white/25">
              {status === 'running' ? "Les IA reflechissent..." : "Appuie sur Demarrer pour lancer la discussion"}
            </p>
          </div>
        )}
        <div className="mx-auto max-w-3xl space-y-4">
          {bubbles.map((b, i) => (
            <BubbleMessage key={b.id} bubble={b} isStreaming={isRunning && i === bubbles.length - 1} />
          ))}
        </div>
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
