import type { PaymentChannel, PaymentReceipt, PaymentStatus } from '../types';

export interface SimulatedCardInput {
  cardNumber: string;
  expiry: string;
  cvv: string;
  cardholderName: string;
}

export interface VirtualBankAccount {
  bankName: string;
  accountNumber: string;
  accountName: string;
  expiresInMinutes: number;
}

export interface UssdBankOption {
  id: string;
  name: string;
  prefix: string;
  merchantCode: string;
}

export const USSD_BANKS: UssdBankOption[] = [
  { id: 'gtb', name: 'GTBank', prefix: '*737*', merchantCode: '50' },
  { id: 'access', name: 'Access Bank', prefix: '*901*', merchantCode: '000' },
  { id: 'zenith', name: 'Zenith Bank', prefix: '*966*', merchantCode: '000' },
  { id: 'firstbank', name: 'FirstBank', prefix: '*894*', merchantCode: '000' },
  { id: 'uba', name: 'UBA', prefix: '*919*', merchantCode: '000' },
];

export const TEST_SIMULATED_CARD: SimulatedCardInput = {
  cardNumber: '5399 4218 8810 4242',
  expiry: '08/28',
  cvv: '482',
  cardholderName: 'Ekaette Bassey',
};

export function stripCardDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 19);
}

export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatCardExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function detectCardBrand(raw: string): 'Visa' | 'Mastercard' | 'Verve' | 'Card' {
  const digits = stripCardDigits(raw);
  if (!digits) return 'Card';
  if (digits.startsWith('5061') || digits.startsWith('6500') || digits.startsWith('5078')) {
    return 'Verve';
  }
  if (digits.startsWith('4')) return 'Visa';
  if (/^(5[1-5]|222[1-9]|2[3-6]|27[01]|2720)/.test(digits)) return 'Mastercard';
  return 'Card';
}

export function validateSimulatedCard(input: SimulatedCardInput): string | null {
  const digits = stripCardDigits(input.cardNumber);
  if (digits.length < 16) {
    return 'Enter a 16-digit card number or click "Use Test Card".';
  }

  const expiryMatch = /^(\d{2})\/(\d{2})$/.exec(input.expiry.trim());
  if (!expiryMatch) {
    return 'Enter card expiry in MM/YY format.';
  }
  const month = Number(expiryMatch[1]);
  const year = Number(expiryMatch[2]);
  if (month < 1 || month > 12) {
    return 'Card expiry month must be between 01 and 12.';
  }
  if (year < 25) {
    return 'This card appears to be expired.';
  }

  const cvvDigits = input.cvv.replace(/\D/g, '');
  if (cvvDigits.length < 3 || cvvDigits.length > 4) {
    return 'Enter a valid 3 or 4 digit CVV.';
  }

  if (input.cardholderName.trim().length < 2) {
    return 'Enter the cardholder name.';
  }

  return null;
}

export function generateVirtualAccount(seed: string): VirtualBankAccount {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const numeric = String(Math.abs(hash)).padStart(8, '4').slice(0, 8);
  const accountNumber = `78${numeric}`;
  return {
    bankName: 'Wema Bank',
    accountNumber,
    accountName: 'MarketMate Checkout Calabar',
    expiresInMinutes: 15,
  };
}

export function buildUssdDialCode(bankId: string, amount: number): string {
  const bank = USSD_BANKS.find((b) => b.id === bankId) ?? USSD_BANKS[0];
  const roundedAmount = Math.max(100, Math.round(amount));
  const refSuffix = String((roundedAmount % 899) + 100);
  if (bank.id === 'gtb') {
    return `*737*50*${roundedAmount}*${refSuffix}#`;
  }
  return `${bank.prefix}${bank.merchantCode}*${roundedAmount}*${refSuffix}#`;
}

export function generatePaymentReference(nowMs: number = Date.now()): string {
  const suffix = String(nowMs).slice(-6);
  const rand = Math.floor(100 + Math.random() * 899);
  return `MM-PAY-2026-${suffix}${rand}`;
}

export function generateAuthorizationCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let token = '';
  for (let i = 0; i < 6; i += 1) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return `AUTH_CAL_${token}`;
}

export function createSimulatedPaymentReceipt(params: {
  channel: PaymentChannel;
  amount: number;
  cardNumber?: string;
  bankAccount?: VirtualBankAccount;
  ussdBankId?: string;
  paidAt?: string;
}): PaymentReceipt {
  const paidAt = params.paidAt ?? new Date().toISOString();
  const reference = generatePaymentReference();
  const authorizationCode = generateAuthorizationCode();
  const amount = Math.max(0, Math.round(params.amount));

  if (params.channel === 'card') {
    const digits = stripCardDigits(params.cardNumber || TEST_SIMULATED_CARD.cardNumber);
    const last4 = digits.slice(-4) || '4242';
    const brand = detectCardBrand(digits);
    const status: PaymentStatus = 'Payment Confirmed';
    return {
      reference,
      authorizationCode,
      channel: 'card',
      channelLabel: `${brand} Card`,
      status,
      amount,
      paidAt,
      gateway: 'MarketMate Pay',
      maskedDetail: `${brand} •••• ${last4}`,
    };
  }

  if (params.channel === 'transfer') {
    const acct = params.bankAccount ?? generateVirtualAccount(reference);
    return {
      reference,
      authorizationCode,
      channel: 'transfer',
      channelLabel: 'Instant Bank Transfer',
      status: 'Payment Confirmed',
      amount,
      paidAt,
      gateway: 'MarketMate Pay',
      maskedDetail: `${acct.bankName} · ${acct.accountNumber}`,
    };
  }

  if (params.channel === 'ussd') {
    const bank = USSD_BANKS.find((b) => b.id === params.ussdBankId) ?? USSD_BANKS[0];
    const dialCode = buildUssdDialCode(bank.id, amount);
    return {
      reference,
      authorizationCode,
      channel: 'ussd',
      channelLabel: `Bank USSD (${bank.name})`,
      status: 'Payment Confirmed',
      amount,
      paidAt,
      gateway: 'MarketMate Pay',
      maskedDetail: `${bank.name} · ${dialCode}`,
    };
  }

  return {
    reference,
    authorizationCode,
    channel: 'pod',
    channelLabel: 'Pay on Delivery',
    status: 'Pay on Delivery Reserved',
    amount,
    paidAt,
    gateway: 'MarketMate Pay',
    maskedDetail: 'Cash or POS on arrival in Calabar',
  };
}
