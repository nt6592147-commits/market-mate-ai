import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import { PaymentGatewayModal } from '../../components/PaymentGatewayModal';
import { SafeImage } from '../../components/SafeImage';
import { useApp } from '../../context/AppContext';
import { CALABAR_AREAS } from '../../data/seedData';
import type { OrderPaymentMethod, PaymentChannel, PaymentReceipt } from '../../types';
import { applyPromoCode, calculateDeliveryFee, formatNaira } from '../../utils/format';

export const CartPage: React.FC = () => {
  const {
    cart,
    offers,
    sellers,
    markets,
    customerProfile,
    updateCartQuantity,
    removeFromCart,
    replaceCartOfferSeller,
    navigate,
  } = useApp();

  const [deliveryMethod, setDeliveryMethod] = useState<'Home delivery' | 'Market pickup'>('Home delivery');
  const [area, setArea] = useState(customerProfile.defaultArea);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [promoMsg, setPromoMsg] = useState('');

  const subtotal = cart.reduce((s, item) => s + item.unitPrice * item.quantity, 0);
  const deliveryFee = calculateDeliveryFee(deliveryMethod, area, subtotal);
  const promoResult = applyPromoCode(appliedPromo, subtotal);
  const total = Math.max(0, subtotal + deliveryFee - promoResult.discount);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyPromoCode(promoInput, subtotal);
    if (res.valid) {
      setAppliedPromo(res.normalizedCode);
      setPromoMsg(`${res.label} applied (-${formatNaira(res.discount)}).`);
    } else {
      setAppliedPromo('');
      setPromoMsg('Try demo promo codes: CALABAR10 or CALABAR5.');
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#E6F2EC] text-[#0F3D2E] flex items-center justify-center mx-auto">
          <ShoppingCart className="w-6 h-6" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[#141917]">Your shopping cart is empty</h1>
        <p className="text-sm text-[#48544E]">
          Explore Calabar market listings, compare prices across Marian and Watt markets, or let MarketMate Assistant build a budget basket for you.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate({ page: 'explore' })}
            className="px-5 py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg"
          >
            Explore Products
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'assistant' })}
            className="px-5 py-2.5 border border-[#E4E4DD] bg-white hover:border-[#0F3D2E] text-sm font-medium text-[#141917] rounded-lg"
          >
            Ask MarketMate Assistant
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
      <h1 className="font-display text-3xl font-bold text-[#141917] pb-6 border-b border-[#E4E4DD]">
        Shopping Cart ({cart.reduce((s, i) => s + i.quantity, 0)} items)
      </h1>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-3">
          {cart.map((item) => {
            const altOffers = offers.filter((o) => o.productId === item.productId && o.active);
            return (
              <div
                key={item.offerId}
                className="bg-white border border-[#E4E4DD] rounded-xl p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center"
              >
                <div className="w-full sm:w-24 h-24 rounded-lg overflow-hidden bg-[#F2F1EC] shrink-0">
                  <SafeImage src={item.image} alt={item.productName} className="w-full h-full object-cover" />
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <h2 className="text-sm font-semibold text-[#141917]">{item.productName}</h2>
                  <p className="text-xs text-[#6C7872]">
                    Unit: <strong className="text-[#141917]">{item.unit}</strong> · {formatNaira(item.unitPrice)} each
                  </p>

                  {altOffers.length > 1 ? (
                    <div className="pt-1">
                      <label htmlFor={`cart-seller-${item.offerId}`} className="sr-only">
                        Select seller for {item.productName}
                      </label>
                      <select
                        id={`cart-seller-${item.offerId}`}
                        value={item.offerId}
                        onChange={(e) => replaceCartOfferSeller(item.offerId, e.target.value)}
                        className="bg-[#F8F7F4] border border-[#E4E4DD] rounded px-2.5 py-1 text-xs max-w-full"
                      >
                        {altOffers.map((ao) => {
                          const s = sellers.find((x) => x.id === ao.sellerId);
                          const m = markets.find((x) => x.id === ao.marketId);
                          return (
                            <option key={ao.id} value={ao.id}>
                              {s?.businessName} · {m?.name} ({formatNaira(ao.price)}/{ao.unit})
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  ) : (
                    <p className="text-xs text-[#48544E]">
                      {item.sellerName} · {item.marketName}
                    </p>
                  )}
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 shrink-0">
                  <div className="font-mono text-base font-bold text-[#141917] tabular-nums">
                    {formatNaira(item.unitPrice * item.quantity)}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center border border-[#E4E4DD] rounded-md">
                      <button
                        type="button"
                        aria-label={`Decrease quantity for ${item.productName}`}
                        onClick={() => updateCartQuantity(item.offerId, item.quantity - 1)}
                        className="px-2.5 py-1 text-xs font-semibold hover:bg-[#F8F7F4]"
                      >
                        −
                      </button>
                      <span className="px-2.5 py-1 text-xs font-mono tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase quantity for ${item.productName}`}
                        onClick={() => updateCartQuantity(item.offerId, item.quantity + 1)}
                        className="px-2.5 py-1 text-xs font-semibold hover:bg-[#F8F7F4]"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.offerId)}
                      aria-label={`Remove ${item.productName} from cart`}
                      className="p-1.5 text-[#6C7872] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Cart Summary */}
        <aside className="lg:col-span-4 bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-[#141917]">Order Summary</h2>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[#48544E] block">Fulfillment Method</span>
            <div className="grid grid-cols-2 gap-2">
              {(['Home delivery', 'Market pickup'] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setDeliveryMethod(method)}
                  className={`py-2 px-3 rounded-md border text-xs font-semibold transition-colors ${
                    deliveryMethod === method
                      ? 'border-[#0F3D2E] bg-[#F2F8F5] text-[#0F3D2E]'
                      : 'border-[#E4E4DD] text-[#48544E]'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          {deliveryMethod === 'Home delivery' && (
            <div>
              <label htmlFor="cart-area" className="block text-xs font-medium text-[#48544E] mb-1">
                Calabar Delivery Area
              </label>
              <select
                id="cart-area"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-xs"
              >
                {CALABAR_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Promo Code */}
          <form onSubmit={handleApplyPromo} className="space-y-1.5">
            <label htmlFor="promo-code" className="block text-xs font-medium text-[#48544E]">
              Demo Promo Code
            </label>
            <div className="flex gap-2">
              <input
                id="promo-code"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="CALABAR10 or CALABAR5"
                className="flex-1 bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-1.5 text-xs uppercase"
              />
              <button
                type="submit"
                className="px-3 py-1.5 border border-[#0F3D2E] text-[#0F3D2E] text-xs font-semibold rounded-md hover:bg-[#F2F8F5]"
              >
                Apply
              </button>
            </div>
            {promoMsg && (
              <p className={`text-[11px] flex items-center gap-1 ${promoResult.valid ? 'text-[#15803D]' : 'text-[#6C7872]'}`}>
                <Tag className="w-3 h-3" />
                {promoMsg}
              </p>
            )}
          </form>

          <div className="space-y-2 pt-3 border-t border-[#E4E4DD] text-sm">
            <div className="flex justify-between text-[#48544E]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatNaira(subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#48544E]">
              <span>Estimated Delivery</span>
              <span className="font-mono tabular-nums">
                {deliveryFee === 0 ? 'Free (Pickup)' : formatNaira(deliveryFee)}
              </span>
            </div>
            {promoResult.discount > 0 && (
              <div className="flex justify-between text-[#15803D]">
                <span>Promo ({promoResult.normalizedCode})</span>
                <span className="font-mono tabular-nums">−{formatNaira(promoResult.discount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-[#141917] text-base pt-2 border-t border-[#E4E4DD]">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatNaira(total)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              navigate({
                page: 'checkout',
                param: JSON.stringify({ deliveryMethod, area, promoCode: appliedPromo }),
              })
            }
            className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg transition-colors"
          >
            Proceed to Checkout
            <ArrowRight className="w-4 h-4" />
          </button>
        </aside>
      </div>
    </div>
  );
};

const CHECKOUT_PAYMENT_OPTIONS: Array<{
  channel: PaymentChannel;
  method: OrderPaymentMethod;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    channel: 'card',
    method: 'Debit / Credit Card',
    label: 'Debit / Credit Card',
    subtitle: 'Verve, Mastercard & Visa · Instant confirmation',
    icon: CreditCard,
  },
  {
    channel: 'transfer',
    method: 'Instant Bank Transfer',
    label: 'Instant Bank Transfer',
    subtitle: 'One-time Wema Bank checkout account',
    icon: Building2,
  },
  {
    channel: 'ussd',
    method: 'Bank USSD',
    label: 'Bank USSD',
    subtitle: 'GTBank *737#, Access, Zenith, FirstBank & UBA',
    icon: Smartphone,
  },
  {
    channel: 'pod',
    method: 'Pay on Delivery',
    label: 'Pay on Delivery',
    subtitle: 'Pay cash or POS at your Calabar doorstep or stall',
    icon: Truck,
  },
];

function channelToPaymentMethod(channel: PaymentChannel): OrderPaymentMethod {
  return (
    CHECKOUT_PAYMENT_OPTIONS.find((opt) => opt.channel === channel)?.method ??
    'Debit / Credit Card'
  );
}

export const CheckoutPage: React.FC = () => {
  const { cart, customerProfile, nav, placeOrder, navigate } = useApp();

  const parsedParam = (() => {
    try {
      return nav.param ? JSON.parse(nav.param) : {};
    } catch {
      return {};
    }
  })();

  const defaultAddr = customerProfile.addresses.find((a) => a.isDefault) ?? customerProfile.addresses[0];

  const [step, setStep] = useState<'details' | 'review'>('details');
  const [customerName, setCustomerName] = useState(customerProfile.name);
  const [customerPhone, setCustomerPhone] = useState(customerProfile.phone);
  const [deliveryMethod, setDeliveryMethod] = useState<'Home delivery' | 'Market pickup'>(
    parsedParam.deliveryMethod || 'Home delivery'
  );
  const [calabarArea, setCalabarArea] = useState<string>(parsedParam.area || defaultAddr?.area || CALABAR_AREAS[0]);
  const [deliveryAddress, setDeliveryAddress] = useState<string>(defaultAddr?.street || '');
  const [deliveryInstructions, setDeliveryInstructions] = useState<string>(
    defaultAddr?.landmark ? `Landmark: ${defaultAddr.landmark}` : ''
  );
  const [paymentChannel, setPaymentChannel] = useState<PaymentChannel>('card');
  const [formError, setFormError] = useState('');
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [frozenSummary, setFrozenSummary] = useState<{
    subtotal: number;
    deliveryFee: number;
    discount: number;
    total: number;
  } | null>(null);

  const promoCode = parsedParam.promoCode || '';
  const subtotal = cart.reduce((s, item) => s + item.unitPrice * item.quantity, 0);
  const deliveryFee = calculateDeliveryFee(deliveryMethod, calabarArea, subtotal);
  const promoResult = applyPromoCode(promoCode, subtotal);
  const total = Math.max(0, subtotal + deliveryFee - promoResult.discount);
  const selectedPaymentMethod = channelToPaymentMethod(paymentChannel);

  const displaySubtotal = paymentModalOpen && frozenSummary ? frozenSummary.subtotal : subtotal;
  const displayDeliveryFee = paymentModalOpen && frozenSummary ? frozenSummary.deliveryFee : deliveryFee;
  const displayDiscount = paymentModalOpen && frozenSummary ? frozenSummary.discount : promoResult.discount;
  const displayTotal = paymentModalOpen && frozenSummary ? frozenSummary.total : total;

  if (cart.length === 0 && !paymentModalOpen) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#141917]">No items ready for checkout</h1>
        <button
          type="button"
          onClick={() => navigate({ page: 'explore' })}
          className="px-5 py-2.5 bg-[#0F3D2E] text-white text-sm font-semibold rounded-lg"
        >
          Browse Calabar Products
        </button>
      </div>
    );
  }

  const handleContinueToReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      setFormError('Please provide your name and phone number.');
      return;
    }
    if (deliveryMethod === 'Home delivery' && deliveryAddress.trim().length < 5) {
      setFormError('Please enter your Calabar delivery street address.');
      return;
    }
    setFormError('');
    setStep('review');
  };

  const handleOpenPaymentModal = () => {
    setFrozenSummary({
      subtotal,
      deliveryFee,
      discount: promoResult.discount,
      total,
    });
    setPaymentModalOpen(true);
  };

  const handlePaymentConfirmed = (receipt: PaymentReceipt, activeChannel: PaymentChannel) => {
    setPaymentChannel(activeChannel);
    return placeOrder({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      deliveryMethod,
      deliveryAddress:
        deliveryMethod === 'Market pickup'
          ? `Pickup at ${cart[0]?.marketName ?? 'Calabar Market'} stall`
          : deliveryAddress.trim(),
      calabarArea,
      deliveryInstructions: deliveryInstructions.trim(),
      deliveryFee,
      discount: promoResult.discount,
      promoCode: promoResult.valid ? promoResult.normalizedCode : undefined,
      paymentMethod: channelToPaymentMethod(activeChannel),
      paymentReceipt: receipt,
    });
  };

  const handleViewConfirmedOrder = (orderId: string) => {
    setPaymentModalOpen(false);
    navigate({ page: 'order-confirmation', param: orderId });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <button
        type="button"
        onClick={() => (step === 'review' ? setStep('details') : navigate({ page: 'cart' }))}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#48544E] hover:text-[#0F3D2E]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        {step === 'review' ? 'Back to Delivery Details' : 'Back to Cart'}
      </button>

      <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E4E4DD]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#141917]">
            {step === 'details' ? 'Checkout Details' : 'Review & Confirm Payment'}
          </h1>
          <p className="text-xs text-[#6C7872] mt-1">
            Step {step === 'details' ? '1 of 2' : '2 of 2'} · Calabar MarketMate Checkout
          </p>
        </div>
      </div>

      {step === 'details' ? (
        <form onSubmit={handleContinueToReview} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#141917]">Customer & Delivery Information</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-name" className="block text-xs font-medium text-[#48544E] mb-1">
                  Full Name *
                </label>
                <input
                  id="chk-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="chk-phone" className="block text-xs font-medium text-[#48544E] mb-1">
                  Phone Number *
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#48544E] mb-1.5">
                Preferred Fulfillment Method
              </span>
              <div className="grid grid-cols-2 gap-3">
                {(['Home delivery', 'Market pickup'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setDeliveryMethod(method)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      deliveryMethod === method
                        ? 'border-[#0F3D2E] bg-[#F2F8F5]'
                        : 'border-[#E4E4DD]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#141917] flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#0F3D2E]" />
                      {method}
                    </div>
                    <p className="text-[11px] text-[#6C7872] mt-0.5">
                      {method === 'Home delivery' ? 'Dispatch across Calabar' : 'Collect directly from seller stall'}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="chk-area" className="block text-xs font-medium text-[#48544E] mb-1">
                Area in Calabar *
              </label>
              <select
                id="chk-area"
                value={calabarArea}
                onChange={(e) => setCalabarArea(e.target.value)}
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
              >
                {CALABAR_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            {deliveryMethod === 'Home delivery' && (
              <div>
                <label htmlFor="chk-address" className="block text-xs font-medium text-[#48544E] mb-1">
                  Delivery Street Address *
                </label>
                <input
                  id="chk-address"
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House number, street, estate in Calabar"
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label htmlFor="chk-instructions" className="block text-xs font-medium text-[#48544E] mb-1">
                Delivery or Stall Preparation Instructions
              </label>
              <textarea
                id="chk-instructions"
                rows={2}
                value={deliveryInstructions}
                onChange={(e) => setDeliveryInstructions(e.target.value)}
                placeholder="e.g., Clean fresh catfish before packing, call at estate gate..."
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
              />
            </div>

            <div className="pt-2 border-t border-[#E4E4DD] space-y-2">
              <span className="block text-xs font-semibold text-[#141917]">
                Payment Method
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CHECKOUT_PAYMENT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = paymentChannel === opt.channel;
                  return (
                    <label
                      key={opt.channel}
                      className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                        active
                          ? 'border-[#0F3D2E] bg-[#F2F8F5]'
                          : 'border-[#E4E4DD] hover:bg-[#F8F7F4]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={active}
                        onChange={() => setPaymentChannel(opt.channel)}
                        className="accent-[#0F3D2E] mt-0.5"
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-[#141917] flex items-center gap-1.5">
                          <Icon className="w-3.5 h-3.5 text-[#0F3D2E] shrink-0" />
                          {opt.label}
                        </span>
                        <span className="block text-[11px] text-[#6C7872] mt-0.5">
                          {opt.subtitle}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {formError && <p className="text-xs text-[#B91C1C] font-medium">{formError}</p>}

            <button
              type="submit"
              className="w-full py-3 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg"
            >
              Review Order & Proceed to Payment
            </button>
          </div>

          <aside className="lg:col-span-5 bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#141917]">Items ({cart.length})</h2>
            <div className="divide-y divide-[#E4E4DD] max-h-64 overflow-y-auto">
              {cart.map((item) => (
                <div key={item.offerId} className="py-2.5 flex justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[#141917] truncate">
                      {item.quantity}× {item.productName}
                    </p>
                    <p className="text-[11px] text-[#6C7872]">
                      {item.unit} · {item.marketName}
                    </p>
                  </div>
                  <span className="font-mono font-semibold tabular-nums shrink-0">
                    {formatNaira(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-[#E4E4DD] space-y-1.5 text-xs">
              <div className="flex justify-between text-[#48544E]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatNaira(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#48544E]">
                <span>Delivery</span>
                <span className="font-mono tabular-nums">{formatNaira(deliveryFee)}</span>
              </div>
              {promoResult.discount > 0 && (
                <div className="flex justify-between text-[#15803D]">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">−{formatNaira(promoResult.discount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-[#141917] text-sm pt-2 border-t border-[#E4E4DD]">
                <span>Total Due</span>
                <span className="font-mono tabular-nums">{formatNaira(total)}</span>
              </div>
            </div>
          </aside>
        </form>
      ) : (
        <div className="bg-white border border-[#E4E4DD] rounded-xl p-6 lg:p-8 space-y-6">
          <div className="bg-[#F2F8F5] border border-[#CFE4D8] rounded-lg p-4 text-xs text-[#0F3D2E] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]" />
            <div>
              <p className="font-semibold">MarketMate Pay · Instant Confirmation</p>
              <p className="mt-0.5 text-[#335447]">
                Complete payment via {selectedPaymentMethod} to receive an instant payment confirmation receipt and immediately route your order to your selected Calabar market seller(s).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#6C7872]">Customer & Fulfillment</p>
              <p className="font-semibold text-[#141917]">{customerName}</p>
              <p className="text-[#48544E]">{customerPhone}</p>
              <p className="text-[#48544E]">
                {deliveryMethod} — {calabarArea}
              </p>
              {deliveryMethod === 'Home delivery' && (
                <p className="text-[#48544E]">{deliveryAddress}</p>
              )}
              {deliveryInstructions && (
                <p className="text-xs text-[#6C7872]">Note: {deliveryInstructions}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#6C7872]">Payment Summary</p>
              <p className="font-medium text-[#141917]">{selectedPaymentMethod}</p>
              <p className="text-xs text-[#48544E]">Subtotal: {formatNaira(displaySubtotal)}</p>
              <p className="text-xs text-[#48544E]">Delivery fee: {formatNaira(displayDeliveryFee)}</p>
              {displayDiscount > 0 && (
                <p className="text-xs text-[#15803D]">Promo discount: −{formatNaira(displayDiscount)}</p>
              )}
              <p className="font-mono text-xl font-bold text-[#0F3D2E] pt-1 tabular-nums">
                Total: {formatNaira(displayTotal)}
              </p>
            </div>
          </div>

          <div className="border-t border-[#E4E4DD] pt-4 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={() => setStep('details')}
              className="px-4 py-2.5 border border-[#E4E4DD] rounded-lg text-sm font-medium text-[#48544E]"
            >
              Edit Details
            </button>
            <button
              type="button"
              onClick={handleOpenPaymentModal}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg"
            >
              {paymentChannel === 'pod' ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm Order ({formatNaira(displayTotal)})
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  Pay {formatNaira(displayTotal)} Now
                </>
              )}
            </button>
          </div>
        </div>
      )}

      <PaymentGatewayModal
        open={paymentModalOpen}
        amount={displayTotal}
        customerName={customerName}
        customerEmail={customerProfile.email}
        initialChannel={paymentChannel}
        onClose={() => {
          setPaymentModalOpen(false);
          setFrozenSummary(null);
        }}
        onPaymentConfirmed={handlePaymentConfirmed}
        onViewOrder={handleViewConfirmedOrder}
      />
    </div>
  );
};
