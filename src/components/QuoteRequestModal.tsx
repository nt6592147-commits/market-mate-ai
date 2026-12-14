import React, { useEffect, useState } from 'react';
import { FileText, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MeasurementUnit } from '../types';
import { formatNaira } from '../utils/format';
import { validateQuoteRequest } from '../utils/voiceAndAlerts';

const QUOTE_UNITS: MeasurementUnit[] = [
  'mudu',
  'kg',
  'paint bucket',
  'basket',
  '5kg bag',
  '50kg bag',
  'litre',
  'bottle',
  'bunch',
  'heap',
  'crate',
  'pack',
  'tuber',
  'piece',
];

interface QuoteRequestModalProps {
  open: boolean;
  onClose: () => void;
  sellerId: string;
  sellerName: string;
  marketName: string;
  defaultProductId?: string;
  defaultProductName?: string;
  defaultUnit?: MeasurementUnit;
  defaultUnitPrice?: number;
}

export const QuoteRequestModal: React.FC<QuoteRequestModalProps> = ({
  open,
  onClose,
  sellerId,
  sellerName,
  marketName,
  defaultProductId,
  defaultProductName = '',
  defaultUnit = 'mudu',
  defaultUnitPrice,
}) => {
  const { submitQuoteRequest } = useApp();
  const [productName, setProductName] = useState(defaultProductName);
  const [quantity, setQuantity] = useState('5');
  const [unit, setUnit] = useState<MeasurementUnit>(defaultUnit);
  const [targetBudget, setTargetBudget] = useState(
    defaultUnitPrice ? String(Math.round(defaultUnitPrice * 5 * 0.92)) : ''
  );
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setProductName(defaultProductName);
      setUnit(defaultUnit);
      setQuantity('5');
      setTargetBudget(defaultUnitPrice ? String(Math.round(defaultUnitPrice * 5 * 0.92)) : '');
      setNotes('');
      setError('');
    }
  }, [open, defaultProductName, defaultUnit, defaultUnitPrice]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericQty = Number(quantity);
    const numericBudget = targetBudget.trim() ? Number(targetBudget) : undefined;
    const validationErr = validateQuoteRequest({
      productName,
      quantity: numericQty,
      targetBudget: numericBudget,
      notes,
    });
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setError('');
    submitQuoteRequest({
      sellerId,
      productId: defaultProductId,
      productName,
      quantity: numericQty,
      unit,
      targetBudget: numericBudget,
      notes,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quote-request-modal-title"
    >
      <div className="bg-white border border-[#E4E4DD] rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E4DD] flex items-center justify-between gap-3 bg-[#F8F7F4]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0F3D2E] text-[#A3E635] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="quote-request-modal-title"
                className="font-display text-base font-bold text-[#141917] truncate"
              >
                Request Custom Quote
              </h2>
              <p className="text-[11px] text-[#6C7872] truncate">
                {sellerName} · {marketName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quote request modal"
            className="p-1.5 rounded-md text-[#6C7872] hover:text-[#141917] hover:bg-[#EAEAE3]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-[#48544E] leading-relaxed">
            Request a bulk or custom stall rate. Submitting immediately triggers an automated alert notification in the Seller Portal (Demo Mode).
          </p>

          <div>
            <label htmlFor="quote-product-name" className="block text-xs font-medium text-[#48544E] mb-1">
              Product / Items Needed *
            </label>
            <input
              id="quote-product-name"
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g. Long-Grain Local Parboiled Rice"
              className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm text-[#141917]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="quote-quantity" className="block text-xs font-medium text-[#48544E] mb-1">
                Quantity *
              </label>
              <input
                id="quote-quantity"
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="quote-unit" className="block text-xs font-medium text-[#48544E] mb-1">
                Measurement Unit *
              </label>
              <select
                id="quote-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as MeasurementUnit)}
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-2.5 py-2 text-sm"
              >
                {QUOTE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="quote-budget" className="block text-xs font-medium text-[#48544E] mb-1">
                Target Budget (₦)
              </label>
              <input
                id="quote-budget"
                type="number"
                min={100}
                value={targetBudget}
                onChange={(e) => setTargetBudget(e.target.value)}
                placeholder="Optional"
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          {defaultUnitPrice && Number(quantity) > 0 && (
            <p className="text-[11px] text-[#6C7872] tabular-nums">
              Standard listed rate: {formatNaira(defaultUnitPrice)} / {defaultUnit} (approx.{' '}
              {formatNaira(defaultUnitPrice * Number(quantity))} for {quantity} {unit})
            </p>
          )}

          <div>
            <label htmlFor="quote-notes" className="block text-xs font-medium text-[#48544E] mb-1">
              Delivery / Preparation Notes *
            </label>
            <textarea
              id="quote-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Need clean stone-free bags for Saturday family event in State Housing Estate."
              className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm text-[#141917]"
            />
          </div>

          {error && <p className="text-xs font-medium text-[#B91C1C]">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E4E4DD]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#48544E] hover:text-[#141917]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
            >
              Send Quote Request
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
