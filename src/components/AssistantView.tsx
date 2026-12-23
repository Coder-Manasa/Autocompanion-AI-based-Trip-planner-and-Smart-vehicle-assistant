import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, RotateCcw, AlertCircle } from 'lucide-react';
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

const STARTER_PROMPTS = [
  'Which of my documents or vehicle services need renewal soon?',
  'Give me a pre-departure inspection checklist for a 500 km road trip.',
  'What documents (RC, Insurance, PUC, DL) must I carry for highway travel?',
  'Summarize my saved trips and downloaded offline maps.',
];

export function AssistantView({
  trips,
  documents,
  services,
  savedMaps,
  queuedPrompt,
  onConsumeQueuedPrompt,
}: AssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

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
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          contextSummary: buildContextSummary(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Assistant could not respond.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: String(data.reply || ''),
        },
      ]);
    } catch (err) {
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
    <div className="bg-white border border-slate-200 rounded-xl flex flex-col h-[calc(100vh-11rem)] lg:h-[calc(100vh-8.5rem)] min-h-[460px]">
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Trip & Compliance AI Assistant
          </h2>
          <p className="text-xs text-slate-500">
            Connected to {trips.length} trips · {documents.length} docs · {services.length} services ·{' '}
            {savedMaps.length} offline maps
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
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
                  className="p-3.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:border-blue-300 hover:text-blue-700 transition-colors leading-relaxed"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`animate-view-enter flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-blue-700 text-white text-sm leading-relaxed'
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
          ))
        )}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 inline-flex items-center gap-2 text-xs text-slate-600">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
              <span>Thinking...</span>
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
        className="p-4 border-t border-slate-200 flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about services, renewals, charging stops, or routes..."
          className="flex-1 px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 focus:bg-white"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
