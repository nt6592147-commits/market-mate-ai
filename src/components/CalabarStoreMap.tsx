import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Clock,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
  Store,
  Wine,
} from 'lucide-react';
import type { CalabarZone, Market, Seller } from '../types';
import {
  buildGoogleMapsDirectionsUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  CALABAR_ZONES,
  calculateDistanceKm,
  getCoordinatesForArea,
  getSellerCoordinates,
  resolveCalabarZone,
} from '../utils/geoAndRetail';

interface CalabarStoreMapProps {
  sellers: Seller[];
  markets: Market[];
  userArea: string;
  onSelectSeller?: (sellerId: string) => void;
  compact?: boolean;
  initialZoneFilter?: CalabarZone | 'all';
}

// Accurate Calabar metropolitan bounding box covering Calabar South (4.93) to 8 Miles (5.06)
const MIN_LAT = 4.928;
const MAX_LAT = 5.066;
const MIN_LNG = 8.308;
const MAX_LNG = 8.362;

function projectPoint(lat: number, lng: number): { xPct: number; yPct: number } {
  const xNorm = (lng - MIN_LNG) / (MAX_LNG - MIN_LNG);
  const yNorm = 1 - (lat - MIN_LAT) / (MAX_LAT - MIN_LAT);
  return {
    xPct: Math.min(92, Math.max(8, xNorm * 100)),
    yPct: Math.min(90, Math.max(10, yNorm * 100)),
  };
}

function getPinColor(businessType?: Seller['businessType']): string {
  switch (businessType) {
    case 'Supermarket':
      return '#0F3D2E';
    case 'Pharmacy':
      return '#0284C7';
    case 'Cosmetics Store':
      return '#BE185D';
    case 'Wine & Beverage Store':
      return '#6D28D9';
    case 'Minimart':
      return '#D97706';
    case 'Electronics Store':
      return '#3730A3';
    case 'Fashion Boutique':
      return '#9D174D';
    default:
      return '#3F6212';
  }
}

