import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  Truck,
  X,
} from 'lucide-react';
import type { Order, PaymentChannel, PaymentReceipt } from '../types';
import { formatNaira } from '../utils/format';
import {
  buildUssdDialCode,
  createSimulatedPaymentReceipt,
  detectCardBrand,
  formatCardExpiry,
  formatCardNumber,
  generateVirtualAccount,
  TEST_SIMULATED_CARD,
  USSD_BANKS,
  validateSimulatedCard,
} from '../utils/paymentSimulator';

interface PaymentGatewayModalProps {
  open: boolean;
  amount: number;
  customerName: string;
  customerEmail: string;
  initialChannel: PaymentChannel;
  onClose: () => void;
  onPaymentConfirmed: (receipt: PaymentReceipt, channel: PaymentChannel) => Order;
  onViewOrder: (orderId: string) => void;
}

const CHANNEL_TABS: Array<{ id: PaymentChannel; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'transfer', label: 'Transfer', icon: Building2 },
  { id: 'ussd', label: 'USSD', icon: Smartphone },
  { id: 'pod', label: 'On Delivery', icon: Truck },
];

const PROCESSING_STEPS: Record<PaymentChannel, string[]> = {
  card: [
    'Connecting securely to card processor...',
    'Verifying authorization with issuing bank...',
    'Confirming Naira settlement & issuing receipt...',
  ],
  transfer: [
    'Checking temporary Wema Bank virtual account...',
    'Matching incoming Naira transfer reference...',
    'Confirming transfer settlement & issuing receipt...',
  ],
  ussd: [
    'Querying bank USSD session status...',
    'Verifying debit authorization token...',
    'Confirming payment & issuing receipt...',
  ],
  pod: [
    'Verifying Calabar fulfillment slot...',
    'Reserving seller stall inventory...',
    'Issuing Pay on Delivery order confirmation...',
  ],
};

