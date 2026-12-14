import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  Camera,
  ClipboardPlus,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Navigation,
  Phone,
  Plus,
  RefreshCw,
  Send,
  ShoppingCart,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { ProductPhotoScannerModal } from '../../components/ProductPhotoScannerModal';
import { SafeImage } from '../../components/SafeImage';
import { useApp } from '../../context/AppContext';
import { useSpeechToText } from '../../hooks/useSpeechToText';
import { AssistantMessage, AssistantSuggestedItem } from '../../types';
import { localMarketMateAI } from '../../utils/aiAssistant';
import { formatNaira } from '../../utils/format';
import { buildCatalogSnapshot } from '../../utils/geminiGrounding';
import { buildGoogleMapsDirectionsUrl, buildTelUrl, buildWhatsAppUrl } from '../../utils/geoAndRetail';
import { DEMO_VOICE_SAMPLES, normalizeSpokenQuery } from '../../utils/voiceAndAlerts';

const FLAGSHIP_PROMPT =
  'I need Nivea body lotion, Indomie noodles, a household cleaning product and a bottle of wine. Show me businesses in Calabar where I can find them and compare their prices.';

const SUGGESTED_PROMPTS = [
  FLAGSHIP_PROMPT,
  'Compare Nivea 400ml lotion prices across Calabar stores.',
  'I have ₦25,000. Help me buy foodstuff for my family.',
  'Where can I get affordable fresh fish in Calabar?',
  'Compare rice prices in Marian and Watt markets.',
];

