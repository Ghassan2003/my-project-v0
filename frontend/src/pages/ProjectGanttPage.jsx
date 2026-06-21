/**
 * Project Gantt Chart page - visual timeline for projects.
 * Fetches Gantt data from projectsAPI.getGanttData(), falls back to building from
 * projectsAPI.list() + projectTasksAPI.list().
 * CSS/TailwindCSS-based Gantt visualization, grouped by project.
 * Supports dark mode and i18n.
 */

import { useState, useEffect, useCallback } from 'react';
import { projectsAPI, projectTasksAPI, projectPhasesAPI } from '../api';
import { useI18n } from '../i18n/I18nContext';
import {
  GanttChart, Loader2, Filter, CalendarDays, FolderKanban,
  ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RefreshCw,
  Layers, Circle, Clock, CheckCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_COLORS = {
  planning:    { bar: 'bg-gray-400 dark:bg-gray-500',       text: 'text-gray-700 dark:text-gray-300' },
  active:      { bar: 'bg-riadah-500 dark:bg-accent-500',   text: 'text-riadah-700 dark:text-accent-400' },
  on_hold:     { bar: 'bg-yellow-500 dark:bg-yellow-400',   text: 'text-yellow-700 dark:text-yellow-300' },
  completed:   { bar: 'bg-green-500 dark:bg-green-400',      text: 'text-green-700 dark:text-green-300' },
  cancelled:   { bar: 'bg-red-500 dark:bg-red-400',          text: 'text-red-700 dark:text-red-300' },
  todo:        { bar: 'bg-gray-400 dark:bg-gray-500',       text: 'text-gray-700 dark:text-gray-300' },
  in_progress: { bar: 'bg-riadah-500 dark:bg-accent-500',   text: 'text-riadah-700 dark:text-accent-400' },
  done:        { bar: 'bg-green-500 dark:bg-green-400',      text: 'text-green-700 dark:text-green-300' },
};

function formatDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return d;
}