export const PaymentGatewayModal: React.FC<PaymentGatewayModalProps> = ({
  open,
  amount,
  customerName,
  customerEmail,
  initialChannel,
  onClose,
  onPaymentConfirmed,
  onViewOrder,
}) => {
  const [channel, setChannel] = useState<PaymentChannel>(initialChannel);
  const [stage, setStage] = useState<'input' | 'processing' | 'confirmed'>('input');
  const [processingStepIdx, setProcessingStepIdx] = useState(0);

  const cleanCardholderDefault = customerName.replace(/\s*\(Demo[^)]*\)/gi, '').trim() || customerName;

  // Card inputs
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [cardholderName, setCardholderName] = useState(cleanCardholderDefault);
  const [cardError, setCardError] = useState('');

  // Bank transfer countdown & copy
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // USSD selection
  const [ussdBankId, setUssdBankId] = useState<string>(USSD_BANKS[0].id);

  // Confirmed order + receipt
  const [confirmedReceipt, setConfirmedReceipt] = useState<PaymentReceipt | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const timersRef = useRef<number[]>([]);

  const virtualAccount = useMemo(
    () => generateVirtualAccount(`${customerEmail}-${amount}`),
    [customerEmail, amount]
  );

  const ussdCode = useMemo(() => buildUssdDialCode(ussdBankId, amount), [ussdBankId, amount]);
  const cardBrand = useMemo(() => detectCardBrand(cardNumber), [cardNumber]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    if (open) {
      clearTimers();
      setChannel(initialChannel);
      setStage('input');
      setProcessingStepIdx(0);
      setCardError('');
      setCardholderName(cleanCardholderDefault);
      setSecondsLeft(15 * 60);
      setConfirmedReceipt(null);
      setConfirmedOrder(null);
    }
    return () => {
      clearTimers();
    };
  }, [open, initialChannel, cleanCardholderDefault]);

  useEffect(() => {
    if (!open || stage !== 'input' || channel !== 'transfer') return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [open, stage, channel]);

  if (!open) return null;

  const formattedCountdown = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedField(label);
    window.setTimeout(() => {
      setCopiedField((cur) => (cur === label ? null : cur));
    }, 1800);
  };

  const handleFillTestCard = () => {
    setCardNumber(TEST_SIMULATED_CARD.cardNumber);
    setExpiry(TEST_SIMULATED_CARD.expiry);
    setCvv(TEST_SIMULATED_CARD.cvv);
    setCardholderName(cleanCardholderDefault || TEST_SIMULATED_CARD.cardholderName);
    setCardError('');
  };

  const runSimulatedConfirmation = (activeChannel: PaymentChannel) => {
    clearTimers();
    setStage('processing');
    setProcessingStepIdx(0);

    const t1 = window.setTimeout(() => setProcessingStepIdx(1), 500);
    const t2 = window.setTimeout(() => setProcessingStepIdx(2), 1050);
    const t3 = window.setTimeout(() => {
      const receipt = createSimulatedPaymentReceipt({
        channel: activeChannel,
        amount,
        cardNumber: activeChannel === 'card' ? cardNumber : undefined,
        bankAccount: activeChannel === 'transfer' ? virtualAccount : undefined,
        ussdBankId: activeChannel === 'ussd' ? ussdBankId : undefined,
      });
      const createdOrder = onPaymentConfirmed(receipt, activeChannel);
      setConfirmedReceipt(receipt);
      setConfirmedOrder(createdOrder);
      setStage('confirmed');
    }, 1550);

    timersRef.current = [t1, t2, t3];
  };

  const handleCardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateSimulatedCard({ cardNumber, expiry, cvv, cardholderName });
    if (err) {
      setCardError(err);
      return;
    }
    setCardError('');
    runSimulatedConfirmation('card');
  };

  const activeSteps = PROCESSING_STEPS[channel];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141917]/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pay-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E4E4DD] rounded-2xl shadow-2xl overflow-hidden">
        {/* Top Merchant Header */}
        <div className="bg-[#0F3D2E] text-white px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#A8E063]">
              <Lock className="w-3 h-3" />
              <span>MarketMate Pay</span>
            </div>
            <h2 id="pay-modal-title" className="text-sm font-semibold truncate mt-0.5">
              {customerEmail || customerName}
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-white/70">Amount</p>
              <p className="font-mono text-base font-bold tabular-nums">{formatNaira(amount)}</p>
            </div>
            {stage === 'input' && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close payment window"
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* STAGE 1: PAYMENT INPUT */}
        {stage === 'input' && (
          <div className="p-6 space-y-5">
            {/* Channel Selector Tabs */}
            <div className="grid grid-cols-4 gap-1 p-1 bg-[#F2F1EC] rounded-lg" role="tablist" aria-label="Payment channel">
              {CHANNEL_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = channel === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setChannel(tab.id);
                      setCardError('');
                    }}
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-white text-[#0F3D2E] shadow-xs'
                        : 'text-[#48544E] hover:text-[#141917]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Card Channel */}
            {channel === 'card' && (
              <form onSubmit={handleCardSubmit} className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#141917]">Enter Debit / Credit Card</p>
                  <button
                    type="button"
                    onClick={handleFillTestCard}
                    className="text-xs font-semibold text-[#0F3D2E] hover:underline"
                  >
                    Use Test Card
                  </button>
                </div>

                <div>
                  <label htmlFor="pay-card-number" className="block text-xs font-medium text-[#48544E] mb-1">
                    Card Number
                  </label>
                  <div className="relative">
                    <input
                      id="pay-card-number"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="5399 4218 8810 4242"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                      className="w-full bg-[#F8F7F4] border border-[#E4E4DD] focus:border-[#0F3D2E] focus:outline-none rounded-lg px-3.5 py-2.5 pr-24 font-mono text-sm tabular-nums"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#48544E]">
                      {cardBrand}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="pay-card-expiry" className="block text-xs font-medium text-[#48544E] mb-1">
                      Expiry Date
                    </label>
                    <input
                      id="pay-card-expiry"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="MM/YY"
                      value={expiry}
                      onChange={(e) => setExpiry(formatCardExpiry(e.target.value))}
                      className="w-full bg-[#F8F7F4] border border-[#E4E4DD] focus:border-[#0F3D2E] focus:outline-none rounded-lg px-3.5 py-2.5 font-mono text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="pay-card-cvv" className="block text-xs font-medium text-[#48544E] mb-1">
                      CVV
                    </label>
                    <input
                      id="pay-card-cvv"
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      autoComplete="off"
                      placeholder="482"
                      value={cvv}
                      onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      className="w-full bg-[#F8F7F4] border border-[#E4E4DD] focus:border-[#0F3D2E] focus:outline-none rounded-lg px-3.5 py-2.5 font-mono text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="pay-card-holder" className="block text-xs font-medium text-[#48544E] mb-1">
                    Cardholder Name
                  </label>
                  <input
                    id="pay-card-holder"
                    type="text"
                    value={cardholderName}
                    onChange={(e) => setCardholderName(e.target.value)}
                    placeholder="Full name on card"
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] focus:border-[#0F3D2E] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm"
                  />
                </div>

                {cardError && (
                  <p className="text-xs font-medium text-[#B91C1C]" role="alert">
                    {cardError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  <Lock className="w-4 h-4" />
                  Pay {formatNaira(amount)}
                </button>
              </form>
            )}

            {/* Bank Transfer Channel */}
            {channel === 'transfer' && (
              <div className="space-y-4">
                <p className="text-xs text-[#48544E]">
                  Transfer the exact amount to this one-time checkout account, then tap below to confirm instantly.
                </p>

                <div className="bg-[#F8F7F4] border border-[#E4E4DD] rounded-xl p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#6C7872]">Bank Name</span>
                    <span className="font-semibold text-[#141917]">{virtualAccount.bankName}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E4E4DD]">
                    <div>
                      <span className="block text-[#6C7872]">Account Number</span>
                      <span className="font-mono text-lg font-bold text-[#0F3D2E] tracking-wider tabular-nums">
                        {virtualAccount.accountNumber}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('account', virtualAccount.accountNumber)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E4E4DD] bg-white hover:border-[#0F3D2E] rounded-md text-xs font-semibold text-[#141917]"
                    >
                      {copiedField === 'account' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#15803D]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E4E4DD]">
                    <span className="text-[#6C7872]">Account Name</span>
                    <span className="font-semibold text-[#141917]">{virtualAccount.accountName}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E4E4DD]">
                    <span className="text-[#6C7872]">Exact Amount</span>
                    <span className="font-mono font-bold text-[#141917] tabular-nums">
                      {formatNaira(amount)}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-center text-[#6C7872] font-mono tabular-nums">
                  Account expires in {formattedCountdown}
                </p>

                <button
                  type="button"
                  onClick={() => runSimulatedConfirmation('transfer')}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  I've Sent {formatNaira(amount)}
                </button>
              </div>
            )}

            {/* USSD Channel */}
            {channel === 'ussd' && (
              <div className="space-y-4">
                <div>
                  <label htmlFor="pay-ussd-bank" className="block text-xs font-medium text-[#48544E] mb-1.5">
                    Select Your Nigerian Bank
                  </label>
                  <select
                    id="pay-ussd-bank"
                    value={ussdBankId}
                    onChange={(e) => setUssdBankId(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] focus:border-[#0F3D2E] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm font-medium"
                  >
                    {USSD_BANKS.map((bank) => (
                      <option key={bank.id} value={bank.id}>
                        {bank.name} ({bank.prefix.replace(/\*$/, '#')})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-[#F8F7F4] border border-[#E4E4DD] rounded-xl p-4 text-center space-y-2.5">
                  <p className="text-xs text-[#6C7872]">Dial this code on your phone to authorize payment</p>
                  <p className="font-mono text-xl font-bold text-[#0F3D2E] tracking-wide tabular-nums">
                    {ussdCode}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy('ussd', ussdCode)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E4E4DD] bg-white hover:border-[#0F3D2E] rounded-md text-xs font-semibold text-[#141917]"
                  >
                    {copiedField === 'ussd' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        Code Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy USSD Code
                      </>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => runSimulatedConfirmation('ussd')}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  I've Completed USSD Payment
                </button>
              </div>
            )}

            {/* Pay on Delivery Channel */}
            {channel === 'pod' && (
              <div className="space-y-4">
                <div className="bg-[#F8F7F4] border border-[#E4E4DD] rounded-xl p-4 space-y-2 text-xs text-[#48544E]">
                  <p className="font-semibold text-[#141917] text-sm">Pay Cash or POS at Handover</p>
                  <p>
                    No upfront payment is deducted right now. Your order is immediately confirmed and routed to your selected Calabar market seller(s) for preparation.
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-[#E4E4DD] text-[#141917]">
                    <span>Due on Arrival</span>
                    <span className="font-mono font-bold tabular-nums">{formatNaira(amount)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => runSimulatedConfirmation('pod')}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm Order · Pay on Delivery
                </button>
              </div>
            )}

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#6C7872] pt-1 border-t border-[#E4E4DD]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F3D2E]" />
              <span>Simulated sandbox checkout — no real funds are debited</span>
            </div>
          </div>
        )}

        {/* STAGE 2: PROCESSING */}
        {stage === 'processing' && (
          <div className="p-8 space-y-6" aria-live="polite">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-[#E6F2EC] text-[#0F3D2E] flex items-center justify-center mx-auto">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#141917]">
                {channel === 'pod' ? 'Confirming Order Reservation' : 'Confirming Payment'}
              </h3>
              <p className="text-xs text-[#6C7872]">
                Please wait a moment while we finalize {formatNaira(amount)}.
              </p>
            </div>

            <ol className="space-y-3 text-xs">
              {activeSteps.map((stepText, idx) => {
                const done = idx < processingStepIdx;
                const current = idx === processingStepIdx;
                return (
                  <li key={stepText} className="flex items-center gap-3">
                    {done ? (
                      <span className="w-5 h-5 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" />
                      </span>
                    ) : current ? (
                      <span className="w-5 h-5 rounded-full border-2 border-[#0F3D2E] flex items-center justify-center shrink-0">
                        <span className="w-2 h-2 rounded-full bg-[#0F3D2E] animate-pulse" />
                      </span>
                    ) : (
                      <span className="w-5 h-5 rounded-full border border-[#D4D6CE] shrink-0" />
                    )}
                    <span className={done || current ? 'text-[#141917] font-medium' : 'text-[#8C9690]'}>
                      {stepText}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* STAGE 3: PAYMENT CONFIRMED */}
        {stage === 'confirmed' && confirmedReceipt && confirmedOrder && (
          <div className="p-6 space-y-5" aria-live="polite">
            <div className="text-center space-y-2 pt-1">
              <div className="w-14 h-14 rounded-full bg-[#E6F2EC] text-[#15803D] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
                {confirmedReceipt.status}
              </p>
              <h3 className="font-mono text-2xl font-bold text-[#141917] tabular-nums">
                {formatNaira(confirmedReceipt.amount)}
              </h3>
              <p className="text-xs text-[#48544E]">
                Order <strong className="font-mono text-[#141917]">{confirmedOrder.orderNumber}</strong> has been sent to your Calabar market seller(s).
              </p>
            </div>

            <div className="bg-[#F8F7F4] border border-[#E4E4DD] rounded-xl p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6C7872]">Transaction Ref</span>
                <span className="font-mono font-semibold text-[#141917]">{confirmedReceipt.reference}</span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E4E4DD]">
                <span className="text-[#6C7872]">Payment Channel</span>
                <span className="font-medium text-[#141917]">{confirmedReceipt.maskedDetail}</span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E4E4DD]">
                <span className="text-[#6C7872]">Auth Code</span>
                <span className="font-mono text-[#141917]">{confirmedReceipt.authorizationCode}</span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E4E4DD]">
                <span className="text-[#6C7872]">Timestamp</span>
                <span className="text-[#141917]">
                  {new Date(confirmedReceipt.paidAt).toLocaleTimeString('en-NG', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => handleCopy('ref', confirmedReceipt.reference)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 border border-[#E4E4DD] hover:border-[#0F3D2E] text-xs font-semibold text-[#141917] rounded-lg transition-colors"
              >
                {copiedField === 'ref' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#15803D]" />
                    Reference Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Reference
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onViewOrder(confirmedOrder.id)}
                className="flex-1 py-2.5 px-4 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-lg transition-colors"
              >
                View Order & Receipt
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