export const MarketMateAssistantPage: React.FC = () => {
  const {
    products,
    offers,
    sellers,
    markets,
    nav,
    addToCart,
    createShoppingList,
    updateShoppingList,
    addToast,
    navigate,
    effectiveOffline,
    recordSearchQuery,
  } = useApp();

  const [photoScannerOpen, setPhotoScannerOpen] = useState(false);

  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome-msg',
      sender: 'assistant',
      timestamp: new Date().toISOString(),
      text: 'Welcome to MARKETMATE AI — Find it. Compare it. Get it. Ask for products across supermarkets, minimarts, verified pharmacies, cosmetics stores, wine shops, and local markets in Calabar. You can type multi-item requests, speak with the microphone, or scan a product photo. Every store and price shown comes directly from active local records.',
      followUpSuggestions: SUGGESTED_PROMPTS.slice(0, 3),
    },
  ]);

  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [engineMode, setEngineMode] = useState<'live' | 'local'>('live');
  const [apiError, setApiError] = useState<{ query: string; message: string } | null>(null);
  const [lastList, setLastList] = useState<AssistantSuggestedItem[]>([]);
  const [lastBudget, setLastBudget] = useState<number>(25000);
  const [voiceLang, setVoiceLang] = useState<'en-NG' | 'en-GB' | 'en-US'>('en-NG');
  const [autoSendVoice, setAutoSendVoice] = useState(true);
  const [simulatingVoice, setSimulatingVoice] = useState(false);
  const [simulatedInterim, setSimulatedInterim] = useState('');
  const simTimerRef = useRef<number | null>(null);
  const simIndexRef = useRef(0);
  const initialParamHandled = useRef<string | undefined>(undefined);
  const endRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const runLocalEngine = useCallback(
    (query: string) => {
      const reply: AssistantMessage = {
        ...localMarketMateAI.respond(query, {
          products,
          offers,
          sellers,
          markets,
          lastShoppingList: lastList,
          lastBudget,
        }),
        source: 'local',
      };

      if (reply.shoppingList) {
        setLastList(reply.shoppingList.items);
        setLastBudget(reply.shoppingList.budget);
      }
      setMessages((prev) => [...prev, reply]);
    },
    [products, offers, sellers, markets, lastList, lastBudget]
  );

  const sendQuery = useCallback(
    async (rawText: string, options?: { mode?: 'live' | 'local'; skipUserBubble?: boolean }) => {
      const query = rawText.trim();
      if (!query) return;
      recordSearchQuery(query);

      const activeMode = effectiveOffline ? 'local' : (options?.mode ?? engineMode);
      setApiError(null);

      if (!options?.skipUserBubble) {
        const userMsg: AssistantMessage = {
          id: `user-${Date.now()}`,
          sender: 'user',
          text: query,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, userMsg]);
        setInput('');
      }

      if (activeMode === 'local') {
        setThinking(true);
        window.setTimeout(() => {
          runLocalEngine(query);
          setThinking(false);
        }, 140);
        return;
      }

      setThinking(true);
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 35000);

      try {
        const catalog = buildCatalogSnapshot(products, offers, sellers, markets);
        const recentHistory = messagesRef.current
          .filter((m) => m.id !== 'welcome-msg')
          .slice(-6)
          .map((m) => ({ sender: m.sender, text: m.text }));

        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            query,
            history: recentHistory,
            catalog,
            markets: markets.map((m) => ({
              id: m.id,
              name: m.name,
              area: m.area,
              peakHours: m.peakHours,
            })),
            lastShoppingList: lastList,
            lastBudget,
          }),
        });

        const payload = (await res.json().catch(() => null)) as
          | { message?: AssistantMessage; error?: string }
          | null;

        if (!res.ok || !payload?.message) {
          throw new Error(
            payload?.error || 'Live AI assistant could not respond right now. Please try again.'
          );
        }

        const reply: AssistantMessage = { ...payload.message, source: 'gemini' };
        if (reply.shoppingList) {
          setLastList(reply.shoppingList.items);
          setLastBudget(reply.shoppingList.budget);
        }
        setMessages((prev) => [...prev, reply]);
      } catch (err) {
        const message =
          err instanceof Error && err.name === 'AbortError'
            ? 'The live AI request timed out. You can retry or answer using the Offline Calabar Engine.'
            : err instanceof Error
              ? err.message
              : 'Could not reach the live AI assistant right now.';
        setApiError({ query, message });
      } finally {
        window.clearTimeout(timeoutId);
        setThinking(false);
      }
    },
    [effectiveOffline, engineMode, products, offers, sellers, markets, lastList, lastBudget, runLocalEngine]
  );

  const sendQueryRef = useRef(sendQuery);
  useEffect(() => {
    sendQueryRef.current = sendQuery;
  }, [sendQuery]);

  const {
    isSupported: isSpeechSupported,
    isListening,
    interimTranscript,
    error: speechError,
    clearError: clearSpeechError,
    startListening,
    stopListening,
    cancelListening,
  } = useSpeechToText({
    lang: voiceLang,
    onTranscriptChange: (combined) => {
      setInput(normalizeSpokenQuery(combined));
    },
    onFinalTranscript: (completed) => {
      const normalized = normalizeSpokenQuery(completed);
      setInput(normalized);
      if (autoSendVoice && normalized) {
        sendQueryRef.current(normalized);
      }
    },
  });

  useEffect(() => {
    return () => {
      if (simTimerRef.current !== null) {
        window.clearInterval(simTimerRef.current);
      }
    };
  }, []);

  const stopSimulatedVoice = (submitNow: boolean) => {
    if (simTimerRef.current !== null) {
      window.clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    const finalText = normalizeSpokenQuery(simulatedInterim || input);
    setSimulatingVoice(false);
    setSimulatedInterim('');
    if (submitNow && finalText) {
      sendQuery(finalText);
    } else if (!submitNow) {
      setInput('');
    }
  };

  const runDemoVoiceSimulation = () => {
    clearSpeechError();
    if (isListening) cancelListening();
    if (simTimerRef.current !== null) {
      window.clearInterval(simTimerRef.current);
    }
    const sample = DEMO_VOICE_SAMPLES[simIndexRef.current % DEMO_VOICE_SAMPLES.length];
    simIndexRef.current += 1;
    const words = sample.split(' ');
    let idx = 0;
    setSimulatingVoice(true);
    setSimulatedInterim('');
    setInput('');

    simTimerRef.current = window.setInterval(() => {
      idx += 1;
      const partial = words.slice(0, idx).join(' ');
      const normalized = normalizeSpokenQuery(partial);
      setSimulatedInterim(partial);
      setInput(normalized);

      if (idx >= words.length) {
        if (simTimerRef.current !== null) {
          window.clearInterval(simTimerRef.current);
          simTimerRef.current = null;
        }
        setSimulatingVoice(false);
        setSimulatedInterim('');
        if (autoSendVoice) {
          sendQueryRef.current(normalized);
        }
      }
    }, 95);
  };

  const activeListening = isListening || simulatingVoice;
  const liveTranscriptPreview = simulatingVoice ? simulatedInterim : interimTranscript;

  const handleVoiceToggle = () => {
    if (simulatingVoice) {
      stopSimulatedVoice(true);
      return;
    }
    if (isListening) {
      stopListening();
      return;
    }
    startListening();
  };

  useEffect(() => {
    if (nav.param && initialParamHandled.current !== nav.param) {
      initialParamHandled.current = nav.param;
      sendQuery(nav.param);
    }
  }, [nav.param, sendQuery]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, thinking]);

  const updateListItemQty = (messageId: string, offerId: string, delta: number) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId || !m.shoppingList) return m;
        const nextItems = m.shoppingList.items
          .map((item) =>
            item.offerId === offerId ? { ...item, quantity: item.quantity + delta } : item
          )
          .filter((item) => item.quantity > 0);
        const totalCost = nextItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
        setLastList(nextItems);
        return {
          ...m,
          shoppingList: {
            ...m.shoppingList,
            items: nextItems,
            totalCost,
            remainingBudget: Math.max(0, m.shoppingList.budget - totalCost),
          },
        };
      })
    );
  };

  const addAssistantListToCart = (items: AssistantSuggestedItem[]) => {
    for (const item of items) {
      addToCart(item.offerId, item.quantity, true);
    }
    addToast(
      'Assistant list added to cart',
      `${items.length} products added with selected Calabar sellers.`,
      'success'
    );
  };

  const saveAssistantListToPlanner = (title: string, budget: number, items: AssistantSuggestedItem[]) => {
    const created = createShoppingList(title, budget);
    updateShoppingList({
      ...created,
      items: items.map((item, idx) => ({
        id: `sli-ai-${Date.now()}-${idx}`,
        productId: item.productId,
        offerId: item.offerId,
        quantity: item.quantity,
      })),
    });
    navigate({ page: 'planner', param: created.id });
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Context Panel */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#0F3D2E] text-[#A3E635] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-[#141917] leading-tight">
                  MarketMate Assistant
                </h1>
                <p className="text-xs text-[#6C7872]">Calabar Grounded Shopping Companion</p>
              </div>
            </div>

            <p className="text-xs text-[#48544E] leading-relaxed">
              Every recommendation searches your live application records ({products.length} products, {offers.filter((o) => o.active).length} active offers across Marian, Watt, Ikot Ansa, and 8 Miles markets). Prices and sellers are never invented.
            </p>

            <div className="pt-3 border-t border-[#E4E4DD] space-y-2">
              <p className="text-xs font-semibold text-[#141917]">Suggested Questions</p>
              <div className="space-y-1.5">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendQuery(prompt)}
                    className="w-full text-left px-3 py-2 rounded-md bg-[#F8F7F4] hover:bg-[#E6F2EC] text-xs text-[#141917] hover:text-[#0F3D2E] transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
            <div className="pt-3 border-t border-[#E4E4DD] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141917]">
                  <Volume2 className="w-3.5 h-3.5 text-[#0F3D2E]" />
                  Voice Input (Web Speech API)
                </span>
                <span className="text-[11px] font-medium text-[#6C7872]">
                  {isSpeechSupported ? 'Mic Ready' : 'Demo Fallback'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="voice-lang-select" className="text-[11px] text-[#48544E]">
                  Accent / Locale
                </label>
                <select
                  id="voice-lang-select"
                  value={voiceLang}
                  onChange={(e) => setVoiceLang(e.target.value as 'en-NG' | 'en-GB' | 'en-US')}
                  className="bg-[#F8F7F4] border border-[#E4E4DD] rounded px-2 py-1 text-[11px] font-medium text-[#141917]"
                >
                  <option value="en-NG">English (Nigeria)</option>
                  <option value="en-GB">English (UK)</option>
                  <option value="en-US">English (US)</option>
                </select>
              </div>
              <label className="flex items-center justify-between gap-2 text-[11px] text-[#48544E] cursor-pointer">
                <span>Auto-send spoken request</span>
                <input
                  type="checkbox"
                  checked={autoSendVoice}
                  onChange={(e) => setAutoSendVoice(e.target.checked)}
                  className="accent-[#0F3D2E] w-3.5 h-3.5"
                />
              </label>
              <button
                type="button"
                onClick={runDemoVoiceSimulation}
                disabled={simulatingVoice || thinking}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 border border-[#E4E4DD] hover:border-[#0F3D2E] bg-[#F8F7F4] hover:bg-[#E6F2EC] text-[#0F3D2E] text-xs font-semibold rounded-md transition-colors disabled:opacity-50"
              >
                <Mic className="w-3.5 h-3.5" />
                Try Demo Voice Prompt
              </button>
            </div>
            <div className="pt-3 border-t border-[#E4E4DD] space-y-2">
              <p className="text-xs font-semibold text-[#141917]">Assistant Mode</p>
              <div className="grid grid-cols-2 gap-1.5 bg-[#F8F7F4] p-1 rounded-md border border-[#E4E4DD]">
                <button
                  type="button"
                  disabled={effectiveOffline}
                  onClick={() => setEngineMode('live')}
                  aria-pressed={!effectiveOffline && engineMode === 'live'}
                  className={`px-2 py-1.5 rounded text-[11px] font-semibold transition-colors disabled:opacity-45 ${
                    !effectiveOffline && engineMode === 'live'
                      ? 'bg-[#0F3D2E] text-white'
                      : 'text-[#48544E] hover:text-[#141917]'
                  }`}
                >
                  Live Gemini AI
                </button>
                <button
                  type="button"
                  onClick={() => setEngineMode('local')}
                  aria-pressed={effectiveOffline || engineMode === 'local'}
                  className={`px-2 py-1.5 rounded text-[11px] font-semibold transition-colors ${
                    effectiveOffline || engineMode === 'local'
                      ? 'bg-[#0F3D2E] text-white'
                      : 'text-[#48544E] hover:text-[#141917]'
                  }`}
                >
                  Offline Engine
                </button>
              </div>
              {effectiveOffline && (
                <p className="text-[11px] text-[#9A5B06]">
                  Offline mode active — answering from cached Calabar market prices.
                </p>
              )}
            </div>
          </div>

          <div className="bg-[#EEF4F0] border border-[#DCE7E0] rounded-xl p-4 text-xs text-[#0F3D2E] space-y-1.5">
            <p className="font-semibold">Grounded Market Intelligence</p>
            <p className="leading-relaxed">
              Combines Web Speech voice dictation with server-side Gemini AI strictly hydrated against active Calabar seller listings, plus an optional offline mode for low-connectivity demos.
            </p>
          </div>
        </aside>

        {/* Right Conversational Workspace */}
        <section className="lg:col-span-8 bg-white border border-[#E4E4DD] rounded-xl flex flex-col min-h-[620px] max-h-[82vh]">
          {/* Messages Thread */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-[#0F3D2E] text-white'
                      : 'bg-[#F8F7F4] border border-[#E4E4DD] text-[#141917]'
                  }`}
                >
                  <p>{msg.text}</p>
                </div>

                {/* Multi-Item Cross-Category Comparison Tables (Flagship Scenario) */}
                {msg.multiComparisons && msg.multiComparisons.length > 0 && (
                  <div className="mt-3 w-full space-y-3">
                    {msg.multiComparisons.map((group, idx) => (
                      <div
                        key={`${group.productQuery}-${idx}`}
                        className="bg-white border border-[#E4E4DD] rounded-xl overflow-hidden"
                      >
                        <div className="px-4 py-2.5 bg-[#EEF5F0] border-b border-[#DCE7E0] flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#0F3D2E]">
                              {group.categoryLabel}
                            </span>
                            <h3 className="text-xs sm:text-sm font-bold text-[#141917]">
                              {group.productQuery}
                            </h3>
                          </div>
                          <span className="text-[11px] font-medium text-[#0F3D2E]">
                            {group.rows.length} Calabar {group.rows.length === 1 ? 'business' : 'businesses'}
                          </span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-[#E4E4DD] text-[#6C7872]">
                                <th className="px-3.5 py-2 font-medium">Business & Location</th>
                                <th className="px-3.5 py-2 font-medium">Spec / Unit</th>
                                <th className="px-3.5 py-2 font-medium text-right">Price</th>
                                <th className="px-3.5 py-2 font-medium text-right">Visit / Contact</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E4E4DD]">
                              {group.rows.map((row, rowIdx) => (
                                <tr key={row.offerId} className={rowIdx === 0 ? 'bg-[#F8FCF9]' : ''}>
                                  <td className="px-3.5 py-2.5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          row.sellerId && navigate({ page: 'seller-detail', param: row.sellerId })
                                        }
                                        className="font-semibold text-[#141917] hover:text-[#0F3D2E] text-left"
                                      >
                                        {row.sellerName}
                                      </button>
                                      {rowIdx === 0 && group.rows.length > 1 && (
                                        <span className="text-[10px] font-semibold bg-[#0F3D2E] text-white px-1.5 py-0.5 rounded">
                                          Lowest
                                        </span>
                                      )}
                                      {row.sponsored && (
                                        <span className="text-[10px] font-semibold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">
                                          Sponsored
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-[#6C7872] flex items-center gap-1 mt-0.5">
                                      <MapPin className="w-3 h-3 shrink-0 text-[#0F3D2E]" />
                                      <span>
                                        {row.businessType ? `${row.businessType} · ` : ''}
                                        {row.address || row.marketName} · {row.lastUpdated}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-3.5 py-2.5 text-[#48544E] whitespace-nowrap">
                                    {row.unit}
                                    <div className="text-[10px] text-[#15803D]">{row.availability}</div>
                                  </td>
                                  <td className="px-3.5 py-2.5 text-right font-mono font-bold text-[#141917] tabular-nums whitespace-nowrap">
                                    {formatNaira(row.price)}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-right">
                                    <div className="inline-flex items-center justify-end gap-1 flex-wrap">
                                      {row.coordinates && (
                                        <a
                                          href={buildGoogleMapsDirectionsUrl(row.coordinates, row.sellerName)}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0F3D2E] text-white text-[10px] font-semibold hover:bg-[#16533F]"
                                        >
                                          <Navigation className="w-3 h-3" /> Directions
                                        </a>
                                      )}
                                      {row.whatsapp && (
                                        <a
                                          href={buildWhatsAppUrl(
                                            row.whatsapp,
                                            `Hello ${row.sellerName}, I saw ${row.productName} (${formatNaira(row.price)}) on MARKETMATE AI. Is it in stock?`
                                          )}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#E8F5EC] text-[#0F5132] text-[10px] font-semibold hover:bg-[#D7EEDF]"
                                        >
                                          <MessageCircle className="w-3 h-3" /> WhatsApp
                                        </a>
                                      )}
                                      {row.phone && (
                                        <a
                                          href={buildTelUrl(row.phone)}
                                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#DCDAD2] text-[#141917] text-[10px] font-semibold hover:border-[#0F3D2E]"
                                        >
                                          <Phone className="w-3 h-3" /> Call
                                        </a>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="px-4 py-2 bg-[#FAF6EE] border-t border-[#E4E4DD] text-[11px] text-[#78490E]">
                          {group.unitNote}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Product Cards Inside Response */}
                {msg.products && msg.products.length > 0 && (
                  <div className="mt-3 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {msg.products.map((card) => (
                      <div
                        key={card.offerId}
                        className="bg-white border border-[#E4E4DD] rounded-lg p-3 flex flex-col gap-2.5"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-16 h-16 rounded-md overflow-hidden bg-[#F2F1EC] shrink-0">
                            <SafeImage src={card.image} alt={card.productName} className="w-full h-full object-cover" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => navigate({ page: 'product-detail', param: card.productId })}
                              className="text-xs font-semibold text-[#141917] hover:text-[#0F3D2E] truncate block text-left"
                            >
                              {card.productName}
                            </button>
                            <p className="text-[11px] text-[#6C7872] truncate">
                              {card.sellerName} · {card.marketName}
                            </p>
                            <div className="flex items-center justify-between mt-1 gap-2">
                              <span className="font-mono text-xs font-bold text-[#141917] tabular-nums">
                                {formatNaira(card.price)}
                                <span className="font-sans font-normal text-[#6C7872]"> / {card.unit}</span>
                              </span>
                              <span className="text-[10px] text-[#15803D] font-medium">{card.availability}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#ECEAE2]">
                          {card.coordinates && (
                            <a
                              href={buildGoogleMapsDirectionsUrl(card.coordinates, card.sellerName)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0F3D2E] text-white text-[10px] font-semibold"
                            >
                              <Navigation className="w-3 h-3" /> Directions
                            </a>
                          )}
                          {card.whatsapp && (
                            <a
                              href={buildWhatsAppUrl(
                                card.whatsapp,
                                `Hello ${card.sellerName}, is ${card.productName} (${formatNaira(card.price)}) currently in stock?`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#E8F5EC] text-[#0F5132] text-[10px] font-semibold"
                            >
                              <MessageCircle className="w-3 h-3" /> WhatsApp
                            </a>
                          )}
                          {card.phone && (
                            <a
                              href={buildTelUrl(card.phone)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#DCDAD2] text-[#141917] text-[10px] font-semibold"
                            >
                              <Phone className="w-3 h-3" /> Call
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => addToCart(card.offerId, 1)}
                            className="ml-auto inline-flex items-center gap-1 px-2 py-1 border border-[#0F3D2E] text-[#0F3D2E] hover:bg-[#0F3D2E] hover:text-white text-[10px] font-semibold rounded"
                          >
                            <Plus className="w-3 h-3" /> Save
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Single Product Comparison Table Inside Response */}
                {msg.comparisons && (
                  <div className="mt-3 w-full bg-white border border-[#E4E4DD] rounded-lg overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#F8F7F4] border-b border-[#E4E4DD] flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#141917]">
                        Price Comparison: {msg.comparisons.productQuery}
                      </span>
                      <span className="text-[11px] text-[#6C7872]">Verified Calabar Listings</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#E4E4DD] text-[#6C7872]">
                            <th className="px-3.5 py-2 font-medium">Business & Location</th>
                            <th className="px-3.5 py-2 font-medium">Unit / Spec</th>
                            <th className="px-3.5 py-2 font-medium text-right">Price</th>
                            <th className="px-3.5 py-2 font-medium text-right">Updated</th>
                            <th className="px-3.5 py-2 font-medium text-right">Visit / Contact</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E4E4DD]">
                          {msg.comparisons.rows.map((row) => (
                            <tr key={row.offerId}>
                              <td className="px-3.5 py-2.5">
                                <div className="font-medium text-[#141917]">{row.sellerName}</div>
                                <div className="text-[11px] text-[#6C7872]">
                                  {row.address || row.marketName} · {row.freshness}
                                </div>
                              </td>
                              <td className="px-3.5 py-2.5 text-[#48544E]">{row.unit}</td>
                              <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-[#141917] tabular-nums">
                                {formatNaira(row.price)}
                              </td>
                              <td className="px-3.5 py-2.5 text-right text-[#6C7872] whitespace-nowrap">
                                {row.lastUpdated}
                              </td>
                              <td className="px-3.5 py-2.5 text-right">
                                <div className="inline-flex items-center gap-1">
                                  {row.coordinates && (
                                    <a
                                      href={buildGoogleMapsDirectionsUrl(row.coordinates, row.sellerName)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-2 py-1 bg-[#0F3D2E] text-white text-[10px] font-semibold rounded"
                                    >
                                      Directions
                                    </a>
                                  )}
                                  {row.whatsapp && (
                                    <a
                                      href={buildWhatsAppUrl(row.whatsapp, `Hello ${row.sellerName}, is ${row.productName} available?`)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-2 py-1 bg-[#E8F5EC] text-[#0F5132] text-[10px] font-semibold rounded"
                                    >
                                      WhatsApp
                                    </a>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="px-4 py-2 bg-[#FAF6EE] border-t border-[#E4E4DD] text-[11px] text-[#78490E]">
                      {msg.comparisons.unitNote}
                    </div>
                  </div>
                )}

                {/* Interactive Editable Shopping List Inside Response */}
                {msg.shoppingList && (
                  <div className="mt-3 w-full bg-white border border-[#E4E4DD] rounded-lg overflow-hidden">
                    <div className="px-4 py-3 bg-[#F2F8F5] border-b border-[#DCE7E0] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#0F3D2E]">{msg.shoppingList.title}</h3>
                        {msg.shoppingList.savingsNote && (
                          <p className="text-[11px] text-[#15803D] font-medium mt-0.5">
                            {msg.shoppingList.savingsNote}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-xs tabular-nums">
                        <div>
                          <span className="text-[#6C7872]">Estimated: </span>
                          <span className="font-mono font-bold text-[#141917]">
                            {formatNaira(msg.shoppingList.totalCost)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#6C7872]">Remaining: </span>
                          <span className="font-mono font-bold text-[#15803D]">
                            {formatNaira(msg.shoppingList.remainingBudget)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="divide-y divide-[#E4E4DD]">
                      {msg.shoppingList.items.map((item) => (
                        <div
                          key={item.offerId}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-[#141917] truncate">{item.productName}</p>
                            <p className="text-[11px] text-[#6C7872] truncate">
                              {item.sellerName} · {item.marketName} · {formatNaira(item.unitPrice)} / {item.unit}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="inline-flex items-center border border-[#E4E4DD] rounded">
                              <button
                                type="button"
                                aria-label={`Decrease ${item.productName} quantity`}
                                onClick={() => updateListItemQty(msg.id, item.offerId, -1)}
                                className="px-2 py-0.5 hover:bg-[#F8F7F4] font-semibold"
                              >
                                −
                              </button>
                              <span className="px-2 font-mono tabular-nums">{item.quantity}</span>
                              <button
                                type="button"
                                aria-label={`Increase ${item.productName} quantity`}
                                onClick={() => updateListItemQty(msg.id, item.offerId, 1)}
                                className="px-2 py-0.5 hover:bg-[#F8F7F4] font-semibold"
                              >
                                +
                              </button>
                            </div>
                            <span className="font-mono font-semibold text-[#141917] w-20 text-right tabular-nums">
                              {formatNaira(item.unitPrice * item.quantity)}
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove ${item.productName}`}
                              onClick={() => updateListItemQty(msg.id, item.offerId, -item.quantity)}
                              className="text-[#6C7872] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="px-4 py-3 bg-[#F8F7F4] border-t border-[#E4E4DD] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => sendQuery('I want to spend less on this shopping list.')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F3D2E] hover:underline"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                        Spend less on this list
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            saveAssistantListToPlanner(
                              msg.shoppingList!.title,
                              msg.shoppingList!.budget,
                              msg.shoppingList!.items
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E4E4DD] bg-white hover:border-[#0F3D2E] text-xs font-medium text-[#141917] rounded-md"
                        >
                          <ClipboardPlus className="w-3.5 h-3.5" />
                          Save to Planner
                        </button>
                        <button
                          type="button"
                          onClick={() => addAssistantListToCart(msg.shoppingList!.items)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          Add List to Cart
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {msg.followUpSuggestions && msg.followUpSuggestions.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {msg.followUpSuggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => sendQuery(s)}
                        className="px-2.5 py-1 text-[11px] font-medium text-[#0F3D2E] bg-[#EEF4F0] hover:bg-[#DCE9E1] rounded-md transition-colors"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {thinking && (
              <div className="text-xs text-[#6C7872] italic">
                {engineMode === 'live'
                  ? 'Consulting Gemini AI over active Calabar market listings...'
                  : 'Searching Calabar demo product and seller records...'}
              </div>
            )}

            {apiError && !thinking && (
              <div
                role="alert"
                className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] space-y-2.5"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#B45309] mt-0.5" />
                  <p className="leading-relaxed">{apiError.message}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <button
                    type="button"
                    onClick={() => sendQuery(apiError.query, { mode: 'live', skipUserBubble: true })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-[11px] font-semibold rounded-md"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry Live AI
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const failedQuery = apiError.query;
                      setApiError(null);
                      runLocalEngine(failedQuery);
                    }}
                    className="px-3 py-1.5 bg-white border border-[#E4E4DD] hover:border-[#0F3D2E] text-[#141917] text-[11px] font-semibold rounded-md"
                  >
                    Answer with Offline Engine
                  </button>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Voice Listening Status / Error Strip */}
          {activeListening && (
            <div
              role="status"
              aria-live="polite"
              className="px-4 py-2.5 bg-[#FEF2F2] border-t border-[#FECACA] flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] animate-pulse shrink-0" />
                <span className="font-semibold text-[#991B1B] whitespace-nowrap">
                  {simulatingVoice ? 'Simulated Voice Dictation...' : `Listening (${voiceLang})...`}
                </span>
                <span className="text-[#7F1D1D] truncate">
                  {liveTranscriptPreview || 'Speak your shopping list or Naira budget clearly'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => (simulatingVoice ? stopSimulatedVoice(true) : stopListening())}
                  className="px-2.5 py-1 bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-[11px] font-semibold rounded"
                >
                  Stop &amp; Use
                </button>
                <button
                  type="button"
                  onClick={() => (simulatingVoice ? stopSimulatedVoice(false) : cancelListening())}
                  className="px-2 py-1 text-[#991B1B] hover:underline text-[11px] font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {speechError && !activeListening && (
            <div
              role="alert"
              className="px-4 py-2.5 bg-[#FFFBEB] border-t border-[#FDE68A] flex flex-wrap items-center justify-between gap-2 text-xs text-[#92400E]"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <AlertCircle className="w-4 h-4 shrink-0 text-[#B45309]" />
                <span>{speechError}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={runDemoVoiceSimulation}
                  className="px-2.5 py-1 bg-[#0F3D2E] text-white text-[11px] font-semibold rounded hover:bg-[#16523E]"
                >
                  Try Demo Voice
                </button>
                <button
                  type="button"
                  onClick={clearSpeechError}
                  className="text-[11px] font-medium underline"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Input Bar with Web Speech Voice Button */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isListening) stopListening();
              sendQuery(normalizeSpokenQuery(input));
            }}
            className="p-4 border-t border-[#E4E4DD] bg-[#F8F7F4] rounded-b-xl flex gap-2"
          >
            <button
              type="button"
              onClick={handleVoiceToggle}
              aria-label={activeListening ? 'Stop voice input' : 'Start voice input'}
              aria-pressed={activeListening}
              title={
                activeListening
                  ? 'Stop listening'
                  : isSpeechSupported
                    ? 'Speak your shopping request (Web Speech API)'
                    : 'Start voice input (checks browser Web Speech API)'
              }
              className={`w-11 h-11 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                activeListening
                  ? 'bg-[#B91C1C] border-[#B91C1C] text-white hover:bg-[#991B1B]'
                  : 'bg-white border-[#E4E4DD] text-[#0F3D2E] hover:border-[#0F3D2E] hover:bg-[#E6F2EC]'
              }`}
            >
              {activeListening ? (
                <Square className="w-4 h-4 fill-current" />
              ) : isSpeechSupported ? (
                <Mic className="w-4 h-4" />
              ) : (
                <MicOff className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setPhotoScannerOpen(true)}
              aria-label="Scan product photo"
              title="Identify product by uploading a photo (Gemini Vision)"
              className="w-11 h-11 rounded-lg border bg-white border-[#E4E4DD] text-[#0F3D2E] hover:border-[#0F3D2E] hover:bg-[#E6F2EC] flex items-center justify-center transition-colors shrink-0"
            >
              <Camera className="w-4 h-4" />
            </button>
            <label htmlFor="assistant-input" className="sr-only">
              Ask MarketMate Assistant
            </label>
            <input
              id="assistant-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                activeListening
                  ? 'Listening... speak your shopping request or list items'
                  : 'Ask anything — e.g. “I need Nivea lotion, Indomie, cleaning product and wine in Calabar”'
              }
              className="flex-1 min-w-0 bg-white border border-[#E4E4DD] rounded-lg px-4 py-2.5 text-sm text-[#141917] placeholder:text-[#6C7872]"
            />
            <button
              type="submit"
              disabled={!input.trim() || thinking}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-40 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </section>
      </div>
      <ProductPhotoScannerModal
        open={photoScannerOpen}
        onClose={() => setPhotoScannerOpen(false)}
        mode="customer"
      />
    </div>
  );
};
