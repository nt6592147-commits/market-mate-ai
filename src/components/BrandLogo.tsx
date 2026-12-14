import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  inverted?: boolean;
  onClick?: () => void;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, inverted = false, onClick }) => {
  const content = (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 sm:w-[30px] sm:h-[30px]"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill={inverted ? '#E6F2EC' : '#0F3D2E'}
        />
        {/* Market basket silhouette with fresh leaf price-tag geometry */}
        <path
          d="M9.5 14.5H22.5L21 23C20.85 23.85 20.1 24.5 19.2 24.5H12.8C11.9 24.5 11.15 23.85 11 23L9.5 14.5Z"
          stroke={inverted ? '#0F3D2E' : '#FFFFFF'}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 14.5V11.8C12.5 9.9 14.05 8.5 16 8.5C17.95 8.5 19.5 9.9 19.5 11.8V14.5"
          stroke={inverted ? '#0F3D2E' : '#FFFFFF'}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M13.5 19.2L15.3 21L18.8 17.5"
          stroke={inverted ? '#4D7C0F' : '#A3E635'}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <span
          className={`font-display text-base sm:text-lg font-bold tracking-tight ${
            inverted ? 'text-white' : 'text-[#0F3D2E]'
          }`}
        >
          MARKETMATE{' '}
          <span className={inverted ? 'text-[#A3E635]' : 'text-[#4D7C0F]'}>AI</span>
        </span>
      )}
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-[#0F3D2E] rounded-md"
        aria-label="MARKETMATE AI Home"
      >
        {content}
      </button>
    );
  }
  return content;
};
