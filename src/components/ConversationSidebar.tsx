'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface ConversationSummary {
  id: string;
  title: string;
  status: string;
  totalCostUsd: number;
}

const STATUS_COLORS: Record<string, string> = {
  running: 'bg-emerald-500',
  paused: 'bg-amber-500',
  stopped: 'bg-slate-500',
  budget_paused: 'bg-red-500',
};

const STATUS_LABELS: Record<string, string> = {
  running: 'running',
  paused: 'pause',
  stopped: 'stop',
  budget_paused: 'budget',
};

export function ConversationSidebar({ activeId }: { activeId?: string }) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);

  const fetchConversations = () => {
    fetch('/api/conversations')
      .then((res) => res.json())
      .then(setConversations);
  };

  useEffect(() => {
    fetchConversations();
  }, []);

  async function deleteConversation(id: string) {
    if (!confirm('Supprimer cette conversation ?')) return;
    await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
    fetchConversations();
    if (activeId === id) {
      window.location.href = '/';
    }
  }

  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col border-r border-white/[0.06] bg-[#0c0c14]">
      <div className="border-b border-white/[0.06] p-4">
        <h2 className="text-sm font-semibold tracking-wide text-white/40 uppercase">IA vs IA</h2>
      </div>

      <div className="p-3">
        <Link
          href="/"
          className="flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#a78bfa] to-[#60a5fa] px-4 py-2.5 text-sm font-medium text-white transition-all hover:from-[#8b6cf6] hover:to-[#3b82f6] hover:shadow-lg hover:shadow-[#a78bfa]/20 active:scale-[0.98]"
        >
          <span className="text-lg leading-none">+</span> Nouvelle discussion
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 pt-0">
        {conversations.length === 0 && (
          <p className="px-2 py-8 text-center text-sm text-white/20">
            Aucune discussion
          </p>
        )}
        <ul className="space-y-1">
          {conversations.map((c) => (
            <li key={c.id}>
              <Link
                href={`/conversation/${c.id}`}
                className={`group block rounded-lg p-3 transition-all hover:bg-white/[0.04] ${
                  c.id === activeId ? 'bg-white/[0.06] ring-1 ring-white/[0.06]' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_COLORS[c.status] ?? 'bg-slate-500'}`} />
                  <span className="truncate text-sm font-medium">{c.title}</span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <div className="flex items-center gap-2 pl-4 text-xs text-white/30">
                    <span>{STATUS_LABELS[c.status] ?? c.status}</span>
                    <span>·</span>
                    <span>${c.totalCostUsd.toFixed(4)}</span>
                  </div>
                  <button
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); void deleteConversation(c.id); }}
                    className="rounded p-0.5 text-white/15 transition-all hover:bg-red-500/10 hover:text-red-400"
                    title="Supprimer"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
                  </button>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="border-t border-white/[0.06] p-4 text-center text-xs text-white/15">
        IA vs IA v0.1
      </div>
    </aside>
  );
}
