import React, { useMemo, useState } from "react";
import { AnimatePresence, motion, PanInfo } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Download,
  RotateCcw,
  Smartphone,
  Sun,
  Moon,
  Palette,
  CalendarPlus,
  Layers,
} from "lucide-react";
import {
  ComputedCoursePeriod,
  WidgetSettings,
} from "../types/calendar";
import {
  CATEGORY_LABELS,
  DayMapEntry,
  MONTH_NAMES_ES,
  PERIOD_COLOR_MAP,
  WEEKDAY_HEADERS_SINGLE,
  WEEKDAY_NAMES_FULL,
  buildMonthGridSundayStart,
  formatDdMmYyyy,
  getTodayStr,
  parseDateStr,
} from "../utils/calendarMath";

interface AndroidWidgetPreviewProps {
  year: number;
  monthIndex: number;
  onChangeMonth: (newYear: number, newMonthIndex: number) => void;
  dayMap: Map<string, DayMapEntry>;
  computedPeriods: ComputedCoursePeriod[];
  settings: WidgetSettings;
  onUpdateSettings: (next: Partial<WidgetSettings>) => void;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onQuickToggleHoliday: (dateStr: string) => void;
  onQuickAddCourse: (dateStr: string) => void;
  onOpenAndroidCode: () => void;
  onExportICS: () => void;
}