function daysBetween(start, end) {
  if (!start || !end) return 0;
  const diff = end.getTime() - start.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export default function ProjectGanttPage() {
  const { t, locale } = useI18n();

  const [ganttData, setGanttData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [projectFilter, setProjectFilter] = useState('');

  // Timeline zoom
  const [zoomLevel, setZoomLevel] = useState('month'); // 'week' | 'month' | 'quarter'
  const [timelineOffset, setTimelineOffset] = useState(0); // months offset

  // Fetch Gantt data
  const fetchGanttData = useCallback(async () => {
    setLoading(true);
    try {
      // Try getGanttData API first
      const response = await projectsAPI.getGanttData();
      const data = response.data;
      setGanttData(data.results || (Array.isArray(data) ? data : []));
    } catch {
      // Fallback: build from projects + tasks + phases
      try {
        const [projRes, tasksRes, phasesRes] = await Promise.all([
          projectsAPI.list({ page_size: 200 }),
          projectTasksAPI.list({ page_size: 500 }),
          projectPhasesAPI.list(),
        ]);

        const projects = projRes.data.results || (Array.isArray(projRes.data) ? projRes.data : []);
        const tasks = tasksRes.data.results || (Array.isArray(tasksRes.data) ? tasksRes.data : []);
        const phases = phasesRes.data.results || (Array.isArray(phasesRes.data) ? phasesRes.data : []);

        // Build grouped data
        const built = projects.map((project) => {
          const projStart = formatDate(project.start_date);
          const projEnd = formatDate(project.end_date);
          return {
            id: project.id,
            name: project.name,
            type: 'project',
            status: project.status,
            start_date: projStart,
            end_date: projEnd,
            progress: project.progress || 0,
            children: [
              // Phases
              ...phases.filter((p) => p.project === project.id).map((phase) => ({
                id: phase.id,
                name: phase.name,
                type: 'phase',
                status: phase.status,
                start_date: formatDate(phase.start_date),
                end_date: formatDate(phase.end_date),
                progress: phase.progress || 0,
              })),
              // Tasks
              ...tasks.filter((task) => task.project === project.id).map((task) => ({
                id: task.id,
                name: task.title,
                type: 'task',
                status: task.status,
                start_date: formatDate(task.due_date) ? (() => {
                  // Use due_date - 7 days as estimated start if no start_date
                  const due = formatDate(task.due_date);
                  const start = new Date(due);
                  start.setDate(start.getDate() - 7);
                  return start;
                })() : null,
                end_date: formatDate(task.due_date),
                progress: task.status === 'done' ? 100 : task.status === 'in_progress' ? 50 : 0,
              })),
            ],
          };
        });
        setGanttData(built);
      } catch {
        toast.error(t('failedLoadingGanttData') || 'فشل تحميل بيانات الجدول الزمني');
      }
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { fetchGanttData(); }, [fetchGanttData]);

  // Filter data
  const filteredData = projectFilter
    ? ganttData.filter((g) => g.id === parseInt(projectFilter))
    : ganttData;

  // Calculate timeline range
  const allDates = [];
  filteredData.forEach((group) => {
    if (group.start_date) allDates.push(group.start_date);
    if (group.end_date) allDates.push(group.end_date);
    if (group.children) {
      group.children.forEach((child) => {
        if (child.start_date) allDates.push(child.start_date);
        if (child.end_date) allDates.push(child.end_date);
      });
    }
  });

  const validDates = allDates.filter(Boolean);
  const timelineStart = validDates.length > 0
    ? new Date(Math.min(...validDates.map((d) => d.getTime())))
    : new Date();
  const timelineEnd = validDates.length > 0
    ? new Date(Math.max(...validDates.map((d) => d.getTime())))
    : new Date();

  // Add padding
  timelineStart.setDate(timelineStart.getDate() - 7);
  timelineEnd.setDate(timelineEnd.getDate() + 14);

  // Apply offset
  const baseStart = new Date(timelineStart);
  baseStart.setMonth(baseStart.getMonth() + timelineOffset);

  const totalDays = daysBetween(timelineStart, timelineEnd) || 30;
  const dayWidth = zoomLevel === 'week' ? 40 : zoomLevel === 'month' ? 20 : 8;
  const timelineWidth = totalDays * dayWidth;

  // Build month headers
  const getMonths = () => {
    const months = [];
    let current = new Date(timelineStart);
    while (current <= timelineEnd) {
      months.push({
        label: current.toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US', { year: 'numeric', month: 'short' }),
        start: new Date(current.getFullYear(), current.getMonth(), 1),
        end: new Date(current.getFullYear(), current.getMonth() + 1, 0),
      });
      current.setMonth(current.getMonth() + 1);
    }
    return months;
  };

  const months = getMonths();

  const getBarStyle = (item) => {
    if (!item.start_date || !item.end_date) return { left: 0, width: 0 };
    const startOffset = daysBetween(timelineStart, item.start_date);
    const duration = daysBetween(item.start_date, item.end_date);
    return {
      left: `${startOffset * dayWidth}px`,
      width: `${Math.max(duration * dayWidth, dayWidth)}px`,
    };
  };

  const getItemIcon = (type, status) => {
    if (type === 'project') return <FolderKanban className="w-3.5 h-3.5" />;
    if (type === 'phase') return <Layers className="w-3.5 h-3.5" />;
    if (status === 'done') return <CheckCircle className="w-3.5 h-3.5" />;
    if (status === 'in_progress') return <Clock className="w-3.5 h-3.5" />;
    return <Circle className="w-3.5 h-3.5" />;
  };

  const rowHeight = 36;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {t('projectGanttChart') || 'جدول جانت للمشاريع'}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {t('projectGanttChartDesc') || 'عرض مرئي للجدول الزمني للمشاريع والمهام'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTimelineOffset((o) => o - 1)}
            className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            title={t('previous') || 'السابق'}
          >
            <ChevronLeft className="w-4 h-4 text-gray-600 dark:text-gray-300" />
          </button>
          <button
            onClick={() => setTimelineOffset(0)}
            className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            title={t('resetView') || 'إعادة تعيين'}
          >
            <RefreshCw className="w-4 h-4 text-gray-600 dark:text-gray-300" />
          </button>
          <button
            onClick={() => setTimelineOffset((o) => o + 1)}
            className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            title={t('next') || 'التالي'}
          >
            <ChevronRight className="w-4 h-4 text-gray-600 dark:text-gray-300" />
          </button>
          <button
            onClick={() => setZoomLevel(zoomLevel === 'week' ? 'month' : zoomLevel === 'month' ? 'quarter' : 'week')}
            className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            title={t('zoom') || 'تكبير'}
          >
            {zoomLevel === 'week' ? <ZoomOut className="w-4 h-4 text-gray-600 dark:text-gray-300" /> : <ZoomIn className="w-4 h-4 text-gray-600 dark:text-gray-300" />}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative">
          <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="appearance-none pr-9 pl-4 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 bg-white text-sm"
          >
            <option value="">{t('allProjects') || 'جميع المشاريع'}</option>
            {ganttData.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
          <span className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded">{zoomLevel === 'week' ? (t('weekView') || 'أسبوعي') : zoomLevel === 'month' ? (t('monthView') || 'شهري') : (t('quarterView') || 'ربع سنوي')}</span>
          <span>{filteredData.length} {t('projects') || 'مشاريع'}</span>
        </div>
      </div>

      {/* Gantt Chart */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-accent-500" />
          </div>
        ) : filteredData.length === 0 ? (
          <div className="text-center py-20 text-gray-400 dark:text-gray-500">
            <GanttChart className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
            <p className="text-lg font-medium">{t('noGanttData') || 'لا توجد بيانات للجدول الزمني'}</p>
            <p className="text-sm mt-1">{t('addProjectsToShowGantt') || 'أضف مشاريع لعرض الجدول الزمني'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-full">
              {/* Timeline header */}
              <div className="flex border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/70">
                <div className="w-72 flex-shrink-0 px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase border-l border-gray-200 dark:border-gray-700">
                  {t('task') || 'المهمة'}
                </div>
                <div className="flex-1 relative overflow-hidden" style={{ minWidth: `${timelineWidth}px` }}>
                  <div className="flex h-8">
                    {months.map((month, idx) => {
                      const startOff = daysBetween(timelineStart, month.start);
                      const endOff = daysBetween(timelineStart, month.end);
                      const width = (endOff - startOff + 1) * dayWidth;
                      return (
                        <div
                          key={idx}
                          className="flex items-center justify-center text-xs font-medium text-gray-600 dark:text-gray-300 border-l border-gray-200 dark:border-gray-700 flex-shrink-0"
                          style={{ width: `${width}px` }}
                        >
                          {month.label}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Gantt rows */}
              {filteredData.map((group) => {
                const totalRows = 1 + (group.children ? group.children.length : 0);
                const groupHeight = totalRows * rowHeight;
                const statusColor = STATUS_COLORS[group.status] || STATUS_COLORS.planning;

                return (
                  <div key={group.id} className="border-b border-gray-100 dark:border-gray-700">
                    {/* Project row */}
                    <div className="flex" style={{ height: `${rowHeight}px` }}>
                      <div className="w-72 flex-shrink-0 px-4 flex items-center gap-2 border-l border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30">
                        <FolderKanban className={`w-4 h-4 ${statusColor.text}`} />
                        <span className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">{group.name}</span>
                        {group.progress !== undefined && (
                          <span className="text-xs text-gray-400 dark:text-gray-500 flex-shrink-0" dir="ltr">{group.progress}%</span>
                        )}
                      </div>
                      <div className="flex-1 relative overflow-hidden" style={{ minWidth: `${timelineWidth}px` }}>
                        {group.start_date && group.end_date && (
                          <div
                            className="absolute top-1/2 -translate-y-1/2 h-5 rounded flex items-center"
                            style={{
                              ...getBarStyle(group),
                              background: statusColor.bar,
                              opacity: 0.7,
                            }}
                          >
                            <div
                              className="h-full rounded bg-white/20 dark:bg-black/20"
                              style={{ width: `${group.progress || 0}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Children rows */}
                    {group.children && group.children.map((child) => {
                      const childColor = STATUS_COLORS[child.status] || STATUS_COLORS.planning;
                      return (
                        <div key={child.id} className="flex" style={{ height: `${rowHeight}px` }}>
                          <div className="w-72 flex-shrink-0 px-4 flex items-center gap-2 border-l border-gray-200 dark:border-gray-700 pr-10">
                            {getItemIcon(child.type, child.status)}
                            <span className="text-sm text-gray-700 dark:text-gray-300 truncate">{child.name}</span>
                          </div>
                          <div className="flex-1 relative overflow-hidden" style={{ minWidth: `${timelineWidth}px` }}>
                            {child.start_date && child.end_date && (
                              <div
                                className="absolute top-1/2 -translate-y-1/2 h-3.5 rounded flex items-center"
                                style={{
                                  ...getBarStyle(child),
                                  background: childColor.bar,
                                  opacity: 0.85,
                                }}
                              >
                                <div
                                  className="h-full rounded bg-white/30 dark:bg-black/20"
                                  style={{ width: `${child.progress || 0}%` }}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Today line legend */}
              <div className="flex items-center justify-between px-4 py-3 bg-gray-50 dark:bg-gray-800/70 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-500 dark:text-gray-400">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1"><FolderKanban className="w-3 h-3" /> {t('project') || 'مشروع'}</span>
                  <span className="flex items-center gap-1"><Layers className="w-3 h-3" /> {t('phase') || 'مرحلة'}</span>
                  <span className="flex items-center gap-1"><Circle className="w-3 h-3" /> {t('task') || 'مهمة'}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1"><div className="w-4 h-2 bg-gray-400 rounded" /> {t('planning') || 'تخطيط'}</span>
                  <span className="flex items-center gap-1"><div className="w-4 h-2 bg-riadah-500 dark:bg-accent-500 rounded" /> {t('active') || 'نشط'}</span>
                  <span className="flex items-center gap-1"><div className="w-4 h-2 bg-green-500 rounded" /> {t('completed') || 'مكتمل'}</span>
                  <span className="flex items-center gap-1"><div className="w-4 h-2 bg-red-500 rounded" /> {t('cancelled') || 'ملغى'}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
