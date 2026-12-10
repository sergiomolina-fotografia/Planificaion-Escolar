import React, { useState } from "react";
import {
  ArrowDown,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Link2,
  Plus,
  Trash2,
  Unlink,
} from "lucide-react";
import {
  ComputedCoursePeriod,
  CoursePeriod,
  PeriodColorKey,
} from "../types/calendar";
import {
  MONTH_SHORT_ES,
  PERIOD_COLOR_MAP,
  formatDisplayDate,
  formatShortDayMonth,
  parseDateStr,
} from "../utils/calendarMath";

interface PeriodPlannerViewProps {
  periods: CoursePeriod[];
  computedPeriods: ComputedCoursePeriod[];
  onAddPeriod: (initialStartDate?: string, chain?: boolean) => void;
  onUpdatePeriod: (id: string, patch: Partial<CoursePeriod>) => void;
  onRemovePeriod: (id: string) => void;
  onMovePeriod: (id: string, direction: -1 | 1) => void;
  onFocusMonth: (dateStr: string) => void;
}

const COLOR_KEYS: PeriodColorKey[] = [
  "cobalt",
  "emerald",
  "amber",
  "rose",
  "violet",
  "teal",
];

const WEEKDAY_OPTIONS = [
  { dow: 1, label: "Lun" },
  { dow: 2, label: "Mar" },
  { dow: 3, label: "Mié" },
  { dow: 4, label: "Jue" },
  { dow: 5, label: "Vie" },
  { dow: 6, label: "Sáb" },
];