export const AndroidWidgetPreview: React.FC<AndroidWidgetPreviewProps> = ({
  year,
  monthIndex,
  onChangeMonth,
  dayMap,
  computedPeriods,
  settings,
  onUpdateSettings,
  selectedDate,
  onSelectDate,
  onQuickToggleHoliday,
  onQuickAddCourse,
  onOpenAndroidCode,
  onExportICS,
}) => {
  const [direction, setDirection] = useState<number>(1);
  const [showPhoneFrame, setShowPhoneFrame] = useState<boolean>(true);
  const todayStr = useMemo(() => getTodayStr(), []);

  const cells = useMemo(
    () => buildMonthGridSundayStart(year, monthIndex),
    [year, monthIndex]
  );

  // Map dateStr -> active periods on that day
  const periodDayMap = useMemo(() => {
    const map = new Map<string, ComputedCoursePeriod[]>();
    for (const p of computedPeriods) {
      for (const d of p.classDates) {
        const arr = map.get(d) || [];
        arr.push(p);
        map.set(d, arr);
      }
    }
    return map;
  }, [computedPeriods]);

  // Month stats (working days vs holidays/weekends in current month)
  const monthStats = useMemo(() => {
    let businessDays = 0;
    let holidays = 0;
    let weekends = 0;
    for (const cell of cells) {
      if (!cell.inCurrentMonth) continue;
      if (cell.isWeekend) {
        weekends++;
      } else {
        const entry = dayMap.get(cell.dateStr);
        if (entry?.isBlocked) {
          holidays++;
        } else {
          businessDays++;
        }
      }
    }
    return { businessDays, holidays, weekends };
  }, [cells, dayMap]);

  const goMonth = (delta: number) => {
    setDirection(delta);
    const d = new Date(year, monthIndex + delta, 1);
    onChangeMonth(d.getFullYear(), d.getMonth());
  };

  const jumpToToday = () => {
    const now = new Date();
    const targetVal = now.getFullYear() * 12 + now.getMonth();
    const curVal = year * 12 + monthIndex;
    setDirection(targetVal >= curVal ? 1 : -1);
    onChangeMonth(now.getFullYear(), now.getMonth());
    onSelectDate(todayStr);
  };

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    const swipeThreshold = 42;
    const velocityThreshold = 260;
    if (info.offset.x < -swipeThreshold || info.velocity.x < -velocityThreshold) {
      goMonth(1);
    } else if (info.offset.x > swipeThreshold || info.velocity.x > velocityThreshold) {
      goMonth(-1);
    }
  };

  const selectedEntry = dayMap.get(selectedDate);
  const selectedPeriods = periodDayMap.get(selectedDate) || [];
  const selectedDateObj = parseDateStr(selectedDate);
  const selectedIsWeekend =
    selectedDateObj.getDay() === 0 || selectedDateObj.getDay() === 6;

  // Theme tokens for the Android widget surface itself
  const widgetThemeClasses =
    settings.theme === "dark"
      ? "bg-slate-900 text-slate-50 border-slate-700/80 shadow-xl shadow-slate-950/40"
      : settings.theme === "cobalt"
        ? "bg-[#EFF4FF] text-slate-900 border-blue-200/90 shadow-lg shadow-blue-950/10"
        : "bg-white text-slate-900 border-slate-200 shadow-lg shadow-slate-900/5";

  const dimOpacityClass =
    settings.dimIntensity === "high" ? "opacity-25" : "opacity-40";

  const activeMonthKey = `${year}-${monthIndex}`;

  return (
    <div className="flex flex-col gap-4">
      {/* Widget Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Widget Android Interactivo
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Deslizá horizontalmente sobre la grilla para cambiar de mes · Inicio en Domingo
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: "light" })}
              title="Tema claro"
              className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md px-2 text-xs font-medium transition-colors ${
                settings.theme === "light"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: "cobalt" })}
              title="Material You Azul"
              className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md px-2 text-xs font-medium transition-colors ${
                settings.theme === "cobalt"
                  ? "bg-white text-blue-700 shadow-xs dark:bg-slate-800 dark:text-blue-300"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: "dark" })}
              title="Tema oscuro"
              className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md px-2 text-xs font-medium transition-colors ${
                settings.theme === "dark"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowPhoneFrame((v) => !v)}
            className={`min-h-[36px] flex items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showPhoneFrame
                ? "border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>{showPhoneFrame ? "Marco Android" : "Solo Widget"}</span>
          </button>
        </div>
      </div>

      {/* Android Launcher Surface or Standalone Widget */}
      <div
        className={`relative mx-auto w-full transition-all ${
          showPhoneFrame
            ? "max-w-[380px] rounded-[36px] border-[6px] border-slate-800 bg-gradient-to-b from-slate-200 via-slate-100 to-slate-200 p-4 pt-3 shadow-xl dark:border-slate-700 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900"
            : "max-w-[400px]"
        }`}
      >
        {showPhoneFrame && (
          <div className="mb-3 flex items-center justify-between px-2 text-[11px] font-medium text-slate-600 dark:text-slate-400">
            <span className="font-mono-tabular">09:45</span>
            <div className="h-3 w-14 rounded-full bg-slate-800 dark:bg-slate-950" />
            <span>5G · 92%</span>
          </div>
        )}

        {/* The Actual Swipeable Android Widget */}
        <div
          className={`overflow-hidden rounded-[26px] border p-4 select-none ${widgetThemeClasses}`}
        >
          {/* Widget Header */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <h3 className="text-lg font-bold tracking-tight">
                {MONTH_NAMES_ES[monthIndex]}
              </h3>
              <span
                className={`font-mono-tabular text-sm font-medium ${
                  settings.theme === "dark" ? "text-slate-400" : "text-slate-500"
                }`}
              >
                {year}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={jumpToToday}
                title="Ir al mes actual"
                className={`min-h-[36px] flex items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors ${
                  settings.theme === "dark"
                    ? "text-slate-300 hover:bg-slate-800"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <RotateCcw className="h-3 w-3" />
                <span>Hoy</span>
              </button>
              <button
                type="button"
                onClick={() => goMonth(-1)}
                aria-label="Mes anterior"
                className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors ${
                  settings.theme === "dark"
                    ? "text-slate-300 hover:bg-slate-800"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => goMonth(1)}
                aria-label="Mes siguiente"
                className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors ${
                  settings.theme === "dark"
                    ? "text-slate-300 hover:bg-slate-800"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Sunday-First Weekday Headers */}
          <div className="mb-1.5 grid grid-cols-7 text-center">
            {WEEKDAY_HEADERS_SINGLE.map((label, idx) => {
              const isWeekendCol = idx === 0 || idx === 6;
              return (
                <div
                  key={`${label}-${idx}`}
                  className={`py-1 text-[11px] font-semibold tracking-wide ${
                    isWeekendCol
                      ? settings.theme === "dark"
                        ? "text-slate-500 opacity-50"
                        : "text-slate-400 opacity-60"
                      : settings.theme === "dark"
                        ? "text-slate-200"
                        : "text-slate-700"
                  }`}
                >
                  {label}
                </div>
              );
            })}
          </div>

          {/* Swipeable Month Grid */}
          <div className="relative overflow-hidden touch-pan-y">
            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <motion.div
                key={activeMonthKey}
                custom={direction}
                initial={{ x: direction > 0 ? 70 : -70, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: direction > 0 ? -70 : 70, opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.28}
                onDragEnd={handleDragEnd}
                className="grid cursor-grab grid-cols-7 gap-y-1 active:cursor-grabbing"
              >
                {cells.map((cell) => {
                  const entry = dayMap.get(cell.dateStr);
                  const isBlocked = Boolean(entry?.isBlocked);
                  const isDimmed = cell.isWeekend || isBlocked;
                  const activePeriods = periodDayMap.get(cell.dateStr) || [];
                  const primaryPeriod = activePeriods[0];
                  const isToday = cell.dateStr === todayStr;
                  const isSelected = cell.dateStr === selectedDate;

                  // Determine text opacity & styling
                  let cellTextClass = "";
                  if (!cell.inCurrentMonth) {
                    cellTextClass = "opacity-15";
                  } else if (isDimmed) {
                    cellTextClass = dimOpacityClass;
                  } else {
                    cellTextClass =
                      settings.theme === "dark"
                        ? "text-slate-50 font-semibold"
                        : "text-slate-900 font-semibold";
                  }

                  const nonBlockingEvent =
                    !isBlocked && entry?.events.length ? entry.events[0] : null;

                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => {
                        onSelectDate(cell.dateStr);
                        if (!cell.inCurrentMonth) {
                          const d = parseDateStr(cell.dateStr);
                          setDirection(d.getMonth() > monthIndex ? 1 : -1);
                          onChangeMonth(d.getFullYear(), d.getMonth());
                        }
                      }}
                      title={
                        entry?.events.length
                          ? entry.events.map((e) => e.title).join(" · ")
                          : cell.isWeekend
                            ? "Fin de semana (no hábil)"
                            : "Día hábil escolar"
                      }
                      className={`relative mx-auto flex h-10 w-10 flex-col items-center justify-center rounded-xl transition-colors ${
                        isSelected
                          ? settings.theme === "dark"
                            ? "bg-blue-600/25 ring-1 ring-blue-400"
                            : "bg-blue-600/10 ring-1 ring-blue-600"
                          : isToday
                            ? settings.theme === "dark"
                              ? "bg-slate-800 ring-1 ring-slate-600"
                              : "bg-slate-100 ring-1 ring-slate-300"
                            : settings.theme === "dark"
                              ? "hover:bg-slate-800/70"
                              : "hover:bg-slate-100/80"
                      }`}
                    >
                      <span
                        className={`font-mono-tabular text-[13px] leading-none ${cellTextClass} ${
                          isBlocked && cell.inCurrentMonth ? "line-through decoration-1" : ""
                        }`}
                      >
                        {cell.dayNumber}
                      </span>

                      {/* Bottom indicator bar for active course period on working days */}
                      {cell.inCurrentMonth &&
                        !isDimmed &&
                        settings.showCourseBands &&
                        primaryPeriod && (
                          <span
                            className={`mt-1 h-[3px] w-4 rounded-full ${
                              PERIOD_COLOR_MAP[primaryPeriod.color].bgSolid
                            }`}
                          />
                        )}

                      {/* Subtle indicator for holiday / non-working day */}
                      {cell.inCurrentMonth &&
                        isBlocked &&
                        !cell.isWeekend &&
                        settings.showHolidayLabels && (
                          <span
                            className={`mt-1 h-[3px] w-3 rounded-full ${
                              settings.theme === "dark"
                                ? "bg-rose-400/70"
                                : "bg-rose-500/70"
                            }`}
                          />
                        )}

                      {/* Subtle dot for non-blocking milestone like Inicio de Clases */}
                      {cell.inCurrentMonth &&
                        nonBlockingEvent &&
                        !primaryPeriod && (
                          <span className="mt-1 h-1 w-1 rounded-full bg-amber-500" />
                        )}
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Widget Footer Summary */}
          <div
            className={`mt-3 flex items-center justify-between border-t pt-2.5 text-[11px] ${
              settings.theme === "dark"
                ? "border-slate-800 text-slate-400"
                : settings.theme === "cobalt"
                  ? "border-blue-200/70 text-slate-600"
                  : "border-slate-100 text-slate-500"
            }`}
          >
            <div className="flex items-center gap-1.5 font-mono-tabular">
              <span
                className={`font-semibold ${
                  settings.theme === "dark" ? "text-slate-100" : "text-slate-900"
                }`}
              >
                {monthStats.businessDays}
              </span>
              <span>días hábiles</span>
              <span aria-hidden="true">·</span>
              <span>{monthStats.holidays} feriados</span>
            </div>
            <span className="text-[10px] opacity-75">← Deslizá →</span>
          </div>
        </div>

        {/* Android launcher dock icons simulation when phone frame is active */}
        {showPhoneFrame && (
          <div className="mt-4 flex items-center justify-around px-4 pb-1">
            <div className="h-9 w-9 rounded-xl bg-white/80 shadow-xs dark:bg-slate-800/80" />
            <div className="h-9 w-9 rounded-xl bg-white/80 shadow-xs dark:bg-slate-800/80" />
            <div className="h-9 w-9 rounded-xl bg-blue-600/90 shadow-xs" />
            <div className="h-9 w-9 rounded-xl bg-white/80 shadow-xs dark:bg-slate-800/80" />
          </div>
        )}
      </div>

      {/* Selected Day Inspector */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {WEEKDAY_NAMES_FULL[selectedDateObj.getDay()]} ·{" "}
              <span className="font-mono-tabular">
                {formatDdMmYyyy(selectedDate)}
              </span>
            </div>
            <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {selectedIsWeekend
                ? "Fin de semana (opacado en widget)"
                : selectedEntry?.isBlocked
                  ? selectedEntry.events.map((e) => e.title).join(" / ")
                  : selectedPeriods.length > 0
                    ? `Día hábil · ${selectedPeriods.map((p) => `${p.name} (${p.dailyHours} hs)`).join(", ")}`
                    : "Día hábil escolar (Lunes a Viernes)"}
            </div>
            {selectedEntry?.events.length ? (
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {selectedEntry.events
                  .map((e) => `${CATEGORY_LABELS[e.category]}: ${e.title}`)
                  .join(" · ")}
              </div>
            ) : null}
          </div>
        </div>

        {!selectedIsWeekend && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onQuickAddCourse(selectedDate)}
              className="min-h-[36px] flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Agregar cursada aquí</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickToggleHoliday(selectedDate)}
              className="min-h-[36px] flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              <span>
                {selectedEntry?.isBlocked ? "Marcar hábil" : "Marcar feriado"}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Widget Export & Integration Actions */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenAndroidCode}
          className="min-h-[42px] flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <Code2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span>Código Widget Android</span>
        </button>
        <button
          type="button"
          onClick={onExportICS}
          className="min-h-[42px] flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <Download className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <span>Exportar .ICS</span>
        </button>
      </div>
    </div>
  );
};
