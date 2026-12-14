import React, { useState } from 'react';
import { Building2, CheckCircle2, Lock, ShieldCheck, Store, User, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { BusinessType, CalabarZone, SubscriptionTier } from '../types';
import { CALABAR_ZONES, SUBSCRIPTION_PLANS } from '../utils/geoAndRetail';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  defaultTab?: 'signin' | 'register-customer' | 'register-business';
}

const BUSINESS_TYPES: BusinessType[] = [
  'Supermarket',
  'Minimart',
  'Pharmacy',
  'Cosmetics Store',
  'Wine & Beverage Store',
  'Electronics Store',
  'Fashion Boutique',
  'Household & Cleaning Store',
  'Traditional Market Stall',
  'Retail Store',
];

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  defaultTab = 'signin',
}) => {
  const { registerCustomerAccount, registerBusinessAccount, loginAccount, categories } = useApp();
  const [tab, setTab] = useState<'signin' | 'register-customer' | 'register-business'>(defaultTab);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Sign-in state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Customer registration state
  const [custName, setCustName] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custPhone, setCustPhone] = useState('+234 803 ');
  const [custZone, setCustZone] = useState<CalabarZone>('Marian');
  const [custPassword, setCustPassword] = useState('');

  // Business registration state
  const [bizName, setBizName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [bizType, setBizType] = useState<BusinessType>('Supermarket');
  const [bizZone, setBizZone] = useState<CalabarZone>('Marian');
  const [bizAddress, setBizAddress] = useState('');
  const [bizPhone, setBizPhone] = useState('+234 803 ');
  const [bizEmail, setBizEmail] = useState('');
  const [bizHours, setBizHours] = useState('Mon–Sat 8:00 AM – 8:00 PM');
  const [bizCategory, setBizCategory] = useState(categories[1]?.id || 'cat-supermarket');
  const [bizTier, setBizTier] = useState<SubscriptionTier>('FREE');
  const [bizPassword, setBizPassword] = useState('');

  if (!open) return null;

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await loginAccount(loginEmail, loginPassword);
      if (!res.ok) {
        setError(res.error || 'Could not sign in.');
      } else {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (custPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await registerCustomerAccount({
        fullName: custName,
        email: custEmail,
        phone: custPhone,
        calabarZone: custZone,
        password: custPassword,
      });
      if (!res.ok) {
        setError(res.error || 'Registration failed.');
      } else {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (bizPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await registerBusinessAccount({
        businessName: bizName,
        ownerName,
        businessType: bizType,
        zone: bizZone,
        address: bizAddress,
        phone: bizPhone,
        email: bizEmail,
        businessHours: bizHours,
        primaryCategoryId: bizCategory,
        subscriptionTier: bizTier,
        password: bizPassword,
      });
      if (!res.ok) {
        setError(res.error || 'Business registration failed.');
      } else {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="MARKETMATE AI Account Access"
    >
      <div className="bg-white rounded-2xl border border-[#E5E3DC] shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-[#ECEAE2] px-5 py-4 flex items-center justify-between z-10">
          <div>
            <h2 className="font-display text-lg font-bold text-[#141917]">
              MARKETMATE AI Account
            </h2>
            <p className="text-xs text-[#55615B]">
              Find it. Compare it. Get it. · Customer & Business Portal Access
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#55615B] hover:bg-[#F2F1EC]"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Role Tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-3 gap-1.5 bg-[#F4F3EE] p-1 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setError('');
              }}
              className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors ${
                tab === 'signin' ? 'bg-white text-[#0F3D2E] shadow-xs' : 'text-[#55615B]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register-customer');
                setError('');
              }}
              className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1 ${
                tab === 'register-customer' ? 'bg-white text-[#0F3D2E] shadow-xs' : 'text-[#55615B]'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Customer
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register-business');
                setError('');
              }}
              className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1 ${
                tab === 'register-business' ? 'bg-white text-[#0F3D2E] shadow-xs' : 'text-[#55615B]'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              List Business
            </button>
          </div>
        </div>

        <div className="p-5">
          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          {tab === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#33403A] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#33403A] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-[#0F3D2E] text-white text-sm font-semibold hover:bg-[#16533F] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                {submitting ? 'Verifying...' : 'Sign In'}
              </button>
              <p className="text-[11px] text-[#66736C] text-center">
                New here? Register a Customer account or list your Calabar retail business above, or explore directly in demo mode.
              </p>
            </form>
          )}

          {tab === 'register-customer' && (
            <form onSubmit={handleRegisterCustomer} className="space-y-3.5">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="e.g. Arit Okon"
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Calabar Area</label>
                  <select
                    value={custZone}
                    onChange={(e) => setCustZone(e.target.value as CalabarZone)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  >
                    {CALABAR_ZONES.map((z) => (
                      <option key={z} value={z}>{z}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    placeholder="arit@example.com"
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Phone / WhatsApp</label>
                  <input
                    type="tel"
                    required
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#33403A] mb-1">
                  Password (min. 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={custPassword}
                  onChange={(e) => setCustPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-[#0F3D2E] text-white text-sm font-semibold hover:bg-[#16533F] transition-colors inline-flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                {submitting ? 'Creating Account...' : 'Create Customer Account'}
              </button>
            </form>
          )}

          {tab === 'register-business' && (
            <form onSubmit={handleRegisterBusiness} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Business Name</label>
                  <input
                    type="text"
                    required
                    value={bizName}
                    onChange={(e) => setBizName(e.target.value)}
                    placeholder="e.g. Calabar Plaza Minimart"
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Owner / Manager Name</label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Business Type</label>
                  <select
                    value={bizType}
                    onChange={(e) => setBizType(e.target.value as BusinessType)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  >
                    {BUSINESS_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Calabar Area</label>
                  <select
                    value={bizZone}
                    onChange={(e) => setBizZone(e.target.value as CalabarZone)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  >
                    {CALABAR_ZONES.map((z) => (
                      <option key={z} value={z}>{z}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#33403A] mb-1">Physical Store Address</label>
                <input
                  type="text"
                  required
                  value={bizAddress}
                  onChange={(e) => setBizAddress(e.target.value)}
                  placeholder="Street number, road name, landmark in Calabar"
                  className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Primary Category</label>
                  <select
                    value={bizCategory}
                    onChange={(e) => setBizCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Subscription Plan</label>
                  <select
                    value={bizTier}
                    onChange={(e) => setBizTier(e.target.value as SubscriptionTier)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  >
                    {(Object.keys(SUBSCRIPTION_PLANS) as SubscriptionTier[]).map((tier) => (
                      <option key={tier} value={tier}>
                        {tier} — ₦{SUBSCRIPTION_PLANS[tier].monthlyPriceNgn.toLocaleString('en-NG')}/mo
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Phone / WhatsApp</label>
                  <input
                    type="tel"
                    required
                    value={bizPhone}
                    onChange={(e) => setBizPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Business Email</label>
                  <input
                    type="email"
                    required
                    value={bizEmail}
                    onChange={(e) => setBizEmail(e.target.value)}
                    placeholder="store@business.com"
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Opening Hours</label>
                  <input
                    type="text"
                    required
                    value={bizHours}
                    onChange={(e) => setBizHours(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#33403A] mb-1">Account Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={bizPassword}
                    onChange={(e) => setBizPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCDAD2] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  />
                </div>
              </div>

              {(bizType === 'Pharmacy' || bizType === 'Wine & Beverage Store') && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>
                    {bizType === 'Pharmacy'
                      ? 'Pharmacy accounts require Admin verification before publishing OTC healthcare listings. Prescription-only drug sales are strictly prohibited.'
                      : 'Alcoholic beverage listings require Admin licensing verification and 18+ in-store age checks.'}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-[#0F3D2E] text-white text-sm font-semibold hover:bg-[#16533F] transition-colors inline-flex items-center justify-center gap-2"
              >
                <Building2 className="w-4 h-4" />
                {submitting ? 'Registering Business...' : 'Register Business & Open Portal'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
