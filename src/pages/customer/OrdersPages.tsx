import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Package,
  ReceiptText,
  Store,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Order, OrderStatus } from '../../types';
import { formatNaira, formatRelativeTime, formatShortDate } from '../../utils/format';

const STATUS_SEQUENCE: OrderStatus[] = [
  'Order submitted',
  'Seller reviewing',
  'Accepted',
  'Preparing',
  'Ready for pickup',
  'Out for delivery',
  'Completed',
];

function getStatusTone(status: OrderStatus): string {
  if (status === 'Completed') return 'text-[#15803D]';
  if (status === 'Cancelled') return 'text-[#B91C1C]';
  if (status === 'Order submitted' || status === 'Seller reviewing') return 'text-[#B45309]';
  return 'text-[#0F3D2E]';
}

export const OrderConfirmationPage: React.FC = () => {
  const { nav, orders, navigate, switchRole } = useApp();
  const [copiedRef, setCopiedRef] = useState(false);
  const order = orders.find((o) => o.id === nav.param) ?? orders[0];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [order?.id]);

  if (!order) return null;

  const receipt = order.paymentReceipt;
  const isPaid = receipt?.status === 'Payment Confirmed';

  const handleCopyRef = () => {
    if (!receipt) return;
    navigator.clipboard?.writeText(receipt.reference).catch(() => {});
    setCopiedRef(true);
    window.setTimeout(() => setCopiedRef(false), 1800);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="bg-white border border-[#E4E4DD] rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#E6F2EC] text-[#15803D] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
              {receipt ? receipt.status : 'Order Confirmed'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141917] mt-0.5">
              Order {order.orderNumber} Confirmed
            </h1>
            <p className="text-sm text-[#48544E] mt-1">
              {isPaid
                ? 'Your payment has been confirmed and your order has been routed to your selected Calabar market seller(s).'
                : 'Your order is confirmed and has been routed to your selected Calabar market seller(s) for preparation.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-y border-[#E4E4DD] text-xs">
          <div>
            <p className="text-[#6C7872]">Order Status</p>
            <p className={`font-semibold mt-0.5 ${getStatusTone(order.status)}`}>{order.status}</p>
          </div>
          <div>
            <p className="text-[#6C7872]">Fulfillment</p>
            <p className="font-semibold text-[#141917] mt-0.5">
              {order.deliveryMethod} · {order.calabarArea}
            </p>
          </div>
          <div>
            <p className="text-[#6C7872]">{isPaid ? 'Amount Paid' : 'Total Due'}</p>
            <p className="font-mono text-base font-bold text-[#0F3D2E] mt-0.5 tabular-nums">
              {formatNaira(order.total)}
            </p>
          </div>
        </div>

        {receipt && (
          <div className="bg-[#F8F7F4] border border-[#E4E4DD] rounded-xl p-4 sm:p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E4E4DD]">
              <div className="flex items-center gap-2 font-semibold text-[#141917]">
                <ReceiptText className="w-4 h-4 text-[#0F3D2E]" />
                <span>Digital Payment Receipt · {receipt.gateway}</span>
              </div>
              <button
                type="button"
                onClick={handleCopyRef}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#E4E4DD] bg-white hover:border-[#0F3D2E] rounded-md text-[11px] font-semibold text-[#141917]"
              >
                {copiedRef ? (
                  <>
                    <Check className="w-3 h-3 text-[#15803D]" />
                    Copied Ref
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copy Reference
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <p className="text-[#6C7872]">Transaction Reference</p>
                <p className="font-mono font-semibold text-[#141917] mt-0.5">{receipt.reference}</p>
              </div>
              <div>
                <p className="text-[#6C7872]">Payment Status</p>
                <p className="font-semibold text-[#15803D] mt-0.5">{receipt.status}</p>
              </div>
              <div>
                <p className="text-[#6C7872]">Payment Channel</p>
                <p className="font-medium text-[#141917] mt-0.5">{receipt.maskedDetail}</p>
              </div>
              <div>
                <p className="text-[#6C7872]">Authorization Code</p>
                <p className="font-mono text-[#141917] mt-0.5">{receipt.authorizationCode}</p>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <h2 className="text-xs font-semibold text-[#6C7872]">Order Items</h2>
          <div className="divide-y divide-[#E4E4DD] border border-[#E4E4DD] rounded-lg">
            {order.items.map((item) => (
              <div key={item.offerId} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#141917]">
                    {item.quantity}× {item.productName} ({item.unit})
                  </p>
                  <p className="text-[#6C7872]">
                    {item.sellerName} · {item.marketName}
                  </p>
                </div>
                <span className="font-mono font-semibold tabular-nums">
                  {formatNaira(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate({ page: 'orders', param: order.id })}
            className="px-5 py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-lg"
          >
            Track Order Timeline
          </button>
          <button
            type="button"
            onClick={() => switchRole('seller')}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 border border-[#0F3D2E] text-[#0F3D2E] hover:bg-[#F2F8F5] text-xs font-semibold rounded-lg"
          >
            <Store className="w-3.5 h-3.5" />
            Switch to Seller Portal to Accept Order
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'home' })}
            className="px-4 py-2.5 text-xs font-medium text-[#48544E] hover:text-[#141917]"
          >
            Back to Home
          </button>
        </div>
      </div>
    </div>
  );
};

export const OrdersPage: React.FC = () => {
  const { nav, orders, customerProfile, updateOrderStatus } = useApp();
  const customerOrders = orders.filter(
    (o) => o.customerId === customerProfile.id || o.customerName === customerProfile.name
  );
  const visibleOrders = customerOrders.length > 0 ? customerOrders : orders;

  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    nav.param && visibleOrders.some((o) => o.id === nav.param)
      ? nav.param
      : visibleOrders[0]?.id ?? ''
  );

  const selected: Order | undefined =
    visibleOrders.find((o) => o.id === selectedOrderId) ?? visibleOrders[0];

  const getNextSimulatedStatus = (status: OrderStatus, method: Order['deliveryMethod']): OrderStatus | null => {
    if (status === 'Order submitted') return 'Seller reviewing';
    if (status === 'Seller reviewing') return 'Accepted';
    if (status === 'Accepted') return 'Preparing';
    if (status === 'Preparing') return method === 'Market pickup' ? 'Ready for pickup' : 'Out for delivery';
    if (status === 'Ready for pickup' || status === 'Out for delivery') return 'Completed';
    return null;
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="pb-6 border-b border-[#E4E4DD]">
        <h1 className="font-display text-3xl font-bold text-[#141917]">My Orders & Tracking</h1>
        <p className="text-sm text-[#48544E] mt-1">
          View order history, seller fulfillment details, and simulated delivery progression (clearly marked as demo tracking—not live GPS dispatch).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-2.5">
          {visibleOrders.map((ord) => {
            const active = selected?.id === ord.id;
            return (
              <button
                key={ord.id}
                type="button"
                onClick={() => setSelectedOrderId(ord.id)}
                className={`w-full text-left bg-white border rounded-xl p-4 space-y-2 transition-colors ${
                  active ? 'border-[#0F3D2E] bg-[#F2F8F5]/50' : 'border-[#E4E4DD] hover:border-[#0F3D2E]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#141917]">{ord.orderNumber}</span>
                  <span className={`text-xs font-semibold ${getStatusTone(ord.status)}`}>
                    {ord.status}
                  </span>
                </div>
                <p className="text-xs text-[#48544E] truncate">
                  {ord.items.map((i) => i.productName).join(', ')}
                </p>
                <div className="flex items-center justify-between text-[11px] text-[#6C7872] pt-1 border-t border-[#E4E4DD]">
                  <span>
                    {formatShortDate(ord.createdAt)} · {ord.deliveryMethod}
                  </span>
                  <span className="font-mono font-semibold text-[#141917] tabular-nums">
                    {formatNaira(ord.total)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {selected && (
          <div className="lg:col-span-7 bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E4E4DD]">
              <div>
                <p className="text-xs text-[#6C7872]">Demo Order Details</p>
                <h2 className="font-display text-2xl font-bold text-[#141917]">
                  {selected.orderNumber}
                </h2>
                <p className="text-xs text-[#48544E] mt-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0F3D2E]" />
                  {selected.deliveryMethod} · {selected.deliveryAddress} ({selected.calabarArea})
                </p>
              </div>
              <div className="text-right">
                <span className={`text-sm font-bold ${getStatusTone(selected.status)}`}>
                  {selected.status}
                </span>
                <p className="text-[11px] text-[#6C7872] mt-0.5">
                  Updated {formatRelativeTime(selected.updatedAt)}
                </p>
              </div>
            </div>

            {/* Simulated Status Timeline */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#141917]">
                  Order Status Timeline (Simulated Progression)
                </h3>
                {(() => {
                  const next = getNextSimulatedStatus(selected.status, selected.deliveryMethod);
                  if (!next) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(selected.id, next)}
                      className="px-3 py-1 bg-[#E6F2EC] hover:bg-[#D5E9DE] text-[#0F3D2E] text-[11px] font-semibold rounded"
                    >
                      Simulate next step → {next}
                    </button>
                  );
                })()}
              </div>

              <ol className="space-y-3 pl-2">
                {selected.timeline.map((entry, idx) => (
                  <li key={`${entry.status}-${idx}`} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-[#0F3D2E] text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Package className="w-3 h-3" />
                    </div>
                    <div className="min-w-0 flex-1 pb-2 border-b border-[#E4E4DD] last:border-b-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#141917]">{entry.status}</span>
                        <span className="text-[11px] text-[#6C7872] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatRelativeTime(entry.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs text-[#48544E] mt-0.5">{entry.note}</p>
                    </div>
                  </li>
                ))}
              </ol>

              {/* Progress Step Indicator */}
              {selected.status !== 'Cancelled' && (
                <div className="grid grid-cols-7 gap-1 pt-1">
                  {STATUS_SEQUENCE.map((st, idx) => {
                    const currentIdx = STATUS_SEQUENCE.indexOf(selected.status);
                    const reached = idx <= currentIdx;
                    return (
                      <div
                        key={st}
                        title={st}
                        className={`h-1.5 rounded-sm ${reached ? 'bg-[#0F3D2E]' : 'bg-[#EAEAE3]'}`}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Items Summary */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[#141917]">Items & Seller Breakdown</h3>
              <div className="divide-y divide-[#E4E4DD] border border-[#E4E4DD] rounded-lg">
                {selected.items.map((item) => (
                  <div key={item.offerId} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#141917]">
                        {item.quantity}× {item.productName} ({item.unit})
                      </p>
                      <p className="text-[#6C7872]">
                        {item.sellerName} · {item.marketName}
                      </p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatNaira(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="bg-[#F8F7F4] rounded-lg p-4 space-y-1.5 text-xs">
                <div className="flex justify-between text-[#48544E]">
                  <span>Payment Method</span>
                  <span className="font-medium text-[#141917]">
                    {selected.paymentReceipt ? selected.paymentReceipt.maskedDetail : selected.paymentMethod}
                  </span>
                </div>
                {selected.paymentReceipt && (
                  <>
                    <div className="flex justify-between text-[#15803D]">
                      <span>Payment Status</span>
                      <span className="font-semibold">{selected.paymentReceipt.status}</span>
                    </div>
                    <div className="flex justify-between text-[#48544E]">
                      <span>Transaction Ref</span>
                      <span className="font-mono text-[#141917]">{selected.paymentReceipt.reference}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between text-[#48544E]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatNaira(selected.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#48544E]">
                  <span>Delivery Fee</span>
                  <span className="font-mono tabular-nums">{formatNaira(selected.deliveryFee)}</span>
                </div>
                {selected.discount > 0 && (
                  <div className="flex justify-between text-[#15803D]">
                    <span>Discount ({selected.promoCode})</span>
                    <span className="font-mono tabular-nums">−{formatNaira(selected.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-[#141917] text-sm pt-2 border-t border-[#E4E4DD]">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">{formatNaira(selected.total)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
