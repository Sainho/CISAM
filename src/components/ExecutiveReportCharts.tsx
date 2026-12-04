import React from 'react';
import {
  REPORT_TOKENS,
  GroupedSeriesItem,
  SimpleBarItem,
  PieSliceItem,
  TimelinePoint,
} from '../utils/executiveReport';

interface GroupedBarChartProps {
  data: GroupedSeriesItem[];
  series1Label: string;
  series2Label: string;
  targetValue: number;
  targetLabel: string;
}

export const GroupedBarChart: React.FC<GroupedBarChartProps> = ({
  data,
  series1Label,
  series2Label,
  targetValue,
  targetLabel,
}) => {
  if (data.length === 0) {
    return (
      <div className="h-[138px] flex items-center justify-center text-[7pt] text-[#475569] bg-[#F7F9FB] border border-[#CBD5E1]">
        Sem dados disponíveis para o recorte selecionado.
      </div>
    );
  }

  const width = 340;
  const height = 142;
  const padTop = 18;
  const padBottom = 34;
  const padLeft = 24;
  const padRight = 10;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxVal = Math.max(
    targetValue,
    ...data.map((d) => Math.max(d.series1, d.series2)),
    1
  );
  const niceMax = Math.ceil(maxVal * 1.15);
  const ticks = [0, Math.round(niceMax / 2), niceMax];

  const groupW = chartW / data.length;
  const barW = Math.min(14, Math.max(6, (groupW - 8) / 2));

  const yPos = (val: number) => padTop + chartH - (val / niceMax) * chartH;
  const targetY = yPos(targetValue);

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-2 mb-1 px-0.5 text-[6.5pt] text-[#475569]">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 inline-block" style={{ backgroundColor: REPORT_TOKENS.navy }} />
            {series1Label}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 inline-block" style={{ backgroundColor: REPORT_TOKENS.slateBlue }} />
            {series2Label}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 font-medium" style={{ color: REPORT_TOKENS.targetLine }}>
          <span className="w-3 border-t-[1.5px] border-dashed inline-block" style={{ borderColor: REPORT_TOKENS.targetLine }} />
          {targetLabel}
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[136px] block">
        {/* Gridlines */}
        {ticks.map((t, i) => {
          const y = yPos(t);
          return (
            <g key={i}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={REPORT_TOKENS.neutralBorder}
                strokeWidth={0.6}
              />
              <text
                x={padLeft - 4}
                y={y + 2.5}
                textAnchor="end"
                fontSize="7"
                fill={REPORT_TOKENS.textSecondary}
              >
                {t}
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {data.map((item, idx) => {
          const cx = padLeft + idx * groupW + groupW / 2;
          const x1 = cx - barW - 1;
          const x2 = cx + 1;
          const h1 = (item.series1 / niceMax) * chartH;
          const h2 = (item.series2 / niceMax) * chartH;
          const y1 = padTop + chartH - h1;
          const y2 = padTop + chartH - h2;

          return (
            <g key={item.fullLabel}>
              <rect
                x={x1}
                y={y1}
                width={barW}
                height={Math.max(0, h1)}
                fill={REPORT_TOKENS.navy}
              />
              {item.series1 > 0 && (
                <text
                  x={x1 + barW / 2}
                  y={y1 - 2.5}
                  textAnchor="middle"
                  fontSize="6.5"
                  fontWeight="700"
                  fill={REPORT_TOKENS.textPrimary}
                >
                  {item.series1}
                </text>
              )}

              <rect
                x={x2}
                y={y2}
                width={barW}
                height={Math.max(0, h2)}
                fill={REPORT_TOKENS.slateBlue}
              />
              {item.series2 > 0 && (
                <text
                  x={x2 + barW / 2}
                  y={y2 - 2.5}
                  textAnchor="middle"
                  fontSize="6.5"
                  fontWeight="500"
                  fill={REPORT_TOKENS.textSecondary}
                >
                  {item.series2}
                </text>
              )}

              <text
                x={cx}
                y={padTop + chartH + 10}
                textAnchor="middle"
                fontSize="6.5"
                fill={REPORT_TOKENS.textSecondary}
              >
                {item.label}
              </text>
              <text
                x={cx}
                y={padTop + chartH + 19}
                textAnchor="middle"
                fontSize="6"
                fontWeight="700"
                fill={REPORT_TOKENS.navy}
              >
                {Math.round(item.pct)}%
              </text>
            </g>
          );
        })}

        {/* Target reference line */}
        <line
          x1={padLeft}
          y1={targetY}
          x2={width - padRight}
          y2={targetY}
          stroke={REPORT_TOKENS.targetLine}
          strokeWidth={1.25}
          strokeDasharray="3 2"
        />
      </svg>
    </div>
  );
};

interface SimpleBarChartProps {
  data: SimpleBarItem[];
  targetValue: number;
  targetLabel: string;
}

export const SimpleBarChart: React.FC<SimpleBarChartProps> = ({
  data,
  targetValue,
  targetLabel,
}) => {
  if (data.length === 0) {
    return (
      <div className="h-[138px] flex items-center justify-center text-[7pt] text-[#475569] bg-[#F7F9FB] border border-[#CBD5E1]">
        Sem ocorrências registradas no recorte selecionado.
      </div>
    );
  }

  const width = 340;
  const height = 142;
  const padTop = 18;
  const padBottom = 34;
  const padLeft = 24;
  const padRight = 10;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxVal = Math.max(targetValue, ...data.map((d) => d.value), 1);
  const niceMax = Math.ceil(maxVal * 1.18);
  const ticks = [0, Math.round(niceMax / 2), niceMax];

  const groupW = chartW / data.length;
  const barW = Math.min(24, Math.max(10, groupW * 0.56));
  const yPos = (val: number) => padTop + chartH - (val / niceMax) * chartH;
  const targetY = yPos(targetValue);

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-2 mb-1 px-0.5 text-[6.5pt] text-[#475569]">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 inline-block" style={{ backgroundColor: REPORT_TOKENS.steelBlue }} />
          Frequência por Tipo (%)
        </span>
        <span className="inline-flex items-center gap-1 font-medium" style={{ color: REPORT_TOKENS.targetLine }}>
          <span className="w-3 border-t-[1.5px] border-dashed inline-block" style={{ borderColor: REPORT_TOKENS.targetLine }} />
          {targetLabel}
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[136px] block">
        {ticks.map((t, i) => {
          const y = yPos(t);
          return (
            <g key={i}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={REPORT_TOKENS.neutralBorder}
                strokeWidth={0.6}
              />
              <text
                x={padLeft - 4}
                y={y + 2.5}
                textAnchor="end"
                fontSize="7"
                fill={REPORT_TOKENS.textSecondary}
              >
                {t}
              </text>
            </g>
          );
        })}

        {data.map((item, idx) => {
          const cx = padLeft + idx * groupW + groupW / 2;
          const x = cx - barW / 2;
          const h = (item.value / niceMax) * chartH;
          const y = padTop + chartH - h;

          return (
            <g key={item.fullLabel}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(0, h)}
                fill={REPORT_TOKENS.steelBlue}
              />
              <text
                x={cx}
                y={y - 2.5}
                textAnchor="middle"
                fontSize="6.8"
                fontWeight="700"
                fill={REPORT_TOKENS.textPrimary}
              >
                {item.value}
              </text>
              <text
                x={cx}
                y={padTop + chartH + 10}
                textAnchor="middle"
                fontSize="6.2"
                fill={REPORT_TOKENS.textSecondary}
              >
                {item.label}
              </text>
              <text
                x={cx}
                y={padTop + chartH + 19}
                textAnchor="middle"
                fontSize="6"
                fontWeight="700"
                fill={REPORT_TOKENS.steelBlue}
              >
                {item.pct.toFixed(0)}%
              </text>
            </g>
          );
        })}

        {/* Reference Target Line */}
        <line
          x1={padLeft}
          y1={targetY}
          x2={width - padRight}
          y2={targetY}
          stroke={REPORT_TOKENS.targetLine}
          strokeWidth={1.25}
          strokeDasharray="3 2"
        />
      </svg>
    </div>
  );
};

interface BlueGrayPieChartProps {
  slices: PieSliceItem[];
}

export const BlueGrayPieChart: React.FC<BlueGrayPieChartProps> = ({ slices }) => {
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  if (total === 0) {
    return (
      <div className="h-[112px] flex items-center justify-center text-[6.5pt] text-[#475569] bg-[#F7F9FB] border border-[#CBD5E1]">
        Sem registros de status.
      </div>
    );
  }

  const cx = 48;
  const cy = 48;
  const r = 40;
  let cumulativeAngle = -Math.PI / 2;

  const paths = slices.map((slice) => {
    const angle = (slice.value / total) * Math.PI * 2;
    const startAngle = cumulativeAngle;
    const endAngle = cumulativeAngle + angle;
    cumulativeAngle = endAngle;

    if (slices.length === 1) {
      return { slice, fullCircle: true, d: '' };
    }

    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const largeArc = angle > Math.PI ? 1 : 0;

    return {
      slice,
      fullCircle: false,
      d: `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`,
    };
  });

  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 96 96" className="w-[88px] h-[88px] shrink-0">
        {paths.map((p) =>
          p.fullCircle ? (
            <circle key={p.slice.label} cx={cx} cy={cy} r={r} fill={p.slice.color} />
          ) : (
            <path
              key={p.slice.label}
              d={p.d}
              fill={p.slice.color}
              stroke="#FFFFFF"
              strokeWidth={1.2}
            />
          )
        )}
      </svg>

      <div className="flex-1 min-w-0 space-y-1">
        {slices.map((s) => (
          <div key={s.label} className="flex items-center justify-between gap-1 text-[6.5pt] leading-tight">
            <span className="inline-flex items-center gap-1 text-[#1E293B] truncate">
              <span
                className="w-2 h-2 shrink-0 inline-block border border-[#CBD5E1]"
                style={{ backgroundColor: s.color }}
              />
              <span className="truncate">{s.label}</span>
            </span>
            <span className="font-bold text-[#1B365D] tabular-nums shrink-0">
              {s.value} ({s.pct.toFixed(0)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

interface TimelineVsTargetChartProps {
  points: TimelinePoint[];
  targetPct: number;
}

export const TimelineVsTargetChart: React.FC<TimelineVsTargetChartProps> = ({
  points,
  targetPct,
}) => {
  if (points.length === 0) {
    return (
      <div className="h-[104px] flex items-center justify-center text-[6.5pt] text-[#475569] bg-[#F7F9FB] border border-[#CBD5E1]">
        Sem histórico temporal no período.
      </div>
    );
  }

  const width = 340;
  const height = 104;
  const padTop = 14;
  const padBottom = 22;
  const padLeft = 28;
  const padRight = 10;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const yPos = (pct: number) => padTop + chartH - (Math.min(100, Math.max(0, pct)) / 100) * chartH;
  const targetY = yPos(targetPct);

  const stepW = chartW / points.length;
  const barW = Math.min(22, Math.max(10, stepW * 0.48));

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-2 mb-0.5 text-[6.2pt] text-[#475569]">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 inline-block" style={{ backgroundColor: REPORT_TOKENS.steelBlue }} />
          Evolução de Tratativa (%)
        </span>
        <span className="inline-flex items-center gap-1 font-medium" style={{ color: REPORT_TOKENS.targetLine }}>
          <span className="w-3 border-t-[1.5px] border-dashed inline-block" style={{ borderColor: REPORT_TOKENS.targetLine }} />
          Meta {targetPct}%
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[98px] block">
        {[0, 50, 100].map((t) => {
          const y = yPos(t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={REPORT_TOKENS.neutralBorder}
                strokeWidth={0.6}
              />
              <text
                x={padLeft - 4}
                y={y + 2.5}
                textAnchor="end"
                fontSize="6.5"
                fill={REPORT_TOKENS.textSecondary}
              >
                {t}%
              </text>
            </g>
          );
        })}

        {points.map((pt, idx) => {
          const cx = padLeft + idx * stepW + stepW / 2;
          const x = cx - barW / 2;
          const h = (pt.pct / 100) * chartH;
          const y = padTop + chartH - h;

          return (
            <g key={pt.fullLabel}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(1.5, h)}
                fill={pt.pct >= targetPct ? REPORT_TOKENS.navy : REPORT_TOKENS.steelBlue}
              />
              <text
                x={cx}
                y={y - 2.5}
                textAnchor="middle"
                fontSize="6.3"
                fontWeight="700"
                fill={REPORT_TOKENS.textPrimary}
              >
                {Math.round(pt.pct)}%
              </text>
              <text
                x={cx}
                y={padTop + chartH + 10}
                textAnchor="middle"
                fontSize="6.3"
                fill={REPORT_TOKENS.textSecondary}
              >
                {pt.label}
              </text>
              <text
                x={cx}
                y={padTop + chartH + 18}
                textAnchor="middle"
                fontSize="5.8"
                fill={REPORT_TOKENS.textSecondary}
              >
                n={pt.total}
              </text>
            </g>
          );
        })}

        <line
          x1={padLeft}
          y1={targetY}
          x2={width - padRight}
          y2={targetY}
          stroke={REPORT_TOKENS.targetLine}
          strokeWidth={1.25}
          strokeDasharray="3 2"
        />
      </svg>
    </div>
  );
};
