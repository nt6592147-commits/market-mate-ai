import React, { useState } from 'react';
import { Camera, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MeasurementUnit, PriceReport } from '../../types';
import { formatNaira, formatRelativeTime } from '../../utils/format';

const UNITS: MeasurementUnit[] = [
  'kg',
  'mudu',
  'paint bucket',
  'basket',
  'heap',
  'bunch',
  'piece',
  '5kg bag',
  '50kg bag',
  'litre',
  'bottle',
  'crate',
  'pack',
  'tuber',
];

export const PriceReportsPage: React.FC = () => {
  const { nav, products, markets, sellers, priceReports, submitPriceReport } = useApp();

  const initialProduct = products.find((p) => p.id === nav.param);

  const [productName, setProductName] = useState(initialProduct?.name ?? '');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState<MeasurementUnit>(initialProduct?.defaultUnit ?? 'mudu');
  const [marketId, setMarketId] = useState(markets[0]?.id ?? 'mkt-marian');
  const [sellerId, setSellerId] = useState('');
  const [observedDate, setObservedDate] = useState('2026-12-13');
  const [reportType, setReportType] = useState<PriceReport['reportType']>('New price observation');
  const [notes, setNotes] = useState('');
  const [photoAttached, setPhotoAttached] = useState(false);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(price);
    if (!productName.trim()) {
      setError('Please enter a product name.');
      return;
    }
    if (!numericPrice || numericPrice < 50) {
      setError('Please enter a realistic Naira price (minimum ₦50).');
      return;
    }
    setError('');
    const matchedProd = products.find(
      (p) => p.name.toLowerCase() === productName.trim().toLowerCase()
    );
    submitPriceReport({
      productName: productName.trim(),
      productId: matchedProd?.id,
      price: numericPrice,
      unit,
      marketId,
      sellerId: sellerId || undefined,
      observedDate,
      reportType,
      notes,
      photoAttached,
    });
    setProductName('');
    setPrice('');
    setNotes('');
    setPhotoAttached(false);
  };

  const filteredReports = statusFilter
    ? priceReports.filter((r) => r.status === statusFilter)
    : priceReports;

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="pb-6 border-b border-[#E4E4DD]">
        <h1 className="font-display text-3xl font-bold text-[#141917]">
          Community Price Contributions
        </h1>
        <p className="text-sm text-[#48544E] mt-1 max-w-2xl">
          Observed a fresh price at Marian, Watt, Ikot Ansa, or 8 Miles market? Submit a price observation or flag an outdated listing. User-submitted community reports are clearly distinguished from seller-confirmed and admin-verified prices.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Submission Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-[#141917]">Submit a Price Report</h2>

          <div className="grid grid-cols-2 gap-2">
            {(['New price observation', 'Outdated price flag'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setReportType(t)}
                className={`py-2 px-3 rounded-md border text-xs font-semibold ${
                  reportType === t
                    ? 'border-[#0F3D2E] bg-[#F2F8F5] text-[#0F3D2E]'
                    : 'border-[#E4E4DD] text-[#48544E]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="pr-product" className="block text-xs font-medium text-[#48544E] mb-1">
              Product Name *
            </label>
            <input
              id="pr-product"
              type="text"
              list="calabar-products-datalist"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g., Long-Grain Local Parboiled Rice"
              className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
            />
            <datalist id="calabar-products-datalist">
              {products.map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pr-price" className="block text-xs font-medium text-[#48544E] mb-1">
                Observed Price (₦) *
              </label>
              <input
                id="pr-price"
                type="number"
                min={50}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="2100"
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label htmlFor="pr-unit" className="block text-xs font-medium text-[#48544E] mb-1">
                Measurement Unit *
              </label>
              <select
                id="pr-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as MeasurementUnit)}
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pr-market" className="block text-xs font-medium text-[#48544E] mb-1">
                Calabar Market *
              </label>
              <select
                id="pr-market"
                value={marketId}
                onChange={(e) => setMarketId(e.target.value)}
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
              >
                {markets.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pr-date" className="block text-xs font-medium text-[#48544E] mb-1">
                Date Observed *
              </label>
              <input
                id="pr-date"
                type="date"
                required
                value={observedDate}
                onChange={(e) => setObservedDate(e.target.value)}
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pr-seller" className="block text-xs font-medium text-[#48544E] mb-1">
              Optional Demo Seller
            </label>
            <select
              id="pr-seller"
              value={sellerId}
              onChange={(e) => setSellerId(e.target.value)}
              className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
            >
              <option value="">General market observation (no specific seller)</option>
              {sellers
                .filter((s) => s.marketId === marketId)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.businessName}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label htmlFor="pr-notes" className="block text-xs font-medium text-[#48544E] mb-1">
              Notes (Optional)
            </label>
            <textarea
              id="pr-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Stall line, quality notes, or size details..."
              className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-xs"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#48544E] cursor-pointer">
            <input
              type="checkbox"
              checked={photoAttached}
              onChange={(e) => setPhotoAttached(e.target.checked)}
              className="accent-[#0F3D2E]"
            />
            <Camera className="w-3.5 h-3.5 text-[#0F3D2E]" />
            Attach simulated stall price photo (Demo)
          </label>

          {error && <p className="text-xs text-[#B91C1C] font-medium">{error}</p>}

          <button
            type="submit"
            className="w-full py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg"
          >
            Submit Price Contribution
          </button>
        </form>

        {/* Price Reporting History */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#141917]">
              Recent Price Reports ({filteredReports.length}) · Demo Data
            </h2>
            <select
              aria-label="Filter price reports by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white border border-[#E4E4DD] rounded-md px-3 py-1.5 text-xs"
            >
              <option value="">All Verification Statuses</option>
              <option value="Pending verification">Pending verification</option>
              <option value="Community reported">Community reported</option>
              <option value="Seller confirmed">Seller confirmed</option>
              <option value="Admin verified">Admin verified</option>
            </select>
          </div>

          <div className="bg-white border border-[#E4E4DD] rounded-xl divide-y divide-[#E4E4DD]">
            {filteredReports.map((rep) => {
              const market = markets.find((m) => m.id === rep.marketId);
              const StatusIcon =
                rep.status === 'Admin verified'
                  ? ShieldCheck
                  : rep.status === 'Seller confirmed'
                    ? CheckCircle2
                    : Clock;
              const statusColor =
                rep.status === 'Admin verified' || rep.status === 'Seller confirmed'
                  ? 'text-[#15803D]'
                  : rep.status === 'Community reported'
                    ? 'text-[#0F3D2E]'
                    : 'text-[#B45309]';

              return (
                <div key={rep.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-[#141917]">{rep.productName}</span>
                      <span className="text-[11px] text-[#6C7872]">· {rep.reportType}</span>
                    </div>
                    <div className="text-xs text-[#6C7872] flex flex-wrap items-center gap-1.5">
                      <span>{market?.name}</span>
                      {rep.sellerName && (
                        <>
                          <span>·</span>
                          <span>{rep.sellerName}</span>
                        </>
                      )}
                      <span>·</span>
                      <span>Observed {rep.observedDate}</span>
                      <span>·</span>
                      <span>By {rep.submittedBy}</span>
                    </div>
                    {rep.notes && <p className="text-xs text-[#48544E]">{rep.notes}</p>}
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <div className="font-mono text-base font-bold text-[#141917] tabular-nums">
                      {formatNaira(rep.price)}
                      <span className="font-sans text-xs font-normal text-[#6C7872]"> / {rep.unit}</span>
                    </div>
                    <div className={`inline-flex items-center gap-1 text-xs font-semibold mt-0.5 ${statusColor}`}>
                      <StatusIcon className="w-3.5 h-3.5" />
                      <span>{rep.status}</span>
                    </div>
                    <div className="text-[11px] text-[#6C7872]">{formatRelativeTime(rep.submittedAt)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
