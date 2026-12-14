import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  PackageCheck,
  Send,
  X,
} from 'lucide-react';
import { QuoteRequest, SellerAlert } from '../types';
import { formatNaira, formatRelativeTime } from '../utils/format';

interface SellerAlertModalProps {
  open: boolean;
  alerts: SellerAlert[];
  quoteRequests: QuoteRequest[];
  onAcknowledge: (alertId: string) => void;
  onAcknowledgeAll: () => void;
  onViewOrder: (orderId?: string) => void;
  onViewQuotes: () => void;
  onRespondQuote: (quoteId: string, quotedPrice: number, replyNote: string) => void;
  onDeclineQuote: (quoteId: string) => void;
  onClose: () => void;
}

export const SellerAlertModal: React.FC<SellerAlertModalProps> = ({
  open,
  alerts,
  quoteRequests,
  onAcknowledge,
  onAcknowledgeAll,
  onViewOrder,
  onViewQuotes,
  onRespondQuote,
  onDeclineQuote,
  onClose,
}) => {
  const [index, setIndex] = useState(0);
  const [quotePriceInput, setQuotePriceInput] = useState('');
  const [quoteReplyInput, setQuoteReplyInput] = useState('');
  const [replyError, setReplyError] = useState('');

  const safeIndex = Math.min(index, Math.max(0, alerts.length - 1));
  const current = alerts[safeIndex];
  const matchedQuote = current?.quoteId
    ? quoteRequests.find((q) => q.id === current.quoteId)
    : undefined;

  useEffect(() => {
    if (!current) return;
    if (current.type === 'quote_request') {
      const suggested = matchedQuote?.targetBudget ?? current.amount ?? 15000;
      setQuotePriceInput(String(suggested));
      setQuoteReplyInput(
        'Available fresh at our stall. Confirmed bulk demo rate includes neat market packaging.'
      );
      setReplyError('');
    }
  }, [current?.id, current?.type, current?.amount, matchedQuote?.targetBudget]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !current) return null;

  const isQuote = current.type === 'quote_request';

  const handleQuickQuoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current.quoteId) return;
    const price = Number(quotePriceInput);
    if (!Number.isFinite(price) || price < 100) {
      setReplyError('Enter a valid Naira quote amount (minimum ₦100).');
      return;
    }
    setReplyError('');
    onRespondQuote(current.quoteId, price, quoteReplyInput.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seller-alert-modal-title"
    >
      <div className="bg-white border border-[#E4E4DD] rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        {/* Top Accent Header */}
        <div
          className={`px-5 py-4 flex items-center justify-between gap-3 ${
            isQuote ? 'bg-[#0F3D2E] text-white' : 'bg-[#141917] text-white'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              {isQuote ? (
                <FileText className="w-4 h-4 text-[#A3E635]" />
              ) : (
                <PackageCheck className="w-4 h-4 text-[#A3E635]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-[#A3E635] font-semibold">
                  <BellRing className="w-3 h-3" />
                  Instant Seller Alert
                </span>
                {alerts.length > 1 && (
                  <span className="text-[11px] text-white/75 tabular-nums">
                    · {safeIndex + 1} of {alerts.length}
                  </span>
                )}
              </div>
              <h2
                id="seller-alert-modal-title"
                className="font-display text-base font-bold leading-snug truncate"
              >
                {current.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onAcknowledge(current.id);
              if (alerts.length <= 1) onClose();
            }}
            aria-label="Dismiss alert modal"
            className="p-1.5 rounded-md text-white/75 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Alert Body */}
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 text-xs text-[#6C7872]">
            <span>
              Customer: <strong className="text-[#141917]">{current.customerName}</strong>
            </span>
            <span className="whitespace-nowrap">{formatRelativeTime(current.createdAt)}</span>
          </div>

          {/* Order Status Change Details */}
          {!isQuote && (
            <div className="bg-[#F8F7F4] border border-[#E4E4DD] rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#141917]">
                  {current.orderNumber}
                </span>
                {current.amount !== undefined && (
                  <span className="text-sm font-bold text-[#0F3D2E] tabular-nums">
                    {formatNaira(current.amount)}
                  </span>
                )}
              </div>

              {current.previousStatus && current.newStatus && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded bg-white border border-[#E4E4DD] text-[#48544E] font-medium">
                    {current.previousStatus}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#0F3D2E]" />
                  <span className="px-2.5 py-1 rounded bg-[#E6F2EC] text-[#0F3D2E] font-semibold">
                    {current.newStatus}
                  </span>
                </div>
              )}

              <p className="text-xs text-[#48544E] leading-relaxed">{current.message}</p>
            </div>
          )}

          {/* Customer Quote Request Details + Quick Reply */}
          {isQuote && (
            <div className="space-y-4">
              <div className="bg-[#F2F8F5] border border-[#DCE7E0] rounded-lg p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#0F3D2E]">
                    {current.quoteNumber ?? 'QUOTE REQUEST'}
                  </span>
                  {current.amount !== undefined && (
                    <span className="font-semibold text-[#141917] tabular-nums">
                      Target: {formatNaira(current.amount)}
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-[#141917]">
                  {current.quantity}× {current.productName}{' '}
                  <span className="font-normal text-[#48544E]">({current.unit})</span>
                </p>
                {matchedQuote?.notes && (
                  <p className="text-xs text-[#48544E] leading-relaxed">
                    “{matchedQuote.notes}”
                  </p>
                )}
                {matchedQuote && (
                  <p className="text-[11px] text-[#6C7872]">
                    Area: {matchedQuote.customerArea} · Phone: {matchedQuote.customerPhone}
                  </p>
                )}
              </div>

              {matchedQuote && matchedQuote.status === 'Pending' && current.quoteId && (
                <form onSubmit={handleQuickQuoteSubmit} className="space-y-3 border-t border-[#E4E4DD] pt-3">
                  <p className="text-xs font-semibold text-[#141917]">
                    Send Instant Quote Reply (Demo)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label htmlFor="alert-quote-price" className="block text-[11px] text-[#6C7872] mb-1">
                        Quoted Total (₦)
                      </label>
                      <input
                        id="alert-quote-price"
                        type="number"
                        min={100}
                        value={quotePriceInput}
                        onChange={(e) => setQuotePriceInput(e.target.value)}
                        className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-2.5 py-1.5 text-sm font-semibold tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="alert-quote-reply" className="block text-[11px] text-[#6C7872] mb-1">
                        Seller Note to Customer
                      </label>
                      <input
                        id="alert-quote-reply"
                        type="text"
                        value={quoteReplyInput}
                        onChange={(e) => setQuoteReplyInput(e.target.value)}
                        className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  {replyError && <p className="text-xs text-[#B91C1C]">{replyError}</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send Quote Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeclineQuote(current.quoteId!)}
                      className="px-3 py-2 border border-[#B91C1C]/35 text-[#B91C1C] hover:bg-red-50 text-xs font-semibold rounded-md"
                    >
                      Decline Request
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Footer Navigation & Acknowledge Controls */}
          <div className="pt-3 border-t border-[#E4E4DD] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {alerts.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous alert"
                    disabled={safeIndex === 0}
                    onClick={() => setIndex((i) => Math.max(0, i - 1))}
                    className="p-1.5 rounded border border-[#E4E4DD] disabled:opacity-40 hover:bg-[#F8F7F4]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next alert"
                    disabled={safeIndex >= alerts.length - 1}
                    onClick={() => setIndex((i) => Math.min(alerts.length - 1, i + 1))}
                    className="p-1.5 rounded border border-[#E4E4DD] disabled:opacity-40 hover:bg-[#F8F7F4]"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onAcknowledgeAll}
                    className="ml-1 text-xs font-medium text-[#6C7872] hover:text-[#141917] hover:underline"
                  >
                    Clear all ({alerts.length})
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onAcknowledge(current.id);
                  if (isQuote) {
                    onViewQuotes();
                  } else {
                    onViewOrder(current.orderId);
                  }
                }}
                className="px-3.5 py-2 border border-[#E4E4DD] hover:border-[#0F3D2E] text-xs font-semibold text-[#141917] rounded-md"
              >
                {isQuote ? 'Open Quote Requests' : 'View Order Details'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onAcknowledge(current.id);
                  if (alerts.length <= 1) onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
              >
                <Check className="w-3.5 h-3.5" />
                Acknowledge
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