export const PeriodPlannerView: React.FC<PeriodPlannerViewProps> = ({
  periods,
  computedPeriods,
  onAddPeriod,
  onUpdatePeriod,
  onRemovePeriod,
  onMovePeriod,
  onFocusMonth,
}) => {
  const [expandedHolidaysId, setExpandedHolidaysId] = useState<string | null>(
    null
  );

  const totalAnnualHours = computedPeriods.reduce(
    (acc, p) => acc + p.totalHoursScheduled,
    0
  );
  const totalAnnualBusinessDays = computedPeriods.reduce(
    (acc, p) => acc + p.businessDaysCount,
    0
  );

  const toggleWeekday = (period: CoursePeriod, dow: number) => {
    const exists = period.allowedWeekdays.includes(dow);
    const next = exists
      ? period.allowedWeekdays.filter((d) => d !== dow)
      : [...period.allowedWeekdays, dow].sort((a, b) => a - b);
    if (next.length === 0) return;
    onUpdatePeriod(period.id, { allowedWeekdays: next });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Summary Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Planificador de Cursados por Horas
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Programá múltiples períodos al año según horas diarias de clase y encadená fechas automáticamente sorteando feriados y fines de semana.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right text-xs text-slate-500 dark:text-slate-400">
            <div>
              <span className="font-mono-tabular text-sm font-semibold text-slate-900 dark:text-slate-100">
                {computedPeriods.length}
              </span>{" "}
              cursados
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-tabular text-sm font-semibold text-slate-900 dark:text-slate-100">
                {totalAnnualBusinessDays}
              </span>{" "}
              días hábiles
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-tabular text-sm font-semibold text-slate-900 dark:text-slate-100">
                {totalAnnualHours}
              </span>{" "}
              hs totales
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const last = computedPeriods[computedPeriods.length - 1];
              onAddPeriod(last?.nextSuggestedStartDate, Boolean(last));
            }}
            className="min-h-[42px] flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Agregar cursado</span>
          </button>
        </div>
      </div>

      {/* Annual Visual Sequence Strip */}
      {computedPeriods.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Secuencia anual de cursados
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Tocá un período para verlo en el widget
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {computedPeriods.map((p, idx) => {
              const palette = PERIOD_COLOR_MAP[p.color];
              const startD = parseDateStr(p.effectiveStartDate);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onFocusMonth(p.effectiveStartDate)}
                  className="flex flex-col items-start rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-left transition-colors hover:border-slate-300 hover:bg-slate-100/80 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-slate-700"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="flex items-center gap-2 truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${palette.dot}`} />
                      <span className="truncate">{p.name}</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-slate-400">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div className="mt-2 font-mono-tabular text-xs font-medium text-slate-700 dark:text-slate-300">
                    {formatShortDayMonth(p.effectiveStartDate)} →{" "}
                    {formatShortDayMonth(p.effectiveEndDate)}
                  </div>
                  <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                    {MONTH_SHORT_ES[startD.getMonth()]} {startD.getFullYear()} ·{" "}
                    {p.businessDaysCount} días · {p.totalHoursScheduled} hs
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty State */}
      {periods.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <CalendarDays className="h-9 w-9 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            No hay períodos programados todavía
          </h3>
          <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Creá tu primer cursado indicando horas diarias (ej. 3 hs/día) y carga total para calcular exactamente cuándo termina y cuándo comienza el siguiente.
          </p>
          <button
            type="button"
            onClick={() => onAddPeriod(undefined, false)}
            className="mt-5 min-h-[42px] flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>Crear primer cursado</span>
          </button>
        </div>
      ) : (
        /* List of Course Periods */
        <div className="flex flex-col gap-4">
          {computedPeriods.map((period, index) => {
            const palette = PERIOD_COLOR_MAP[period.color];
            const isHolidaysExpanded = expandedHolidaysId === period.id;
            const neededDaysPreview =
              period.mode === "by_hours"
                ? Math.ceil(
                    Math.max(0.5, period.totalTargetHours) /
                      Math.max(0.5, period.dailyHours)
                  )
                : period.businessDaysCount;

            return (
              <div
                key={period.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                {/* Top Row: Order, Name, Color, Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      className={`h-3.5 w-3.5 shrink-0 rounded-full ${palette.dot}`}
                    />
                    <input
                      type="text"
                      value={period.name}
                      onChange={(e) =>
                        onUpdatePeriod(period.id, { name: e.target.value })
                      }
                      aria-label="Nombre del período"
                      className="min-w-[180px] flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-base font-bold text-slate-900 hover:border-slate-200 focus:border-blue-500 focus:bg-slate-50 focus:outline-none dark:text-slate-100 dark:hover:border-slate-700 dark:focus:bg-slate-950"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Color Selector */}
                    <div className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 dark:border-slate-800">
                      {COLOR_KEYS.map((cKey) => (
                        <button
                          key={cKey}
                          type="button"
                          onClick={() => onUpdatePeriod(period.id, { color: cKey })}
                          title={PERIOD_COLOR_MAP[cKey].label}
                          className={`h-4 w-4 rounded-full transition-transform ${
                            PERIOD_COLOR_MAP[cKey].dot
                          } ${
                            period.color === cKey
                              ? "scale-110 ring-2 ring-slate-900 ring-offset-1 dark:ring-white dark:ring-offset-slate-900"
                              : "opacity-55 hover:opacity-100"
                          }`}
                        />
                      ))}
                    </div>

                    {/* Reorder Up/Down */}
                    <div className="flex items-center">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => onMovePeriod(period.id, -1)}
                        title="Mover arriba"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                      >
                        <ChevronUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={index === computedPeriods.length - 1}
                        onClick={() => onMovePeriod(period.id, 1)}
                        title="Mover abajo"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onFocusMonth(period.effectiveStartDate)}
                      className="min-h-[36px] rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Ver en widget
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemovePeriod(period.id)}
                      title="Eliminar cursado"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Configuration Grid */}
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                  {/* Planning Mode */}
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Modo de cálculo
                    </label>
                    <div className="grid grid-cols-2 rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-950">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePeriod(period.id, { mode: "by_hours" })
                        }
                        className={`min-h-[34px] rounded-md px-2 text-xs font-medium transition-colors ${
                          period.mode === "by_hours"
                            ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                            : "text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        Por horas
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePeriod(period.id, {
                            mode: "by_dates",
                            fixedEndDate:
                              period.fixedEndDate || period.effectiveEndDate,
                          })
                        }
                        className={`min-h-[34px] rounded-md px-2 text-xs font-medium transition-colors ${
                          period.mode === "by_dates"
                            ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                            : "text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        Por fechas
                      </button>
                    </div>
                  </div>

                  {/* Start Date / Chaining */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        Fecha de inicio
                      </label>
                      {index > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePeriod(period.id, {
                              chainFromPrevious: !period.chainFromPrevious,
                            })
                          }
                          className={`flex items-center gap-1 text-[11px] font-medium transition-colors ${
                            period.chainFromPrevious
                              ? "text-blue-600 dark:text-blue-400"
                              : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {period.chainFromPrevious ? (
                            <Link2 className="h-3 w-3" />
                          ) : (
                            <Unlink className="h-3 w-3" />
                          )}
                          <span>
                            {period.chainFromPrevious
                              ? "Encadenado"
                              : "Encadenar"}
                          </span>
                        </button>
                      )}
                    </div>

                    {index > 0 && period.chainFromPrevious ? (
                      <div className="flex items-center gap-2">
                        <div className="flex h-[38px] flex-1 items-center rounded-lg border border-blue-200 bg-blue-50/50 px-3 font-mono-tabular text-xs font-medium text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-300">
                          {formatDisplayDate(period.effectiveStartDate)}
                        </div>
                        <div className="flex items-center gap-1" title="Días hábiles de pausa entre cursados">
                          <span className="text-[11px] text-slate-500">+</span>
                          <input
                            type="number"
                            min={0}
                            max={60}
                            value={period.gapBusinessDays}
                            onChange={(e) =>
                              onUpdatePeriod(period.id, {
                                gapBusinessDays: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                            className="h-[38px] w-14 rounded-lg border border-slate-200 bg-white px-2 text-center font-mono-tabular text-xs dark:border-slate-700 dark:bg-slate-950"
                          />
                          <span className="text-[11px] text-slate-500">d</span>
                        </div>
                      </div>
                    ) : (
                      <input
                        type="date"
                        value={period.startDate}
                        onChange={(e) =>
                          onUpdatePeriod(period.id, {
                            startDate: e.target.value,
                          })
                        }
                        className="h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono-tabular text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    )}
                  </div>

                  {/* Daily Hours */}
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Horas por día de clase
                    </label>
                    <div className="flex h-[38px] items-center rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        max="12"
                        value={period.dailyHours}
                        onChange={(e) =>
                          onUpdatePeriod(period.id, {
                            dailyHours: Math.max(
                              0.5,
                              Number(e.target.value) || 1
                            ),
                          })
                        }
                        className="w-full bg-transparent font-mono-tabular text-sm font-medium text-slate-900 focus:outline-none dark:text-slate-100"
                      />
                      <span className="text-xs text-slate-400">hs/día</span>
                    </div>
                  </div>

                  {/* Target Hours OR Fixed End Date */}
                  {period.mode === "by_hours" ? (
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Carga horaria total ({neededDaysPreview} días hábiles)
                      </label>
                      <div className="flex h-[38px] items-center rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
                        <input
                          type="number"
                          step="1"
                          min="1"
                          max="2000"
                          value={period.totalTargetHours}
                          onChange={(e) =>
                            onUpdatePeriod(period.id, {
                              totalTargetHours: Math.max(
                                1,
                                Number(e.target.value) || 1
                              ),
                            })
                          }
                          className="w-full bg-transparent font-mono-tabular text-sm font-medium text-slate-900 focus:outline-none dark:text-slate-100"
                        />
                        <span className="text-xs text-slate-400">hs</span>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Fecha de finalización
                      </label>
                      <input
                        type="date"
                        value={period.fixedEndDate || period.effectiveEndDate}
                        onChange={(e) =>
                          onUpdatePeriod(period.id, {
                            fixedEndDate: e.target.value,
                          })
                        }
                        className="h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 font-mono-tabular text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  )}
                </div>

                {/* Allowed Weekdays Row */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 dark:border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1.5 text-xs text-slate-500 dark:text-slate-400">
                      Días de cursado:
                    </span>
                    {WEEKDAY_OPTIONS.map((w) => {
                      const active = period.allowedWeekdays.includes(w.dow);
                      return (
                        <button
                          key={w.dow}
                          type="button"
                          onClick={() => toggleWeekday(period, w.dow)}
                          className={`min-h-[30px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                            active
                              ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                              : "bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {w.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Computed Result Summary */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <label className="flex cursor-pointer items-center gap-1.5 text-slate-600 dark:text-slate-400">
                      <input
                        type="checkbox"
                        checked={period.avoidOtherCourses !== false}
                        onChange={(e) =>
                          onUpdatePeriod(period.id, {
                            avoidOtherCourses: e.target.checked,
                          })
                        }
                      />
                      <span>Respetar otras cursadas</span>
                    </label>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">
                        Cursado:{" "}
                      </span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                        {formatDisplayDate(period.effectiveStartDate)} →{" "}
                        {formatDisplayDate(period.effectiveEndDate)}
                      </span>
                    </div>
                    <div className="font-mono-tabular text-slate-600 dark:text-slate-300">
                      {period.businessDaysCount} días ·{" "}
                      {period.totalHoursScheduled} hs
                    </div>
                    {period.skippedOtherCourseDaysCount > 0 && (
                      <span className="font-medium text-blue-700 dark:text-blue-400">
                        {period.skippedOtherCourseDaysCount} días de otra cursada sorteados
                      </span>
                    )}
                    {period.skippedHolidaysCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHolidaysId(
                            isHolidaysExpanded ? null : period.id
                          )
                        }
                        className="font-medium text-amber-700 underline-offset-2 hover:underline dark:text-amber-400"
                      >
                        {period.skippedHolidaysCount} feriados sorteados
                      </button>
                    )}
                  </div>
                </div>

                {/* Expandable skipped holidays */}
                {isHolidaysExpanded && period.skippedHolidays.length > 0 && (
                  <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950">
                    <div className="mb-1.5 font-semibold text-slate-700 dark:text-slate-300">
                      Feriados y días no laborables excluidos automáticamente:
                    </div>
                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {period.skippedHolidays.map((h, i) => (
                        <div
                          key={`${h.date}-${i}`}
                          className="flex items-center gap-2 text-slate-600 dark:text-slate-400"
                        >
                          <span className="font-mono-tabular text-slate-800 dark:text-slate-200">
                            {formatDisplayDate(h.date)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{h.title}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Next period suggestion footer */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-950/70">
                  <span className="text-slate-600 dark:text-slate-400">
                    Próximo día hábil disponible tras finalizar:{" "}
                    <strong className="font-mono-tabular text-slate-900 dark:text-slate-100">
                      {formatDisplayDate(period.nextSuggestedStartDate)}
                    </strong>
                  </span>
                  {index === computedPeriods.length - 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onAddPeriod(period.nextSuggestedStartDate, true)
                      }
                      className="flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                      <span>Encadenar siguiente cursado aquí</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
