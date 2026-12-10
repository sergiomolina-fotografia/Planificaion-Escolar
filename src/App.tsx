import React, { useEffect, useMemo, useState } from "react";
import {
  Calculator,
  CalendarRange,
  FileUp,
  Layers,
  Moon,
  Smartphone,
  Sun,
} from "lucide-react";
import {
  CalendarEvent,
  CoursePeriod,
  ParsedCalendarResponse,
  PeriodColorKey,
  WidgetSettings,
} from "./types/calendar";
import {
  DEFAULT_CALENDAR_NAME,
  DEFAULT_EVENTS,
  DEFAULT_PERIODS,
} from "./data/defaultCalendar";
import {
  buildBlockedDatesMap,
  computeAllPeriods,
  exportToICS,
  getTodayStr,
  parseDateStr,
} from "./utils/calendarMath";
import { AndroidWidgetPreview } from "./components/AndroidWidgetPreview";
import { PeriodPlannerView } from "./components/PeriodPlannerView";
import { BusinessDayCounterView } from "./components/BusinessDayCounterView";
import { CalendarImportView } from "./components/CalendarImportView";
import { AndroidCodeModal } from "./components/AndroidCodeModal";
import { AddCourseModal } from "./components/AddCourseModal";

type ActiveTab = "widget" | "planner" | "counter" | "calendar";

const STORAGE_KEYS = {
  calendarName: "ciclohabil_v1_cal_name",
  events: "ciclohabil_v1_events",
  periods: "ciclohabil_v1_periods",
  widget: "ciclohabil_v1_widget",
  dark: "ciclohabil_v1_dark",
};