export const CalabarStoreMap: React.FC<CalabarStoreMapProps> = ({
  sellers,
  markets,
  userArea,
  onSelectSeller,
  compact = false,
  initialZoneFilter = 'all',
}) => {
  const [zoneFilter, setZoneFilter] = useState<CalabarZone | 'all'>(initialZoneFilter);
  const userCoords = useMemo(() => getCoordinatesForArea(userArea), [userArea]);

  const mappedSellers = useMemo(() => {
    return sellers
      .map((seller) => {
        const coords = getSellerCoordinates(seller, markets);
        const zone = seller.zone ?? resolveCalabarZone(seller.address || seller.stallNumber);
        const distanceKm = calculateDistanceKm(userCoords, coords);
        const pos = projectPoint(coords.lat, coords.lng);
        return { seller, coords, zone, distanceKm, pos };
      })
      .filter((entry) => zoneFilter === 'all' || entry.zone === zoneFilter)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [sellers, markets, userCoords, zoneFilter]);

  const [selectedSellerId, setSelectedSellerId] = useState<string | null>(
    mappedSellers[0]?.seller.id ?? null
  );

  const selectedEntry = useMemo(
    () =>
      mappedSellers.find((e) => e.seller.id === selectedSellerId) ??
      mappedSellers[0] ??
      null,
    [mappedSellers, selectedSellerId]
  );

  const userPin = projectPoint(userCoords.lat, userCoords.lng);

  return (
    <div className="bg-white border border-[#E5E3DC] rounded-xl overflow-hidden">
      {/* Header & Zone filter */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E3DC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF9F6]">
        <div>
          <h3 className="font-display text-base font-bold text-[#141917] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#0F3D2E]" />
            Calabar Local Retail Map
          </h3>
          <p className="text-xs text-[#55615B] mt-0.5">
            Showing {mappedSellers.length} physical retail businesses sorted by distance from{' '}
            <span className="font-semibold text-[#0F3D2E]">{userArea}</span>
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setZoneFilter('all')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              zoneFilter === 'all'
                ? 'bg-[#0F3D2E] text-white'
                : 'bg-white border border-[#E5E3DC] text-[#33403A] hover:border-[#0F3D2E]'
            }`}
          >
            All Calabar ({sellers.length})
          </button>
          {CALABAR_ZONES.map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoneFilter(z)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                zoneFilter === z
                  ? 'bg-[#0F3D2E] text-white'
                  : 'bg-white border border-[#E5E3DC] text-[#33403A] hover:border-[#0F3D2E]'
              }`}
            >
              {z}
            </button>
          ))}
        </div>
      </div>

      <div className={`grid ${compact ? 'lg:grid-cols-5' : 'lg:grid-cols-12'}`}>
        {/* Interactive SVG Geographic Canvas */}
        <div
          className={`${
            compact ? 'lg:col-span-3 h-[300px]' : 'lg:col-span-7 h-[360px] sm:h-[420px]'
          } relative bg-[#EEF3EE] overflow-hidden border-b lg:border-b-0 lg:border-r border-[#E5E3DC]`}
        >
          {/* Stylised Calabar River + Highway + Arterial Road Geography */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Calabar River (West edge) */}
            <path
              d="M 0,0 L 18,0 C 20,25 14,55 12,80 C 10,90 15,96 22,100 L 0,100 Z"
              fill="#CFE4EE"
              opacity="0.7"
            />
            {/* Gridlines */}
            <g stroke="#D9E2DA" strokeWidth="0.35">
              <line x1="25" y1="0" x2="25" y2="100" />
              <line x1="50" y1="0" x2="50" y2="100" />
              <line x1="75" y1="0" x2="75" y2="100" />
              <line x1="0" y1="25" x2="100" y2="25" />
              <line x1="0" y1="50" x2="100" y2="50" />
              <line x1="0" y1="75" x2="100" y2="75" />
            </g>
            {/* Murtala Mohammed Highway (8 Miles -> Ikot Ansa -> Marian -> Calabar South) */}
            <path
              d="M 76,12 Q 70,38 62,62 T 32,88"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* Ndidem Usang Iso / Marian Road + Etta Agbor */}
            <path
              d="M 38,68 Q 55,64 74,60"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path
              d="M 26,82 Q 48,74 68,66"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          </svg>

          {/* Zone Watermark Labels */}
          <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-xs border border-[#E5E3DC] rounded-md px-2.5 py-1 text-[10px] font-mono text-[#33403A] pointer-events-none">
            CALABAR CORRIDOR · 4.93°N – 5.06°N
          </div>
          <span className="absolute left-2 top-1/2 -translate-y-1/2 -rotate-90 text-[10px] font-semibold tracking-widest uppercase text-[#3A6D84]/80 pointer-events-none">
            Calabar River
          </span>

          {/* User Reference Area Pin */}
          <div
            style={{ left: `${userPin.xPct}%`, top: `${userPin.yPct}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none"
            title={`Your selected area: ${userArea}`}
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-blue-600/25">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600 ring-2 ring-white" />
            </span>
          </div>

          {/* Clickable Business Pins */}
          {mappedSellers.map(({ seller, pos }) => {
            const isSelected = selectedEntry?.seller.id === seller.id;
            const pinColor = getPinColor(seller.businessType);
            return (
              <button
                key={seller.id}
                type="button"
                onClick={() => setSelectedSellerId(seller.id)}
                style={{ left: `${pos.xPct}%`, top: `${pos.yPct}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 transition-transform focus:outline-none ${
                  isSelected ? 'z-30 scale-125' : 'z-20 hover:scale-110'
                }`}
                aria-label={`${seller.businessName} (${seller.businessType || 'Retail Store'})`}
                title={`${seller.businessName} — ${seller.businessType || 'Retail Store'}`}
              >
                <span
                  style={{ backgroundColor: pinColor }}
                  className={`flex items-center justify-center w-7 h-7 rounded-full text-white text-[10px] font-bold shadow-md border-2 ${
                    isSelected ? 'border-[#A3E635] ring-4 ring-[#0F3D2E]/20' : 'border-white'
                  }`}
                >
                  {seller.avatarInitials}
                </span>
              </button>
            );
          })}

          {/* Compact Legend */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex flex-wrap items-center gap-2 bg-white/92 backdrop-blur-xs border border-[#E5E3DC] rounded-lg px-2.5 py-1.5 text-[10px] text-[#33403A]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#0F3D2E]" /> Supermarket
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#0284C7]" /> Pharmacy
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#BE185D]" /> Cosmetics
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#6D28D9]" /> Wine
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#D97706]" /> Minimart
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#3F6212]" /> Market Stall
            </span>
          </div>
        </div>

        {/* Selected Business Detail + Nearby List */}
        <div className={`${compact ? 'lg:col-span-2' : 'lg:col-span-5'} flex flex-col justify-between p-4 sm:p-5 bg-white`}>
          {selectedEntry ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0F3D2E] bg-[#E8F3ED] px-2 py-0.5 rounded">
                      {selectedEntry.seller.businessType || 'Retail Store'}
                    </span>
                    <span className="text-[11px] font-mono text-[#55615B]">
                      {selectedEntry.distanceKm} km away
                    </span>
                  </div>
                  <h4 className="font-display text-lg font-bold text-[#141917] leading-snug">
                    {selectedEntry.seller.businessName}
                  </h4>
                </div>
                {selectedEntry.seller.verificationStatus === 'Demo Verified' && (
                  <BadgeCheck className="w-5 h-5 text-[#0F3D2E] shrink-0" />
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {selectedEntry.seller.pharmacyVerified && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-sky-50 text-sky-800 border border-sky-200 px-2 py-0.5 rounded">
                    <ShieldCheck className="w-3 h-3" /> Verified Pharmacy (OTC)
                  </span>
                )}
                {selectedEntry.seller.alcoholLicensed && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-purple-50 text-purple-800 border border-purple-200 px-2 py-0.5 rounded">
                    <Wine className="w-3 h-3" /> Licensed Alcohol (18+)
                  </span>
                )}
              </div>

              <div className="space-y-1.5 text-xs text-[#44514B]">
                <p className="flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0F3D2E] shrink-0 mt-0.5" />
                  <span>
                    {selectedEntry.seller.address || selectedEntry.seller.stallNumber} ·{' '}
                    <strong className="text-[#141917]">{selectedEntry.zone}</strong>
                  </span>
                </p>
                <p className="flex items-start gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0F3D2E] shrink-0 mt-0.5" />
                  <span>{selectedEntry.seller.businessHours}</span>
                </p>
              </div>

              <p className="text-xs text-[#55615B] leading-relaxed line-clamp-2">
                {selectedEntry.seller.description}
              </p>

              {/* Direct Physical Store Actions: Directions, WhatsApp, Call */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <a
                  href={buildGoogleMapsDirectionsUrl(
                    selectedEntry.coords,
                    selectedEntry.seller.businessName
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0F3D2E] text-white text-xs font-semibold hover:bg-[#16533F] transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Directions
                </a>
                <a
                  href={buildWhatsAppUrl(
                    selectedEntry.seller.whatsapp || selectedEntry.seller.phone,
                    `Hello ${selectedEntry.seller.businessName}, I found your store on MARKETMATE AI. Is this item currently available in-store?`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#E8F5EC] text-[#0F5132] border border-[#C6E4D2] text-xs font-semibold hover:bg-[#D7EEDF] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
                <a
                  href={buildTelUrl(selectedEntry.seller.phone)}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-white border border-[#DCDAD2] text-[#141917] text-xs font-semibold hover:border-[#0F3D2E] transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call
                </a>
              </div>

              {onSelectSeller && (
                <button
                  type="button"
                  onClick={() => onSelectSeller(selectedEntry.seller.id)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#0F3D2E] text-[#0F3D2E] text-xs font-semibold hover:bg-[#0F3D2E] hover:text-white transition-colors"
                >
                  <Store className="w-3.5 h-3.5" />
                  Open Storefront & Products
                </button>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#55615B]">No businesses match the selected Calabar area.</p>
          )}

          {/* Quick Nearby List */}
          {mappedSellers.length > 1 && (
            <div className="mt-4 pt-3 border-t border-[#ECEAE2]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#66736C] mb-2">
                Nearest Calabar Businesses
              </p>
              <div className="space-y-1 max-h-[120px] overflow-y-auto pr-1">
                {mappedSellers.slice(0, 6).map(({ seller, distanceKm }) => (
                  <button
                    key={seller.id}
                    type="button"
                    onClick={() => setSelectedSellerId(seller.id)}
                    className={`w-full flex items-center justify-between text-left px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                      selectedEntry?.seller.id === seller.id
                        ? 'bg-[#EEF5F0] text-[#0F3D2E] font-semibold'
                        : 'hover:bg-[#F5F4F0] text-[#33403A]'
                    }`}
                  >
                    <span className="truncate pr-2">
                      {seller.businessName}{' '}
                      <span className="text-[10px] text-[#66736C]">· {seller.businessType}</span>
                    </span>
                    <span className="font-mono text-[11px] shrink-0 text-[#0F3D2E]">
                      {distanceKm} km
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
