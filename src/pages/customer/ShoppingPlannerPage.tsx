import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardPlus,
  HardDriveDownload,
  Plus,
  ShoppingCart,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { optimizeExistingList } from '../../utils/aiAssistant';
import { formatNaira } from '../../utils/format';

export const ShoppingPlannerPage: React.FC = () => {
  const {
    nav,
    shoppingLists,
    products,
    offers,
    sellers,
    markets,
    createShoppingList,
    updateShoppingList,
    deleteShoppingList,
    addShoppingListToCart,
    addToast,
    syncOfflineCacheNow,
    isCachingOffline,
  } = useApp();

  const [activeListId, setActiveListId] = useState<string>(
    nav.param && shoppingLists.some((l) => l.id === nav.param)
      ? nav.param
      : shoppingLists[0]?.id ?? ''
  );

  const [newListName, setNewListName] = useState('');
  const [newListBudget, setNewListBudget] = useState('30000');
  const [creatingList, setCreatingList] = useState(false);

  const [addProductId, setAddProductId] = useState(products[0]?.id ?? '');
  const [addOfferId, setAddOfferId] = useState('');
  const [addQty, setAddQty] = useState(1);

  useEffect(() => {
    if (nav.param && shoppingLists.some((l) => l.id === nav.param)) {
      setActiveListId(nav.param);
    }
  }, [nav.param, shoppingLists]);

  const activeList = shoppingLists.find((l) => l.id === activeListId) ?? shoppingLists[0];

  const availableOffersForAdd = useMemo(
    () => offers.filter((o) => o.productId === addProductId && o.active),
    [offers, addProductId]
  );

  useEffect(() => {
    if (availableOffersForAdd.length > 0 && !availableOffersForAdd.some((o) => o.id === addOfferId)) {
      setAddOfferId(availableOffersForAdd[0].id);
    }
  }, [availableOffersForAdd, addOfferId]);

  const enrichedItems = useMemo(() => {
    if (!activeList) return [];
    return activeList.items
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        const offer = offers.find((o) => o.id === item.offerId);
        if (!product || !offer) return null;
        const seller = sellers.find((s) => s.id === offer.sellerId);
        const market = markets.find((m) => m.id === offer.marketId);
        const altOffers = offers.filter((o) => o.productId === product.id && o.active);
        return {
          ...item,
          product,
          offer,
          seller,
          market,
          altOffers,
          lineTotal: offer.price * item.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [activeList, products, offers, sellers, markets]);

  const totalCost = enrichedItems.reduce((s, i) => s + i.lineTotal, 0);
  const remaining = activeList ? activeList.budget - totalCost : 0;
  const pctUsed = activeList && activeList.budget > 0 ? Math.min(100, Math.round((totalCost / activeList.budget) * 100)) : 0;

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    const budgetNum = Math.max(1000, Number(newListBudget) || 30000);
    if (!newListName.trim()) return;
    const created = createShoppingList(newListName.trim(), budgetNum);
    setActiveListId(created.id);
    setNewListName('');
    setCreatingList(false);
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeList || !addOfferId) return;
    const existing = activeList.items.find((i) => i.offerId === addOfferId);
    const nextItems = existing
      ? activeList.items.map((i) => (i.offerId === addOfferId ? { ...i, quantity: i.quantity + addQty } : i))
      : [
          ...activeList.items,
          { id: `sli-${Date.now()}`, productId: addProductId, offerId: addOfferId, quantity: addQty },
        ];
    updateShoppingList({ ...activeList, items: nextItems });
    setAddQty(1);
    addToast('Added to shopping list', undefined, 'success');
  };

  const handleQtyChange = (itemId: string, qty: number) => {
    if (!activeList) return;
    const nextItems =
      qty <= 0
        ? activeList.items.filter((i) => i.id !== itemId)
        : activeList.items.map((i) => (i.id === itemId ? { ...i, quantity: qty } : i));
    updateShoppingList({ ...activeList, items: nextItems });
  };

  const handleOfferChange = (itemId: string, newOfferId: string) => {
    if (!activeList) return;
    updateShoppingList({
      ...activeList,
      items: activeList.items.map((i) => (i.id === itemId ? { ...i, offerId: newOfferId } : i)),
    });
  };

  const handleAIOptimize = () => {
    if (!activeList || enrichedItems.length === 0) return;
    const current = enrichedItems.map((i) => ({
      offerId: i.offer.id,
      productId: i.product.id,
      productName: i.product.name,
      sellerName: i.seller?.businessName ?? 'Demo Seller',
      marketName: i.market?.name ?? 'Calabar',
      unit: i.offer.unit,
      unitPrice: i.offer.price,
      quantity: i.quantity,
    }));

    const result = optimizeExistingList(current, activeList.budget, {
      products,
      offers,
      sellers,
      markets,
    });

    if (result.savings > 0) {
      updateShoppingList({
        ...activeList,
        items: result.optimizedItems.map((opt, idx) => ({
          id: `sli-opt-${Date.now()}-${idx}`,
          productId: opt.productId,
          offerId: opt.offerId,
          quantity: opt.quantity,
        })),
      });
      addToast(
        `AI saved ${formatNaira(result.savings)}`,
        result.changes[0] ?? 'Switched to lower-cost comparable Calabar demo offers.',
        'success'
      );
    } else {
      addToast('Already optimized', 'Your items already use the lowest comparable Calabar demo offers.', 'info');
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4E4DD]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#141917]">
            Shopping List & Budget Planner
          </h1>
          <p className="text-sm text-[#48544E] mt-1">
            Plan your Calabar market run with live seller offers, unit clarity, budget tracking, and AI cost optimization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <button
            type="button"
            disabled={isCachingOffline}
            onClick={() => syncOfflineCacheNow()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E4E4DD] bg-white hover:border-[#0F3D2E] text-[#141917] text-xs font-semibold rounded-md whitespace-nowrap disabled:opacity-50"
          >
            <HardDriveDownload className="w-3.5 h-3.5 text-[#0F3D2E]" />
            {isCachingOffline ? 'Saving...' : 'Save Offline'}
          </button>
          <button
            type="button"
            onClick={() => setCreatingList((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md whitespace-nowrap"
          >
            <ClipboardPlus className="w-4 h-4" />
            New Shopping List
          </button>
        </div>
      </div>

      {creatingList && (
        <form
          onSubmit={handleCreateList}
          className="bg-white border border-[#E4E4DD] rounded-xl p-5 flex flex-col sm:flex-row gap-3 items-end"
        >
          <div className="flex-1 w-full">
            <label htmlFor="new-list-name" className="block text-xs font-medium text-[#48544E] mb-1">
              List name
            </label>
            <input
              id="new-list-name"
              type="text"
              required
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="e.g., December Household Restock"
              className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div className="w-full sm:w-48">
            <label htmlFor="new-list-budget" className="block text-xs font-medium text-[#48544E] mb-1">
              Target budget (₦)
            </label>
            <input
              id="new-list-budget"
              type="number"
              min={1000}
              step={500}
              required
              value={newListBudget}
              onChange={(e) => setNewListBudget(e.target.value)}
              className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm font-mono"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setCreatingList(false)}
              className="px-3.5 py-2 text-xs text-[#48544E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-[#0F3D2E] text-white text-xs font-semibold rounded-md"
            >
              Create List
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Saved Lists Sidebar */}
        <aside className="lg:col-span-4 space-y-2.5">
          {shoppingLists.map((list) => {
            const est = list.items.reduce((sum, i) => {
              const off = offers.find((o) => o.id === i.offerId);
              return sum + (off ? off.price * i.quantity : 0);
            }, 0);
            const selected = activeList?.id === list.id;
            return (
              <div
                key={list.id}
                className={`bg-white border rounded-xl p-4 transition-colors ${
                  selected ? 'border-[#0F3D2E] bg-[#F2F8F5]/50' : 'border-[#E4E4DD]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveListId(list.id)}
                    className="text-left flex-1 min-w-0"
                  >
                    <p className="text-sm font-semibold text-[#141917] truncate">{list.name}</p>
                    <p className="text-xs text-[#6C7872] mt-0.5 tabular-nums">
                      {list.items.length} items · Budget {formatNaira(list.budget)}
                    </p>
                  </button>
                  {shoppingLists.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteShoppingList(list.id)}
                      aria-label={`Delete ${list.name}`}
                      className="text-[#6C7872] hover:text-[#B91C1C] p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="mt-2 pt-2 border-t border-[#E4E4DD] flex items-center justify-between text-xs tabular-nums">
                  <span className="text-[#6C7872]">Est. Total</span>
                  <span className="font-mono font-semibold text-[#0F3D2E]">{formatNaira(est)}</span>
                </div>
              </div>
            );
          })}
        </aside>

        {/* Active List & Budget Calculator */}
        {activeList && (
          <div className="lg:col-span-8 space-y-5">
            {/* Budget Summary Header */}
            <div className="bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#141917]">{activeList.name}</h2>
                  <p className="text-xs text-[#6C7872] mt-0.5">
                    Edit budget, compare sellers per item, or optimize spend using live Calabar demo records.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="budget-input" className="text-xs text-[#6C7872]">
                    Budget (₦):
                  </label>
                  <input
                    id="budget-input"
                    type="number"
                    min={1000}
                    step={500}
                    value={activeList.budget}
                    onChange={(e) =>
                      updateShoppingList({ ...activeList, budget: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-32 bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-2.5 py-1.5 text-sm font-mono font-semibold text-right tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-2">
                <div className="bg-[#F8F7F4] rounded-lg p-3.5">
                  <p className="text-xs text-[#6C7872]">Shopping Budget</p>
                  <p className="font-mono text-xl font-bold text-[#141917] tabular-nums mt-0.5">
                    {formatNaira(activeList.budget)}
                  </p>
                </div>
                <div className="bg-[#F8F7F4] rounded-lg p-3.5">
                  <p className="text-xs text-[#6C7872]">Estimated Cost</p>
                  <p className="font-mono text-xl font-bold text-[#0F3D2E] tabular-nums mt-0.5">
                    {formatNaira(totalCost)}
                  </p>
                </div>
                <div className="bg-[#F8F7F4] rounded-lg p-3.5">
                  <p className="text-xs text-[#6C7872]">
                    {remaining >= 0 ? 'Remaining Budget' : 'Over Budget'}
                  </p>
                  <p
                    className={`font-mono text-xl font-bold tabular-nums mt-0.5 ${
                      remaining >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {formatNaira(Math.abs(remaining))}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="h-2.5 w-full bg-[#F2F1EC] rounded-sm overflow-hidden">
                  <div
                    className="h-full transition-all duration-200"
                    style={{
                      width: `${pctUsed}%`,
                      backgroundColor: remaining >= 0 ? '#0F3D2E' : '#B91C1C',
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-[#6C7872] tabular-nums">
                  <span>{pctUsed}% of budget allocated</span>
                  <span>{enrichedItems.length} products in list</span>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleAIOptimize}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#E6F2EC] hover:bg-[#D5E9DE] text-[#0F3D2E] text-xs font-semibold rounded-md"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Optimize for Lower Cost
                </button>
                <button
                  type="button"
                  disabled={enrichedItems.length === 0}
                  onClick={() => addShoppingListToCart(activeList.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-40 text-white text-xs font-semibold rounded-md"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  Add Entire List to Cart
                </button>
              </div>
            </div>

            {/* Add Product to List Bar */}
            <form
              onSubmit={handleAddItem}
              className="bg-white border border-[#E4E4DD] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-5">
                <label htmlFor="planner-add-prod" className="block text-xs font-medium text-[#48544E] mb-1">
                  Product
                </label>
                <select
                  id="planner-add-prod"
                  value={addProductId}
                  onChange={(e) => setAddProductId(e.target.value)}
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-2.5 py-2 text-xs"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="planner-add-offer" className="block text-xs font-medium text-[#48544E] mb-1">
                  Seller, Market & Unit
                </label>
                <select
                  id="planner-add-offer"
                  value={addOfferId}
                  onChange={(e) => setAddOfferId(e.target.value)}
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-2.5 py-2 text-xs"
                >
                  {availableOffersForAdd.map((o) => {
                    const m = markets.find((x) => x.id === o.marketId);
                    return (
                      <option key={o.id} value={o.id}>
                        {formatNaira(o.price)} / {o.unit} — {m?.name}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="sm:col-span-1">
                <label htmlFor="planner-add-qty" className="block text-xs font-medium text-[#48544E] mb-1">
                  Qty
                </label>
                <input
                  id="planner-add-qty"
                  type="number"
                  min={1}
                  max={20}
                  value={addQty}
                  onChange={(e) => setAddQty(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-2 py-2 text-xs font-mono text-center"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1 py-2 px-3 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </form>

            {/* Items Table */}
            <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-hidden">
              {enrichedItems.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#6C7872]">
                  This shopping list is empty. Add products above to calculate your Calabar market budget.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                        <th className="px-4 py-3 font-medium">Item</th>
                        <th className="px-4 py-3 font-medium">Selected Seller & Unit</th>
                        <th className="px-4 py-3 font-medium text-center">Qty</th>
                        <th className="px-4 py-3 font-medium text-right">Total</th>
                        <th className="px-4 py-3 font-medium text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E4DD]">
                      {enrichedItems.map((item) => (
                        <tr key={item.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#141917]">{item.product.name}</p>
                            <p className="text-[11px] text-[#6C7872] font-mono tabular-nums">
                              {formatNaira(item.offer.price)} / {item.offer.unit}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              aria-label={`Select seller offer for ${item.product.name}`}
                              value={item.offer.id}
                              onChange={(e) => handleOfferChange(item.id, e.target.value)}
                              className="bg-[#F8F7F4] border border-[#E4E4DD] rounded px-2 py-1 text-xs max-w-[240px]"
                            >
                              {item.altOffers.map((ao) => {
                                const m = markets.find((x) => x.id === ao.marketId);
                                const s = sellers.find((x) => x.id === ao.sellerId);
                                return (
                                  <option key={ao.id} value={ao.id}>
                                    {formatNaira(ao.price)}/{ao.unit} · {m?.name} ({s?.businessName.replace(' (Demo Seller)', '')})
                                  </option>
                                );
                              })}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="inline-flex items-center border border-[#E4E4DD] rounded">
                              <button
                                type="button"
                                aria-label={`Decrease quantity of ${item.product.name}`}
                                onClick={() => handleQtyChange(item.id, item.quantity - 1)}
                                className="px-2 py-0.5 hover:bg-[#F8F7F4]"
                              >
                                −
                              </button>
                              <span className="px-2 font-mono tabular-nums">{item.quantity}</span>
                              <button
                                type="button"
                                aria-label={`Increase quantity of ${item.product.name}`}
                                onClick={() => handleQtyChange(item.id, item.quantity + 1)}
                                className="px-2 py-0.5 hover:bg-[#F8F7F4]"
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-[#141917] tabular-nums">
                            {formatNaira(item.lineTotal)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleQtyChange(item.id, 0)}
                              aria-label={`Remove ${item.product.name} from list`}
                              className="text-[#6C7872] hover:text-[#B91C1C] p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
