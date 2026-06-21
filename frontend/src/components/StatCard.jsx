/**
 * StatCard - بطاقة إحصائية KPI قابلة لإعادة الاستخدام.
 * يدعم: الألوان، اتجاه التغير، الوضع الداكن، RTL، النقر، مؤشر ثانوي، مخطط خطي صغير.
 */

import React, { memo, useEffect, useState, useRef } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

const colorMap = {
  blue:    { bg: 'bg-riadah-100 dark:bg-riadah-900/30',    icon: 'text-riadah-600 dark:text-riadah-300',    gradient: 'from-riadah-500/8 to-transparent dark:from-riadah-400/5', accent: '#003366', spark: '#003366', sparkLight: '#c2d9ff' },
  green:   { bg: 'bg-emerald-100 dark:bg-emerald-900/30', icon: 'text-emerald-600 dark:text-emerald-400', gradient: 'from-emerald-500/8 to-transparent dark:from-emerald-400/5', accent: '#059669', spark: '#059669', sparkLight: '#a7f3d0' },
  red:     { bg: 'bg-red-100 dark:bg-red-900/30',       icon: 'text-red-600 dark:text-red-400',         gradient: 'from-red-500/8 to-transparent dark:from-red-400/5', accent: '#dc2626', spark: '#dc2626', sparkLight: '#fecaca' },
  yellow:  { bg: 'bg-amber-100 dark:bg-amber-900/30',   icon: 'text-amber-600 dark:text-amber-400',    gradient: 'from-amber-500/8 to-transparent dark:from-amber-400/5', accent: '#d97706', spark: '#d97706', sparkLight: '#fde68a' },
  purple:  { bg: 'bg-accent-50 dark:bg-accent-900/30', icon: 'text-accent-600 dark:text-accent-400', gradient: 'from-accent-500/10 to-transparent dark:from-accent-400/10', accent: '#FF6600', spark: '#FF6600', sparkLight: '#fed7aa' },
  indigo:  { bg: 'bg-accent-50 dark:bg-accent-900/30', icon: 'text-accent-600 dark:text-accent-400', gradient: 'from-accent-500/8 to-transparent dark:from-accent-400/5', accent: '#ff6600', spark: '#ff6600', sparkLight: '#ffd8b8' },
  orange:  { bg: 'bg-orange-100 dark:bg-orange-900/30', icon: 'text-orange-600 dark:text-orange-400', gradient: 'from-orange-500/8 to-transparent dark:from-orange-400/5', accent: '#ea580c', spark: '#ea580c', sparkLight: '#fed7aa' },
  teal:    { bg: 'bg-teal-100 dark:bg-teal-900/30',     icon: 'text-teal-600 dark:text-teal-400',      gradient: 'from-teal-500/8 to-transparent dark:from-teal-400/5', accent: '#0d9488', spark: '#0d9488', sparkLight: '#99f6e4' },
};

/* ── Tiny sparkline area generator ── */
function MiniSparkline({ data = [], color = '#003366', height = 32, width = 80 }) {
  if (!data || data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const padding = 2;
  const effectiveHeight = height - padding * 2;
  const effectiveWidth = width - padding * 2;
  const stepX = effectiveWidth / (data.length - 1);

  const points = data.map((v, i) => ({
    x: padding + i * stepX,
    y: padding + effectiveHeight - ((v - min) / range) * effectiveHeight,
  }));

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${points[points.length - 1].x.toFixed(1)},${(height - padding).toFixed(1)} L${points[0].x.toFixed(1)},${(height - padding).toFixed(1)} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="stat-sparkline"
      style={{ width, height }}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`sparkGrad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#sparkGrad-${color.replace('#', '')})`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ── Animated number counter ── */
function AnimatedNumber({ value, duration = 800 }) {
  const [display, setDisplay] = useState(value);
  const prevValue = useRef(value);
  const rafRef = useRef(null);

  useEffect(() => {
    const start = prevValue.current;
    const end = value;
    if (start === end) return;

    const isNumeric = typeof end === 'number' && !isNaN(end) && typeof start === 'number';
    const startTime = performance.now();

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic

      if (isNumeric) {
        setDisplay(Math.round(start + (end - start) * eased));
      } else {
        // For strings just set immediately
        setDisplay(end);
      }

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        setDisplay(end);
        prevValue.current = end;
      }
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [value, duration]);

  // Initialize prevValue on first render
  useEffect(() => {
    prevValue.current = value;
  }, []);

  return <>{display}</>;
}

export default memo(function StatCard({
  title,
  value,
  icon: Icon,
  trend,
  trendLabel,
  color = 'blue',
  onClick,
  subValue,
  chart,
}) {
  const { isRTL } = useI18n();
  const colors = colorMap[color] || colorMap.blue;

  return (
    <div
      onClick={onClick}
      className={`
        relative overflow-hidden
        bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/80 dark:border-gray-700/60
        p-5 card-hover
        ${onClick ? 'cursor-pointer' : ''}
      `}
    >
      {/* Subtle gradient background overlay */}
      <div className={`absolute inset-0 bg-gradient-to-br ${colors.gradient} pointer-events-none`} />

      {/* Decorative corner shape */}
      <div
        className="absolute -top-6 -right-6 w-24 h-24 rounded-full opacity-[0.07] dark:opacity-[0.05] pointer-events-none"
        style={{ background: `radial-gradient(circle, ${colors.accent} 0%, transparent 70%)` }}
      />
      <div
        className="absolute -bottom-4 -left-4 w-16 h-16 rounded-full opacity-[0.05] dark:opacity-[0.03] pointer-events-none"
        style={{ background: `radial-gradient(circle, ${colors.accent} 0%, transparent 70%)` }}
      />

      <div className="relative flex items-start gap-4">
        {/* Icon with gradient background circle */}
        {Icon && (
          <div className={`
            w-13 h-13 rounded-2xl ${colors.bg}
            flex items-center justify-center flex-shrink-0
            shadow-sm
          `}>
            <Icon className={`w-6 h-6 ${colors.icon}`} strokeWidth={1.8} />
          </div>
        )}

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className="text-sm text-gray-500 dark:text-gray-400 truncate font-medium">{title}</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-1 tracking-tight">
            <AnimatedNumber value={value} />
          </p>

          {/* Sub-value (secondary metric) */}
          {subValue != null && (
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">
              {subValue}
            </p>
          )}

          {/* Trend */}
          {trend != null && (
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className={`
                inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-md
                ${trend >= 0
                  ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30'
                  : 'text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/30'
                }
              `}>
                {trend >= 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {trend >= 0 ? '+' : ''}{trend}%
              </span>
              {trendLabel && (
                <span className="text-xs text-gray-400 dark:text-gray-500">
                  {trendLabel}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Sparkline chart */}
        {chart && Array.isArray(chart) && chart.length >= 2 && (
          <div className="flex-shrink-0 mt-1">
            <MiniSparkline data={chart} color={colors.spark} />
          </div>
        )}
      </div>
    </div>
  );
});