const COLOR_ROTATION: PeriodColorKey[] = [
  "cobalt",
  "emerald",
  "amber",
  "rose",
  "violet",
  "teal",
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const todayStr = useMemo(() => getTodayStr(), []);
  const todayObj = useMemo(() => parseDateStr(todayStr), [todayStr]);

  const [activeTab, setActiveTab] = useState<ActiveTab>("planner");
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    loadJson<boolean>(STORAGE_KEYS.dark, false)
  );

  const [calendarName, setCalendarName] = useState<string>(() =>
    loadJson<string>(STORAGE_KEYS.calendarName, DEFAULT_CALENDAR_NAME)
  );
  const [events, setEvents] = useState<CalendarEvent[]>(() =>
    loadJson<CalendarEvent[]>(STORAGE_KEYS.events, DEFAULT_EVENTS)
  );
  const [periods, setPeriods] = useState<CoursePeriod[]>(() =>
    loadJson<CoursePeriod[]>(STORAGE_KEYS.periods, DEFAULT_PERIODS)
  );
  const [widgetSettings, setWidgetSettings] = useState<WidgetSettings>(() =>
    loadJson<WidgetSettings>(STORAGE_KEYS.widget, {
      theme: "light",
      showCourseBands: true,
      showHolidayLabels: true,
      dimIntensity: "high",
    })
  );

  // Widget viewing month/year and selected day
  const [widgetYear, setWidgetYear] = useState<number>(todayObj.getFullYear());
  const [widgetMonth, setWidgetMonth] = useState<number>(todayObj.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [showAndroidModal, setShowAndroidModal] = useState<boolean>(false);
  const [addCourseDate, setAddCourseDate] = useState<string | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add("dark");
    else root.classList.remove("dark");
    localStorage.setItem(STORAGE_KEYS.dark, JSON.stringify(darkMode));
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEYS.calendarName,
      JSON.stringify(calendarName)
    );
  }, [calendarName]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.events, JSON.stringify(events));
  }, [events]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.periods, JSON.stringify(periods));
  }, [periods]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.widget, JSON.stringify(widgetSettings));
  }, [widgetSettings]);

  const dayMap = useMemo(() => buildBlockedDatesMap(events), [events]);

  const computedPeriods = useMemo(
    () => computeAllPeriods(periods, dayMap),
    [periods, dayMap]
  );

  const focusMonthOnDate = (dateStr: string) => {
    const d = parseDateStr(dateStr);
    setWidgetYear(d.getFullYear());
    setWidgetMonth(d.getMonth());
    setSelectedDate(dateStr);
  };

  const handleQuickToggleHoliday = (dateStr: string) => {
    const existingBlocking = events.find(
      (ev) =>
        ev.blocksClasses &&
        ev.date <= dateStr &&
        (ev.endDate ? ev.endDate >= dateStr : ev.date === dateStr)
    );

    if (existingBlocking) {
      // Only remove if single-day event; if multi-day, toggle blocksClasses off
      if (!existingBlocking.endDate || existingBlocking.endDate === dateStr) {
        setEvents((prev) => prev.filter((e) => e.id !== existingBlocking.id));
      } else {
        setEvents((prev) =>
          prev.map((e) =>
            e.id === existingBlocking.id ? { ...e, blocksClasses: false } : e
          )
        );
      }
    } else {
      const newEv: CalendarEvent = {
        id: `ev-${Date.now()}`,
        date: dateStr,
        title: "Feriado / Día no hábil",
        category: "feriado",
        blocksClasses: true,
      };
      setEvents((prev) => [...prev, newEv]);
    }
  };

  const handleAddPeriod = (initialStartDate?: string, chain = false) => {
    const idx = periods.length;
    const color = COLOR_ROTATION[idx % COLOR_ROTATION.length];
    const startDate = initialStartDate || "2027-03-01";
    const nextPeriod: CoursePeriod = {
      id: `per-${Date.now()}`,
      name: `${idx + 1}° Cursado`,
      color,
      mode: "by_hours",
      startDate,
      chainFromPrevious: idx > 0 ? chain : false,
      gapBusinessDays: 0,
      dailyHours: 3,
      totalTargetHours: 90,
      allowedWeekdays: [1, 2, 3, 4, 5],
    };
    setPeriods((prev) => [...prev, nextPeriod]);
  };

  const handleUpdatePeriod = (id: string, patch: Partial<CoursePeriod>) => {
    setPeriods((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const handleRemovePeriod = (id: string) => {
    setPeriods((prev) => prev.filter((p) => p.id !== id));
  };

  const handleMovePeriod = (id: string, direction: -1 | 1) => {
    setPeriods((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      if (idx < 0) return prev;
      const target = idx + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleCreatePeriodFromCalculation = ({
    startDate,
    dailyHours,
    totalHours,
  }: {
    startDate: string;
    dailyHours: number;
    totalHours: number;
  }) => {
    const idx = periods.length;
    const newPeriod: CoursePeriod = {
      id: `per-${Date.now()}`,
      name: `Cursado ${idx + 1} (${totalHours} hs)`,
      color: COLOR_ROTATION[idx % COLOR_ROTATION.length],
      mode: "by_hours",
      startDate,
      chainFromPrevious: false,
      gapBusinessDays: 0,
      dailyHours,
      totalTargetHours: totalHours,
      allowedWeekdays: [1, 2, 3, 4, 5],
    };
    setPeriods((prev) => [...prev, newPeriod]);
    setActiveTab("planner");
    focusMonthOnDate(startDate);
  };

  const handleApplyImportedCalendar = (
    data: ParsedCalendarResponse,
    replaceExisting: boolean,
    createSuggestedPeriods: boolean
  ) => {
    const importedEvents: CalendarEvent[] = (data.events || []).map(
      (ev, idx) => ({
        id: `imp-${Date.now()}-${idx}`,
        date: ev.date,
        endDate: ev.endDate || undefined,
        title: ev.title,
        category: ev.category || "feriado",
        blocksClasses: ev.category !== "inicio_fin",
      })
    );

    if (data.calendarName) {
      setCalendarName(data.calendarName);
    }

    setEvents((prev) =>
      replaceExisting ? importedEvents : [...prev, ...importedEvents]
    );

    if (
      createSuggestedPeriods &&
      data.suggestedPeriods &&
      data.suggestedPeriods.length > 0
    ) {
      const mapped: CoursePeriod[] = data.suggestedPeriods.map((sp, i) => ({
        id: `imp-per-${Date.now()}-${i}`,
        name: sp.name,
        color: COLOR_ROTATION[i % COLOR_ROTATION.length],
        mode: sp.endDate ? "by_dates" : "by_hours",
        startDate: sp.startDate,
        fixedEndDate: sp.endDate || undefined,
        chainFromPrevious: false,
        gapBusinessDays: 0,
        dailyHours: 3,
        totalTargetHours: 90,
        allowedWeekdays: [1, 2, 3, 4, 5],
      }));
      setPeriods(mapped);
    }

    if (importedEvents[0]?.date) {
      focusMonthOnDate(importedEvents[0].date);
    }
  };

  const handleResetDefault = () => {
    setCalendarName(DEFAULT_CALENDAR_NAME);
    setEvents(DEFAULT_EVENTS);
    setPeriods(DEFAULT_PERIODS);
    focusMonthOnDate("2026-12-10");
  };

  // On desktop, the Widget is permanently visible in the left column, so clicking "Widget" focuses planner/overview or scrolls top
  const handleDesktopNavClick = (tab: ActiveTab) => {
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:pb-10">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleDesktopNavClick("planner")}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            CicloHábil
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 lg:flex dark:text-slate-400">
            <button
              type="button"
              onClick={() => handleDesktopNavClick("planner")}
              className={`py-1 transition-colors hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0 ${
                activeTab === "planner" || activeTab === "widget"
                  ? "text-slate-900 underline decoration-blue-600 decoration-2 underline-offset-8 dark:text-slate-100"
                  : ""
              }`}
            >
              Cursados
            </button>
            <button
              type="button"
              onClick={() => handleDesktopNavClick("counter")}
              className={`py-1 transition-colors hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0 ${
                activeTab === "counter"
                  ? "text-slate-900 underline decoration-blue-600 decoration-2 underline-offset-8 dark:text-slate-100"
                  : ""
              }`}
            >
              Contador
            </button>
            <button
              type="button"
              onClick={() => handleDesktopNavClick("calendar")}
              className={`py-1 transition-colors hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0 ${
                activeTab === "calendar"
                  ? "text-slate-900 underline decoration-blue-600 decoration-2 underline-offset-8 dark:text-slate-100"
                  : ""
              }`}
            >
              Calendario
            </button>
            <button
              type="button"
              onClick={() => setShowAndroidModal(true)}
              className="py-1 transition-colors hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
            >
              Android Glance
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab("calendar")}
              className="min-h-[38px] flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <FileUp className="h-3.5 w-3.5" />
              <span>Importar PDF / Planilla</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {/* Compact Workspace Context Toolbar (outside header) */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {calendarName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {events.filter((e) => e.blocksClasses).length} feriados y recesos
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {computedPeriods.length} cursados programados
            </span>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={widgetSettings.showCourseBands}
                onChange={(e) =>
                  setWidgetSettings((s) => ({
                    ...s,
                    showCourseBands: e.target.checked,
                  }))
                }
              />
              <span>Marcar cursados en widget</span>
            </label>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="min-h-[34px] flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              {darkMode ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span>Modo claro</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span>Modo oscuro</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 2-Column Desktop Layout (Widget Anchor + Active Tool), Tabbed on Mobile */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Left Column: Persistent Swipeable Android Widget on Desktop, or Widget Tab on Mobile */}
          <aside
            className={`lg:col-span-5 lg:sticky lg:top-20 ${
              activeTab === "widget" ? "block" : "hidden lg:block"
            }`}
          >
            <AndroidWidgetPreview
              year={widgetYear}
              monthIndex={widgetMonth}
              onChangeMonth={(y, m) => {
                setWidgetYear(y);
                setWidgetMonth(m);
              }}
              dayMap={dayMap}
              computedPeriods={computedPeriods}
              settings={widgetSettings}
              onUpdateSettings={(patch) =>
                setWidgetSettings((prev) => ({ ...prev, ...patch }))
              }
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onQuickToggleHoliday={handleQuickToggleHoliday}
              onQuickAddCourse={(dateStr) => setAddCourseDate(dateStr)}
              onOpenAndroidCode={() => setShowAndroidModal(true)}
              onExportICS={() =>
                exportToICS(calendarName, events, computedPeriods)
              }
            />
          </aside>

          {/* Right Column: Planner, Business Day Counter, or Calendar Import */}
          <section
            className={`lg:col-span-7 ${
              activeTab === "widget" ? "hidden lg:block" : "block"
            }`}
          >
            {(activeTab === "planner" || activeTab === "widget") && (
              <PeriodPlannerView
                periods={periods}
                computedPeriods={computedPeriods}
                onAddPeriod={handleAddPeriod}
                onUpdatePeriod={handleUpdatePeriod}
                onRemovePeriod={handleRemovePeriod}
                onMovePeriod={handleMovePeriod}
                onFocusMonth={focusMonthOnDate}
              />
            )}

            {activeTab === "counter" && (
              <BusinessDayCounterView
                dayMap={dayMap}
                initialStartDate="2027-03-01"
                onCreatePeriodFromCalculation={handleCreatePeriodFromCalculation}
                onFocusMonth={focusMonthOnDate}
              />
            )}

            {activeTab === "calendar" && (
              <CalendarImportView
                calendarName={calendarName}
                events={events}
                onUpdateCalendarName={setCalendarName}
                onAddEvent={(ev) =>
                  setEvents((prev) => [
                    ...prev,
                    { ...ev, id: `ev-${Date.now()}` },
                  ])
                }
                onToggleBlockEvent={(id) =>
                  setEvents((prev) =>
                    prev.map((ev) =>
                      ev.id === id
                        ? { ...ev, blocksClasses: !ev.blocksClasses }
                        : ev
                    )
                  )
                }
                onDeleteEvent={(id) =>
                  setEvents((prev) => prev.filter((ev) => ev.id !== id))
                }
                onApplyImportedCalendar={handleApplyImportedCalendar}
                onResetDefault={handleResetDefault}
                onFocusMonth={focusMonthOnDate}
              />
            )}
          </section>
        </div>
      </main>

      {/* Mobile Bottom Thumb Navigation Bar (4 destinations, compact height) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 grid h-14 grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
        <button
          type="button"
          onClick={() => setActiveTab("widget")}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === "widget"
              ? "text-blue-600 dark:text-blue-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <Smartphone className="h-4 w-4" />
          <span>Widget</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("planner")}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === "planner"
              ? "text-blue-600 dark:text-blue-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Cursados</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("counter")}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === "counter"
              ? "text-blue-600 dark:text-blue-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <Calculator className="h-4 w-4" />
          <span>Contador</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("calendar")}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === "calendar"
              ? "text-blue-600 dark:text-blue-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <CalendarRange className="h-4 w-4" />
          <span>Calendario</span>
        </button>
      </nav>

      {/* Jetpack Glance Android Widget Code Modal */}
      <AndroidCodeModal
        isOpen={showAndroidModal}
        onClose={() => setShowAndroidModal(false)}
        events={events}
        periods={computedPeriods}
      />

      {/* Quick Add Course Modal from Calendar/Widget */}
      <AddCourseModal
        isOpen={Boolean(addCourseDate)}
        initialDateIso={addCourseDate || selectedDate}
        existingPeriods={periods}
        dayMap={dayMap}
        onClose={() => setAddCourseDate(null)}
        onSave={(newPeriod) => {
          setPeriods((prev) => [...prev, newPeriod]);
          focusMonthOnDate(newPeriod.startDate);
        }}
      />
    </div>
  );
}
