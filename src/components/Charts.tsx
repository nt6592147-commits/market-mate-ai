import React, { useState } from 'react';
import { formatNaira } from '../utils/format';

export interface LineChartPoint {
  label: string;
  value: number;
}

export const SimpleAreaChart: React.FC<{
  data: LineChartPoint[];
  valueFormatter?: (v: number) => string;
  height?: number;
  strokeColor?: string;
  ariaLabel: string;
}> = ({
  data,
  valueFormatter = (v) => formatNaira(v),
  height = 200,
  strokeColor = '#0F3D2E',
  ariaLabel,
}) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  if (data.length === 0) return null;

  const width = 520;
  const padX = 48;
  const padTop = 20;
  const padBottom = 30;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const values = data.map((d) => d.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = Math.max(1, maxVal - minVal);
  const yMin = Math.max(0, minVal - range * 0.15);
  const yMax = maxVal + range * 0.15;

  const points = data.map((d, idx) => {
    const x = padX + (data.length === 1 ? chartW / 2 : (idx / (data.length - 1)) * chartW);
    const y = padTop + chartH - ((d.value - yMin) / Math.max(1, yMax - yMin)) * chartH;
    return { x, y, ...d };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`;

  const gridTicks = [0, 0.5, 1].map((t) => {
    const val = yMin + (yMax - yMin) * t;
    const y = padTop + chartH - t * chartH;
    return { val, y };
  });

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={ariaLabel}
      >
        {gridTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padX}
              y1={tick.y}
              x2={width - padX}
              y2={tick.y}
              stroke="#E4E4DD"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <text
              x={padX - 8}
              y={tick.y + 4}
              textAnchor="end"
              className="fill-[#6C7872] text-[10px] tabular-nums"
            >
              {valueFormatter(Math.round(tick.val))}
            </text>
          </g>
        ))}

        <path d={areaPath} fill={strokeColor} fillOpacity="0.08" />
        <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />

        {points.map((p, idx) => {
          const isHovered = hoverIndex === idx;
          return (
            <g
              key={p.label}
              onMouseEnter={() => setHoverIndex(idx)}
              onMouseLeave={() => setHoverIndex(null)}
              className="cursor-pointer"
            >
              <circle cx={p.x} cy={p.y} r={isHovered ? 5.5 : 3.5} fill="#FFFFFF" stroke={strokeColor} strokeWidth="2.2" />
              <text
                x={p.x}
                y={height - 8}
                textAnchor="middle"
                className="fill-[#6C7872] text-[10px]"
              >
                {p.label}
              </text>
              {isHovered && (
                <g>
                  <rect
                    x={Math.min(width - 110, Math.max(8, p.x - 48))}
                    y={Math.max(2, p.y - 34)}
                    width="96"
                    height="24"
                    rx="5"
                    fill="#141917"
                  />
                  <text
                    x={Math.min(width - 62, Math.max(56, p.x))}
                    y={Math.max(17, p.y - 18)}
                    textAnchor="middle"
                    className="fill-white text-[10px] font-medium tabular-nums"
                  >
                    {valueFormatter(p.value)}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export interface BarChartDatum {
  label: string;
  value: number;
  sublabel?: string;
  highlight?: boolean;
}

export const HorizontalBarChart: React.FC<{
  data: BarChartDatum[];
  valueFormatter?: (v: number) => string;
}> = ({ data, valueFormatter = (v) => v.toString() }) => {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-3">
      {data.map((item) => {
        const pct = Math.max(6, Math.round((item.value / max) * 100));
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <div className="min-w-0 truncate">
                <span className="font-medium text-[#141917]">{item.label}</span>
                {item.sublabel && (
                  <span className="text-xs text-[#6C7872] ml-2">{item.sublabel}</span>
                )}
              </div>
              <span className="font-mono text-xs font-semibold text-[#141917] tabular-nums shrink-0">
                {valueFormatter(item.value)}
              </span>
            </div>
            <div className="w-full h-2 bg-[#F2F1EC] rounded-sm overflow-hidden">
              <div
                className="h-full rounded-sm transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: item.highlight ? '#4D7C0F' : '#0F3D2E',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const VerticalBarChart: React.FC<{
  data: BarChartDatum[];
  valueFormatter?: (v: number) => string;
  height?: number;
}> = ({ data, valueFormatter = (v) => v.toString(), height = 170 }) => {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end justify-between gap-3 pt-6" style={{ height }}>
      {data.map((item) => {
        const pct = Math.max(10, Math.round((item.value / max) * 100));
        return (
          <div key={item.label} className="flex-1 flex flex-col items-center h-full justify-end gap-1.5 min-w-0">
            <span className="text-[11px] font-semibold text-[#48544E] tabular-nums shrink-0">
              {valueFormatter(item.value)}
            </span>
            <div className="w-full max-w-[44px] bg-[#F2F1EC] rounded-t-sm flex-1 min-h-0 flex items-end overflow-hidden">
              <div
                className="w-full rounded-t-sm transition-all duration-300"
                style={{
                  height: `${pct}%`,
                  backgroundColor: item.highlight ? '#4D7C0F' : '#0F3D2E',
                }}
              />
            </div>
            <span className="text-[11px] leading-normal pb-0.5 text-[#6C7872] shrink-0">{item.label}</span>
          </div>
        );
      })}
    </div>
  );
};
