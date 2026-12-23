import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, RotateCcw, AlertCircle, Sparkles } from 'lucide-react';
import type { ChatMessage, SavedMap, TravelDocument, Trip, VehicleService } from '../types';
import { getExpiryStatus } from '../lib/dateUtils';
import { MarkdownText } from './MarkdownText';
import { apiUrl } from '../lib/api';

interface AssistantViewProps {
  trips: Trip[];
  documents: TravelDocument[];
  services: VehicleService[];
  savedMaps: SavedMap[];
  queuedPrompt: string | null;
  onConsumeQueuedPrompt: () => void;
}

const CHAT_STORAGE_KEY = 'autocompanion_assistant_messages_v1';

const STARTER_PROMPTS = [
  'Which of my documents or vehicle services need renewal soon?',
  'Give me a pre-departure inspection checklist for a 500 km road trip.',
  'What documents (RC, Insurance, PUC, DL) must I carry for highway travel?',
  'Summarize my saved trips and downloaded offline maps.',
];

function loadSavedMessages(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-40);
  } catch {
    return [];
  }
}

export function AssistantView({
  trips,
  documents,
  services,
  savedMaps,
  queuedPrompt,
  onConsumeQueuedPrompt,
}: AssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSavedMessages());
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    if (!loading) {
      setElapsedSec(0);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 100) / 10);
    }, 200);
    return () => window.clearInterval(timer);
  }, [loading]);

  const buildContextSummary = () => {
    const tripLines = trips
      .slice(0, 8)
      .map(
        (t) =>
          `- Trip: ${t.title} (${t.origin} -> ${t.destination}, ${t.days}d, ${t.vehicleMode}, starts ${t.startDate || 'TBD'}, status: ${t.status})`
      );
    const docLines = documents.slice(0, 12).map((d) => {
      const exp = getExpiryStatus(d.expiryDate);
      return `- Doc: ${d.title} (${d.category}, number: ${d.docNumber || 'n/a'}, expiry: ${d.expiryDate || 'none'} — ${exp.label})`;
    });
    const serviceLines = services.slice(0, 12).map((s) => {
      const exp = getExpiryStatus(s.expiryDate);
      return `- Service: ${s.vehicleName} / ${s.serviceName} (last: ${s.serviceDate || 'n/a'}, due: ${s.expiryDate || 'none'} — ${exp.label})`;
    });
    const mapLines = savedMaps
      .slice(0, 8)
      .map((m) => `- Offline Map: ${m.title} (${m.origin} -> ${m.destination}, ${m.distanceText})`);

    return [...tripLines, ...docLines, ...serviceLines, ...mapLines].join('\n');
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    const assistantMsgId = `a_${Date.now() + 1}`;
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const response = await fetch(apiUrl('/api/assistant/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stream: true,
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          contextSummary: buildContextSummary(),
        }),
      });

      const contentType = response.headers.get('content-type') || '';

      if (contentType.includes('text/event-stream') && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let streamedText = '';
        let receivedDone = false;

        setMessages((prev) => [
          ...prev,
          { id: assistantMsgId, role: 'assistant', content: '' },
        ]);

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const line = frame.trim();
            if (!line.startsWith('data:')) continue;
            const rawJson = line.slice(5).trim();
            if (!rawJson) continue;
            const evt = JSON.parse(rawJson) as {
              type?: string;
              text?: string;
              reply?: string;
              error?: string;
            };
            if (evt.type === 'delta' && evt.text) {
              streamedText += evt.text;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: streamedText } : m
                )
              );
            } else if (evt.type === 'error') {
              throw new Error(evt.error || 'Assistant could not respond.');
            } else if (evt.type === 'done') {
              receivedDone = true;
              const finalText = String(evt.reply || streamedText).trim();
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: finalText } : m
                )
              );
            }
          }
        }

        if (!receivedDone && !streamedText.trim()) {
          setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
          throw new Error('The connection closed before a reply arrived. Please try again.');
        }
      } else {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Assistant could not respond.');
        }

        setMessages((prev) => [
          ...prev,
          {
            id: assistantMsgId,
            role: 'assistant',
            content: String(data.reply || ''),
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) =>
        prev.filter((m) => !(m.id === assistantMsgId && !m.content.trim()))
      );
      setError(err instanceof Error ? err.message : 'Failed to reach assistant.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (queuedPrompt) {
      void sendMessage(queuedPrompt);
      onConsumeQueuedPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl flex flex-col h-[calc(100vh-11rem)] lg:h-[calc(100vh-8.5rem)] min-h-[460px] shadow-xs overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 bg-gradient-to-r from-slate-900 via-blue-900 to-teal-800 text-white flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold">
              Trip & Compliance AI Assistant
            </h2>
            <p className="text-xs text-sky-200 truncate">
              Connected to {trips.length} trips · {documents.length} docs · {services.length} services ·{' '}
              {savedMaps.length} offline maps
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setError(null);
              sessionStorage.removeItem(CHAT_STORAGE_KEY);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-white/10 border border-white/25 rounded-lg hover:bg-white/20 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New chat</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        {messages.length === 0 ? (
          <div className="max-w-xl mx-auto py-8 space-y-6 text-center">
            <div className="space-y-2">
              <h3 className="font-display text-xl font-semibold text-slate-900">
                Ask anything about your rides, routes, or paperwork
              </h3>
              <p className="text-sm text-slate-500">
                The assistant reads your trips, RC/Insurance/PUC/DL documents, service logs, and offline maps to give tailored answers.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="p-3.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-xl hover:border-sky-300 hover:bg-sky-50/60 hover:text-sky-800 transition-colors leading-relaxed"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'assistant' && !msg.content.trim()) return null;
            return (
              <div
                key={msg.id}
                className={`animate-view-enter flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-blue-700 to-sky-600 text-white text-sm leading-relaxed'
                      : 'bg-slate-50 border border-slate-200 text-slate-900'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <MarkdownText content={msg.content} />
                  )}
                </div>
              </div>
            );
          })
        )}

        {loading &&
          !messages.some(
            (m) => m.role === 'assistant' && m.content.trim().length > 0 && m.id === messages[messages.length - 1]?.id
          ) && (
            <div className="flex justify-start">
              <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-2.5 inline-flex items-center gap-2.5 text-xs text-sky-900">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-700" />
                <span>Thinking...</span>
                <span className="font-mono tabular-nums text-sky-700">
                  {elapsedSec.toFixed(1)}s
                </span>
              </div>
            </div>
          )}

        {error && (
          <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="p-4 border-t border-slate-200 bg-slate-50/60 flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about services, renewals, charging stops, or routes..."
          className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-700 to-teal-600 rounded-xl hover:opacity-95 disabled:opacity-50 transition-all whitespace-nowrap shrink-0"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
