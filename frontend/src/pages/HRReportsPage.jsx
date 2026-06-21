/**
 * HRReportsPage - صفحة تقارير الموارد البشرية.
 * تقرير القوى العاملة، الدوران الوظيفي، تكلفة الموظف، الإجازات، الحضور، الأداء.
 * يدعم الوضع الداكن و i18n (RTL العربية/الإنجليزية).
 */

import { useState, useCallback, useEffect } from 'react';
import { hrReportsAPI } from '../api';
import toast from 'react-hot-toast';
import {
  Users, TrendingUp, DollarSign, Calendar, Clock, Star,
  BarChart3, Loader2, RefreshCw, FileText, ArrowUpRight,
  ArrowDownRight, Minus,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

/* ─── الثوابت ─── */
const REPORT_CARDS = [
  { key: 'workforce', labelAr: 'تقرير القوى العاملة', labelEn: 'Workforce Report', icon: Users, color: 'bg-blue-500', bgLight: 'bg-blue-100 dark:bg-blue-900/30', textColor: 'text-blue-600 dark:text-blue-400' },
  { key: 'turnover', labelAr: 'تقرير الدوران الوظيفي', labelEn: 'Turnover Report', icon: TrendingUp, color: 'bg-red-500', bgLight: 'bg-red-100 dark:bg-red-900/30', textColor: 'text-red-600 dark:text-red-400' },
  { key: 'employeeCost', labelAr: 'تكلفة الموظف', labelEn: 'Employee Cost', icon: DollarSign, color: 'bg-emerald-500', bgLight: 'bg-emerald-100 dark:bg-emerald-900/30', textColor: 'text-emerald-600 dark:text-emerald-400' },
  { key: 'leaves', labelAr: 'تقرير الإجازات', labelEn: 'Leave Report', icon: Calendar, color: 'bg-yellow-500', bgLight: 'bg-yellow-100 dark:bg-yellow-900/30', textColor: 'text-yellow-600 dark:text-yellow-400' },
  { key: 'attendance', labelAr: 'تقرير الحضور', labelEn: 'Attendance Report', icon: Clock, color: 'bg-purple-500', bgLight: 'bg-purple-100 dark:bg-purple-900/30', textColor: 'text-purple-600 dark:text-purple-400' },
  { key: 'performance', labelAr: 'تقرير الأداء', labelEn: 'Performance Report', icon: Star, color: 'bg-orange-500', bgLight: 'bg-orange-100 dark:bg-orange-900/30', textColor: 'text-orange-600 dark:text-orange-400' },
];

/* ─── Spinner ─── */
const Spinner = () => (
  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

/* ─── مكون شريط التقدم البسيط ─── */
const ProgressBar = ({ value, max, color = 'bg-riadah-500' }) => {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
      <div className={`h-2 rounded-full ${color} transition-all duration-500`} style={{ width: `${pct}%` }} />
    </div>
  );
};

/* ─── مكون بطاقة التقرير ─── */
const ReportStatCard = ({ icon: Icon, label, value, subLabel, trend, bgLight, textColor, isNumeric = false, numLocale = 'ar-SA' }) => (
  <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
    <div className="flex items-center gap-3">
      <div className={`p-2.5 rounded-lg ${bgLight} ${textColor}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1">
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
        <p className="text-xl font-bold text-gray-900 dark:text-gray-100">
          {isNumeric && typeof value === 'number' ? value.toLocaleString(numLocale) : value}
        </p>
        {subLabel && <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{subLabel}</p>}
        {trend !== undefined && (
          <div className={`flex items-center gap-0.5 text-xs mt-0.5 ${trend > 0 ? 'text-green-600 dark:text-green-400' : trend < 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-500'}`}>
            {trend > 0 ? <ArrowUpRight className="w-3 h-3" /> : trend < 0 ? <ArrowDownRight className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
            <span>{Math.abs(trend)}%</span>
          </div>
        )}
      </div>
    </div>
  </div>
);

export default function HRReportsPage() {
  const { t, locale } = useI18n();
  const numLocale = locale === 'ar' ? 'ar-SA' : 'en-US';

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  /* ─── بيانات التقارير ─── */
  const [workforceData, setWorkforceData] = useState(null);
  const [turnoverData, setTurnoverData] = useState(null);
  const [employeeCostData, setEmployeeCostData] = useState(null);
  const [leavesData, setLeavesData] = useState(null);
  const [attendanceData, setAttendanceData] = useState(null);
  const [performanceData, setPerformanceData] = useState(null);

  const [activeReport, setActiveReport] = useState(null);

  // ──────────────────────── Data Fetching ────────────────────────

  const fetchAllReports = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const promises = [
        hrReportsAPI.getWorkforceReport().then((r) => setWorkforceData(r.data)).catch(() => setWorkforceData(null)),
        hrReportsAPI.getTurnoverReport().then((r) => setTurnoverData(r.data)).catch(() => setTurnoverData(null)),
        hrReportsAPI.getEmployeeCostReport().then((r) => setEmployeeCostData(r.data)).catch(() => setEmployeeCostData(null)),
        hrReportsAPI.getLeaveReport().then((r) => setLeavesData(r.data)).catch(() => setLeavesData(null)),
        hrReportsAPI.getAttendanceReport().then((r) => setAttendanceData(r.data)).catch(() => setAttendanceData(null)),
        hrReportsAPI.getPerformanceReport().then((r) => setPerformanceData(r.data)).catch(() => setPerformanceData(null)),
      ];
      await Promise.allSettled(promises);
    } catch {
      toast.error(t('errorLoadingData') || 'خطأ في تحميل البيانات');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => { fetchAllReports(); }, [fetchAllReports]);

  const handleRefresh = () => { fetchAllReports(true); };

  // ──────────────────────── Render Detail Panels ────────────────────────

  const formatCurrency = (val) => {
    const num = Number(val || 0);
    return num.toLocaleString(numLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const renderWorkforceDetail = () => {
    if (!workforceData) return (
      <div className="p-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</div>
    );
    const d = workforceData;
    const departments = d.department_distribution || d.departments || [];
    const totalEmployees = d.total_employees || d.headcount || departments.reduce((s, dp) => s + (dp.count || dp.employees || 0), 0);

    return (
      <div className="space-y-6 p-5">
        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <ReportStatCard icon={Users} label={t('totalEmployees') || 'إجمالي الموظفين'} value={totalEmployees} bgLight="bg-blue-100 dark:bg-blue-900/30" textColor="text-blue-600 dark:text-blue-400" isNumeric numLocale={numLocale} />
          <ReportStatCard icon={BarChart3} label={t('departments') || 'الأقسام'} value={departments.length} bgLight="bg-emerald-100 dark:bg-emerald-900/30" textColor="text-emerald-600 dark:text-emerald-400" isNumeric numLocale={numLocale} />
          <ReportStatCard icon={Users} label={t('activeEmployees') || 'موظفون نشطون'} value={d.active_employees || totalEmployees} bgLight="bg-green-100 dark:bg-green-900/30" textColor="text-green-600 dark:text-green-400" isNumeric numLocale={numLocale} />
          <ReportStatCard icon={Users} label={t('newHires') || 'تعيينات جديدة'} value={d.new_hires || 0} trend={d.new_hires_trend} bgLight="bg-purple-100 dark:bg-purple-900/30" textColor="text-purple-600 dark:text-purple-400" isNumeric numLocale={numLocale} />
        </div>

        {/* Department Distribution */}
        {departments.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t('departmentDistribution') || 'توزيع الأقسام'}</h4>
            <div className="space-y-3">
              {departments.sort((a, b) => (b.count || b.employees || 0) - (a.count || a.employees || 0)).map((dept, i) => {
                const count = dept.count || dept.employees || 0;
                const maxCount = Math.max(...departments.map((dp) => dp.count || dp.employees || 0), 1);
                return (
                  <div key={dept.id || dept.name || i} className="flex items-center gap-3">
                    <span className="text-sm text-gray-600 dark:text-gray-300 w-32 shrink-0 truncate">{dept.name || dept.department || '-'}</span>
                    <div className="flex-1">
                      <ProgressBar value={count} max={maxCount} color={['bg-blue-500', 'bg-emerald-500', 'bg-yellow-500', 'bg-purple-500', 'bg-orange-500'][i % 5]} />
                    </div>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300 w-8 text-left">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderTurnoverDetail = () => {
    if (!turnoverData) return (
      <div className="p-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</div>
    );
    const d = turnoverData;
    return (
      <div className="space-y-6 p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <ReportStatCard icon={TrendingUp} label={t('turnoverRate') || 'معدل الدوران'} value={`${d.turnover_rate || 0}%`} bgLight="bg-red-100 dark:bg-red-900/30" textColor="text-red-600 dark:text-red-400" trend={d.turnover_rate ? -d.turnover_rate : 0} />
          <ReportStatCard icon={Users} label={t('totalHires') || 'إجمالي التعيينات'} value={d.total_hires || 0} bgLight="bg-green-100 dark:bg-green-900/30" textColor="text-green-600 dark:text-green-400" isNumeric numLocale={numLocale} trend={d.hires_trend} />
          <ReportStatCard icon={Users} label={t('totalTerminations') || 'إجمالي الفصل'} value={d.total_terminations || 0} bgLight="bg-red-100 dark:bg-red-900/30" textColor="text-red-600 dark:text-red-400" isNumeric numLocale={numLocale} trend={d.terminations_trend} />
          <ReportStatCard icon={Users} label={t('resignations') || 'استقالات'} value={d.resignations || 0} bgLight="bg-yellow-100 dark:bg-yellow-900/30" textColor="text-yellow-600 dark:text-yellow-400" isNumeric numLocale={numLocale} />
        </div>

        {/* Monthly breakdown if available */}
        {(d.monthly_data || d.monthly_breakdown || []).length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t('monthlyBreakdown') || 'التفصيل الشهري'}</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
                    <th className="px-3 py-2 text-right font-medium">{t('month') || 'الشهر'}</th>
                    <th className="px-3 py-2 text-right font-medium">{t('hires') || 'تعيينات'}</th>
                    <th className="px-3 py-2 text-right font-medium">{t('terminations') || 'فصل'}</th>
                    <th className="px-3 py-2 text-right font-medium">{t('rate') || 'المعدل'}</th>
                  </tr>
                </thead>
                <tbody>
                  {(d.monthly_data || d.monthly_breakdown || []).map((row, i) => (
                    <tr key={i} className="border-b border-gray-50 dark:border-gray-700/50">
                      <td className="px-3 py-2 text-gray-700 dark:text-gray-300">{row.month || row.period || '-'}</td>
                      <td className="px-3 py-2 text-green-600 dark:text-green-400">{row.hires || 0}</td>
                      <td className="px-3 py-2 text-red-600 dark:text-red-400">{row.terminations || 0}</td>
                      <td className="px-3 py-2 text-gray-600 dark:text-gray-300">{row.rate || '-'}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderEmployeeCostDetail = () => {
    if (!employeeCostData) return (
      <div className="p-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</div>
    );
    const d = employeeCostData;
    return (
      <div className="space-y-6 p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <ReportStatCard icon={DollarSign} label={t('totalSalaryCost') || 'إجمالي الرواتب'} value={formatCurrency(d.total_salary || d.total_cost || 0)} bgLight="bg-emerald-100 dark:bg-emerald-900/30" textColor="text-emerald-600 dark:text-emerald-400" />
          <ReportStatCard icon={DollarSign} label={t('avgSalary') || 'متوسط الراتب'} value={formatCurrency(d.average_salary || d.avg_salary || 0)} bgLight="bg-blue-100 dark:bg-blue-900/30" textColor="text-blue-600 dark:text-blue-400" />
          <ReportStatCard icon={DollarSign} label={t('allowances') || 'البدلات'} value={formatCurrency(d.total_allowances || 0)} bgLight="bg-yellow-100 dark:bg-yellow-900/30" textColor="text-yellow-600 dark:text-yellow-400" />
          <ReportStatCard icon={DollarSign} label={t('deductions') || 'الخصومات'} value={formatCurrency(d.total_deductions || 0)} bgLight="bg-red-100 dark:bg-red-900/30" textColor="text-red-600 dark:text-red-400" />
        </div>

        {/* Cost breakdown */}
        {(d.by_department || d.department_breakdown || []).length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t('costByDepartment') || 'التكلفة حسب القسم'}</h4>
            <div className="space-y-3">
              {(d.by_department || d.department_breakdown || []).map((dept, i) => {
                const cost = dept.total_cost || dept.cost || dept.salary_cost || 0;
                const maxCost = Math.max(...(d.by_department || d.department_breakdown || []).map((dp) => dp.total_cost || dp.cost || dp.salary_cost || 0), 1);
                return (
                  <div key={dept.id || dept.name || i} className="flex items-center gap-3">
                    <span className="text-sm text-gray-600 dark:text-gray-300 w-32 shrink-0 truncate">{dept.name || dept.department || '-'}</span>
                    <div className="flex-1">
                      <ProgressBar value={cost} max={maxCost} color={['bg-emerald-500', 'bg-blue-500', 'bg-yellow-500', 'bg-purple-500', 'bg-orange-500'][i % 5]} />
                    </div>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{formatCurrency(cost)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderLeavesDetail = () => {
    if (!leavesData) return (
      <div className="p-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</div>
    );
    const d = leavesData;
    const byType = d.by_type || d.leave_types || d.leave_by_type || [];

    return (
      <div className="space-y-6 p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <ReportStatCard icon={Calendar} label={t('totalLeaves') || 'إجمالي الإجازات'} value={d.total_leaves || 0} bgLight="bg-yellow-100 dark:bg-yellow-900/30" textColor="text-yellow-600 dark:text-yellow-400" isNumeric numLocale={numLocale} />
          <ReportStatCard icon={Calendar} label={t('pendingLeaves') || 'إجازات معلقة'} value={d.pending_leaves || 0} bgLight="bg-orange-100 dark:bg-orange-900/30" textColor="text-orange-600 dark:text-orange-400" isNumeric numLocale={numLocale} />
          <ReportStatCard icon={Calendar} label={t('approvedLeaves') || 'إجازات مقبولة'} value={d.approved_leaves || 0} bgLight="bg-green-100 dark:bg-green-900/30" textColor="text-green-600 dark:text-green-400" isNumeric numLocale={numLocale} />
          <ReportStatCard icon={Calendar} label={t('rejectedLeaves') || 'إجازات مرفوضة'} value={d.rejected_leaves || 0} bgLight="bg-red-100 dark:bg-red-900/30" textColor="text-red-600 dark:text-red-400" isNumeric numLocale={numLocale} />
        </div>

        {byType.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t('leavesByType') || 'الإجازات حسب النوع'}</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {byType.map((lt, i) => (
                <div key={i} className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 border border-gray-100 dark:border-gray-600">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{lt.type || lt.leave_type || lt.name || '-'}</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-1">{lt.count || lt.days || 0}</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{lt.days_label || (locale === 'ar' ? 'يوم' : 'days')}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderAttendanceDetail = () => {
    if (!attendanceData) return (
      <div className="p-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</div>
    );
    const d = attendanceData;
    return (
      <div className="space-y-6 p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <ReportStatCard icon={Clock} label={t('attendanceRate') || 'معدل الحضور'} value={`${d.attendance_rate || 0}%`} bgLight="bg-green-100 dark:bg-green-900/30" textColor="text-green-600 dark:text-green-400" trend={d.attendance_rate ? d.attendance_rate - 95 : 0} />
          <ReportStatCard icon={Users} label={t('avgDailyAttendance') || 'متوسط الحضور اليومي'} value={d.avg_daily || d.average_daily || 0} bgLight="bg-blue-100 dark:bg-blue-900/30" textColor="text-blue-600 dark:text-blue-400" isNumeric numLocale={numLocale} />
          <ReportStatCard icon={Clock} label={t('lateArrivals') || 'تأخيرات'} value={d.late_count || d.late_arrivals || 0} bgLight="bg-yellow-100 dark:bg-yellow-900/30" textColor="text-yellow-600 dark:text-yellow-400" isNumeric numLocale={numLocale} />
          <ReportStatCard icon={Clock} label={t('absences') || 'غياب'} value={d.absence_count || d.absences || 0} bgLight="bg-red-100 dark:bg-red-900/30" textColor="text-red-600 dark:text-red-400" isNumeric numLocale={numLocale} />
        </div>

        {/* Patterns / weekly breakdown */}
        {(d.weekly_data || d.patterns || []).length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t('weeklyPatterns') || 'أنماط أسبوعية'}</h4>
            <div className="flex items-end gap-3 h-40 px-2">
              {(d.weekly_data || d.patterns || []).map((day, i) => {
                const val = day.count || day.attendance || 0;
                const maxVal = Math.max(...(d.weekly_data || d.patterns || []).map((dp) => dp.count || dp.attendance || 0), 1);
                const height = Math.max(8, (val / maxVal) * 120);
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-xs font-medium text-gray-700 dark:text-gray-300">{val}</span>
                    <div className="w-full bg-riadah-500 dark:bg-riadah-600 rounded-t-md transition-all duration-500" style={{ height: `${height}px` }} />
                    <span className="text-[10px] text-gray-400 dark:text-gray-500">{day.day || day.label || '-'}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderPerformanceDetail = () => {
    if (!performanceData) return (
      <div className="p-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</div>
    );
    const d = performanceData;
    const scores = d.score_distribution || d.distribution || d.by_score || [];

    return (
      <div className="space-y-6 p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <ReportStatCard icon={Star} label={t('avgScore') || 'متوسط الدرجة'} value={d.average_score || d.avg_score || 0} bgLight="bg-orange-100 dark:bg-orange-900/30" textColor="text-orange-600 dark:text-orange-400" />
          <ReportStatCard icon={Star} label={t('completedReviews') || 'التقييمات المكتملة'} value={d.completed_reviews || d.total_reviews || 0} bgLight="bg-green-100 dark:bg-green-900/30" textColor="text-green-600 dark:text-green-400" isNumeric numLocale={numLocale} />
          <ReportStatCard icon={Star} label={t('pendingReviews') || 'تقييمات معلقة'} value={d.pending_reviews || 0} bgLight="bg-yellow-100 dark:bg-yellow-900/30" textColor="text-yellow-600 dark:text-yellow-400" isNumeric numLocale={numLocale} />
          <ReportStatCard icon={Star} label={t('highPerformers') || 'متميزون'} value={d.high_performers || 0} bgLight="bg-purple-100 dark:bg-purple-900/30" textColor="text-purple-600 dark:text-purple-400" isNumeric numLocale={numLocale} />
        </div>

        {/* Score distribution */}
        {scores.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t('scoreDistribution') || 'توزيع الدرجات'}</h4>
            <div className="space-y-2">
              {scores.map((sc, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-sm text-gray-600 dark:text-gray-300 w-24 shrink-0">{sc.range || sc.score || sc.label || '-'}</span>
                  <div className="flex-1">
                    <ProgressBar value={sc.count || sc.employees || 0} max={Math.max(...scores.map((s) => s.count || s.employees || 0), 1)} color={['bg-green-500', 'bg-blue-500', 'bg-yellow-500', 'bg-orange-500', 'bg-red-500'][i % 5]} />
                  </div>
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300 w-8 text-left">{sc.count || sc.employees || 0}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Department performance */}
        {(d.by_department || d.department_performance || []).length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t('performanceByDepartment') || 'الأداء حسب القسم'}</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(d.by_department || d.department_performance || []).map((dept, i) => (
                <div key={i} className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 border border-gray-100 dark:border-gray-600">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{dept.name || dept.department || '-'}</p>
                  <div className="flex items-end gap-2 mt-2">
                    <span className="text-2xl font-bold text-gray-900 dark:text-gray-100">{dept.avg_score || dept.score || '-'}</span>
                    <span className="text-xs text-gray-400 dark:text-gray-500 mb-1">/ 5</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const getReportDetail = () => {
    switch (activeReport) {
      case 'workforce': return renderWorkforceDetail();
      case 'turnover': return renderTurnoverDetail();
      case 'employeeCost': return renderEmployeeCostDetail();
      case 'leaves': return renderLeavesDetail();
      case 'attendance': return renderAttendanceDetail();
      case 'performance': return renderPerformanceDetail();
      default: return null;
    }
  };

  // ──────────────────────── Get summary value for cards ────────────────────────

  const getCardSummary = (key) => {
    switch (key) {
      case 'workforce': return workforceData ? (workforceData.total_employees || workforceData.headcount || '-') : '-';
      case 'turnover': return turnoverData ? `${turnoverData.turnover_rate || 0}%` : '-';
      case 'employeeCost': return employeeCostData ? formatCurrency(employeeCostData.total_salary || employeeCostData.total_cost || 0) : '-';
      case 'leaves': return leavesData ? (leavesData.total_leaves || 0) : '-';
      case 'attendance': return attendanceData ? `${attendanceData.attendance_rate || 0}%` : '-';
      case 'performance': return performanceData ? (performanceData.average_score || performanceData.avg_score || '-') : '-';
      default: return '-';
    }
  };

  // ──────────────────────── Render ────────────────────────

  return (
    <div className="space-y-6">
      {/* ─── العنوان ─── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('hrReports') || 'تقارير الموارد البشرية'}</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">{t('hrReportsDesc') || 'تحليلات وإحصائيات شاملة للموارد البشرية'}</p>
        </div>
        <button onClick={handleRefresh} disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2.5 bg-riadah-500 dark:bg-riadah-700 text-white rounded-lg hover:bg-riadah-600 dark:hover:bg-riadah-600 transition-colors shadow-sm font-medium disabled:opacity-50">
          {refreshing ? <Spinner /> : <RefreshCw className="w-4 h-4" />}
          {t('refresh') || 'تحديث'}
        </button>
      </div>

      {/* ─── بطاقات ملخص التقارير ─── */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-gray-400 dark:text-gray-500 gap-3">
          <Spinner /><span>{t('loadingReports') || 'جاري تحميل التقارير...'}</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {REPORT_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.key}
                  onClick={() => setActiveReport(activeReport === card.key ? null : card.key)}
                  className={`bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border transition-all text-right ${
                    activeReport === card.key
                      ? 'border-riadah-500 dark:border-riadah-400 ring-2 ring-riadah-500/20'
                      : 'border-gray-100 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  }`}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`p-2.5 rounded-lg ${card.bgLight} ${card.textColor}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs text-gray-500 dark:text-gray-400">{locale === 'ar' ? card.labelAr : card.labelEn}</p>
                    </div>
                    <FileText className={`w-4 h-4 ${activeReport === card.key ? 'text-riadah-500' : 'text-gray-300 dark:text-gray-600'}`} />
                  </div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{getCardSummary(card.key)}</p>
                </button>
              );
            })}
          </div>

          {/* ─── تفاصيل التقرير المحدد ─── */}
          {activeReport && (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
              <div className="p-5 border-b dark:border-gray-700 flex items-center justify-between">
                <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                  {(() => { const card = REPORT_CARDS.find((c) => c.key === activeReport); const Icon = card?.icon || BarChart3; return <Icon className="w-5 h-5 text-riadah-500" />; })()}
                  {locale === 'ar' ? REPORT_CARDS.find((c) => c.key === activeReport)?.labelAr : REPORT_CARDS.find((c) => c.key === activeReport)?.labelEn}
                </h3>
                <button onClick={() => setActiveReport(null)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              {getReportDetail()}
            </div>
          )}
        </>
      )}
    </div>
  );
}
