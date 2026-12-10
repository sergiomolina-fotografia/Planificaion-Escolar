import React, { useMemo, useRef, useState } from "react";
import { ArrowRight, Calculator, Calendar, Plus } from "lucide-react";
import {
  CATEGORY_LABELS,
  DayMapEntry,
  WEEKDAY_NAMES_FULL,
  countBusinessDaysInRange,
  formatDdMmYyyy,
  parseDateStr,
  parseDdMmYyyyToIso,
  scheduleByBusinessDaysCount,
} from "../utils/calendarMath";

interface BusinessDayCounterViewProps {
  dayMap: Map<string, DayMapEntry>;
  initialStartDate: string;
  onCreatePeriodFromCalculation: (params: {
    startDate: string;
    dailyHours: number;
    totalHours: number;
  }) => void;
  onFocusMonth: (dateStr: string) => void;
}

interface DdMmYyyyFieldProps {
  label: string;
  valueText: string;
  onChangeText: (val: string) => void;
  isoValue: string | null;
}

const DdMmYyyyField: React.FC<DdMmYyyyFieldProps> = ({
  label,
  valueText,
  onChangeText,
  isoValue,
}) => {
  const pickerRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
        {label}
      </label>
      <div
        className={`relative flex h-[42px] items-center rounded-xl border bg-white px-3 dark:bg-slate-950 ${
          isoValue
            ? "border-slate-200 dark:border-slate-700"
            : "border-rose-400 dark:border-rose-700"
        }`}
      >
        <input
          type="text"
          inputMode="numeric"
          placeholder="DD-MM-AAAA"
          value={valueText}
          onChange={(e) => onChangeText(e.target.value)}
          className="w-full bg-transparent font-mono-tabular text-sm text-slate-900 focus:outline-none dark:text-slate-100"
        />
        <input
          ref={pickerRef}
          type="date"
          value={isoValue || ""}
          onChange={(e) => {
            if (e.target.value) {
              onChangeText(formatDdMmYyyy(e.target.value));
            }
          }}
          tabIndex={-1}
          aria-hidden="true"
          className="pointer-events-none absolute right-2 h-0 w-0 opacity-0"
        />
        <button
          type="button"
          title="Elegir en calendario"
          onClick={() => {
            const el = pickerRef.current;
            if (!el) return;
            if (typeof el.showPicker === "function") {
              el.showPicker();
            } else {
              el.click();
            }
          }}
          className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <Calendar className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export const BusinessDayCounterView: React.FC<BusinessDayCounterViewProps> = ({
  dayMap,
  initialStartDate,
  onCreatePeriodFromCalculation,
  onFocusMonth,
}) => {
  const [mode, setMode] = useState<"range" | "target_days">("range");

  // Mode 1: Date Range -> Business Days (stored as DD-MM-AAAA text)
  const [rangeStartText, setRangeStartText] = useState<string>(
    formatDdMmYyyy(initialStartDate)
  );
  const [rangeEndText, setRangeEndText] = useState<string>("30-06-2027");
  const [dailyHours, setDailyHours] = useState<number>(3);

  // Mode 2: Start Date + Target Business Days or Hours -> End Date
  const [calcStartText, setCalcStartText] = useState<string>(
    formatDdMmYyyy(initialStartDate)
  );
  const [targetUnit, setTargetUnit] = useState<"days" | "hours">("hours");
  const [targetDays, setTargetDays] = useState<number>(30);
  const [targetHours, setTargetHours] = useState<number>(90);
  const [calcDailyHours, setCalcDailyHours] = useState<number>(3);

  const rangeStartIso = parseDdMmYyyyToIso(rangeStartText);
  const rangeEndIso = parseDdMmYyyyToIso(rangeEndText);
  const calcStartIso = parseDdMmYyyyToIso(calcStartText);

  const rangeStats = useMemo(() => {
    if (!rangeStartIso || !rangeEndIso) {
      return {
        businessDays: 0,
        totalCalendarDays: 0,
        weekendDays: 0,
        blockedDaysCount: 0,
        skippedOtherCourseDaysCount: 0,
        blockedEventsList: [],
        classDates: [],
      };
    }
    return countBusinessDaysInRange(
      rangeStartIso,
      rangeEndIso,
      dayMap,
      [1, 2, 3, 4, 5]
    );
  }, [rangeStartIso, rangeEndIso, dayMap]);

  const requiredDays =
    targetUnit === "days"
      ? Math.max(1, targetDays)
      : Math.ceil(Math.max(0.5, targetHours) / Math.max(0.5, calcDailyHours));

  const forwardSchedule = useMemo(() => {
    if (!calcStartIso) return null;
    return scheduleByBusinessDaysCount(
      calcStartIso,
      requiredDays,
      dayMap,
      [1, 2, 3, 4, 5]
    );
  }, [calcStartIso, requiredDays, dayMap]);

  const effectiveHoursInRange = Number(
    (rangeStats.businessDays * Math.max(0.5, dailyHours)).toFixed(1)
  );

  const forwardTotalHours = forwardSchedule
    ? Number(
        (
          forwardSchedule.classDates.length * Math.max(0.5, calcDailyHours)
        ).toFixed(1)
      )
    : 0;

  const endDateObj = forwardSchedule
    ? parseDateStr(forwardSchedule.effectiveEndDate)
    : null;
  const nextStartObj = forwardSchedule
    ? parseDateStr(forwardSchedule.nextSuggestedStartDate)
    : null;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Contador de Días Hábiles y Fechas
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Formato <span className="font-mono-tabular font-semibold">DD-MM-AAAA</span> · Contá días hábiles de lunes a viernes descontando feriados y recesos.
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setMode("range")}
            className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === "range"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
            }`}
          >
            Contar entre fechas
          </button>
          <button
            type="button"
            onClick={() => setMode("target_days")}
            className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === "target_days"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
            }`}
          >
            Calcular fin por horas / días
          </button>
        </div>
      </div>

      {mode === "range" ? (
        <div className="flex flex-col gap-5">
          {/* Controls */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
            <DdMmYyyyField
              label="Fecha de inicio (DD-MM-AAAA)"
              valueText={rangeStartText}
              onChangeText={setRangeStartText}
              isoValue={rangeStartIso}
            />

            <DdMmYyyyField
              label="Fecha de fin (DD-MM-AAAA)"
              valueText={rangeEndText}
              onChangeText={setRangeEndText}
              isoValue={rangeEndIso}
            />

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Horas diarias de cursado
              </label>
              <div className="flex h-[42px] items-center rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
                <input
                  type="number"
                  min="0.5"
                  max="12"
                  step="0.5"
                  value={dailyHours}
                  onChange={(e) =>
                    setDailyHours(Math.max(0.5, Number(e.target.value) || 1))
                  }
                  className="w-full bg-transparent font-mono-tabular text-sm font-medium focus:outline-none"
                />
                <span className="text-xs text-slate-400">hs/día</span>
              </div>
            </div>
          </div>

          {(!rangeStartIso || !rangeEndIso) && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              Ingresá fechas válidas en formato DD-MM-AAAA (ejemplo: 01-03-2027).
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Días hábiles efectivos
              </div>
              <div className="mt-1 font-mono-tabular text-3xl font-bold text-blue-600 dark:text-blue-400">
                {rangeStats.businessDays}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Lunes a Viernes sin feriados
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Carga horaria disponible
              </div>
              <div className="mt-1 font-mono-tabular text-3xl font-bold text-slate-900 dark:text-slate-100">
                {effectiveHoursInRange} hs
              </div>
              <div className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                A razón de {dailyHours} hs por día
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Feriados y recesos
              </div>
              <div className="mt-1 font-mono-tabular text-3xl font-bold text-slate-900 dark:text-slate-100">
                {rangeStats.blockedDaysCount}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Días entre semana descontados
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Sábados y domingos
              </div>
              <div className="mt-1 font-mono-tabular text-3xl font-bold text-slate-500 dark:text-slate-400">
                {rangeStats.weekendDays}
              </div>
              <div className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                Sobre {rangeStats.totalCalendarDays} días calendario
              </div>
            </div>
          </div>

          {/* Excluded Holidays Detail */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Feriados y días no laborables dentro del rango (
                {rangeStats.blockedEventsList.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  if (!rangeStartIso) return;
                  onCreatePeriodFromCalculation({
                    startDate: rangeStartIso,
                    dailyHours,
                    totalHours: Math.max(dailyHours, effectiveHoursInRange),
                  });
                }}
                disabled={rangeStats.businessDays === 0 || !rangeStartIso}
                className="min-h-[38px] flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Guardar como cursado</span>
              </button>
            </div>

            {rangeStats.blockedEventsList.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                No hay feriados ni recesos cargados entre estas fechas.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {rangeStats.blockedEventsList.map((ev, idx) => (
                  <div
                    key={`${ev.date}-${idx}`}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                        {formatDdMmYyyy(ev.date)}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300">
                        {ev.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onFocusMonth(ev.date)}
                      className="text-slate-500 hover:text-blue-600 dark:text-slate-400"
                    >
                      {CATEGORY_LABELS[ev.category]} · Ver
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Mode 2: Forward Projection by Hours or Days */
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
            <DdMmYyyyField
              label="Inicio (DD-MM-AAAA)"
              valueText={calcStartText}
              onChangeText={setCalcStartText}
              isoValue={calcStartIso}
            />

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Calcular según
              </label>
              <div className="grid h-[42px] grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setTargetUnit("hours")}
                  className={`rounded-lg text-xs font-medium ${
                    targetUnit === "hours"
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                      : "text-slate-500"
                  }`}
                >
                  Horas totales
                </button>
                <button
                  type="button"
                  onClick={() => setTargetUnit("days")}
                  className={`rounded-lg text-xs font-medium ${
                    targetUnit === "days"
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                      : "text-slate-500"
                  }`}
                >
                  Días hábiles
                </button>
              </div>
            </div>

            {targetUnit === "hours" ? (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Horas totales del curso
                </label>
                <div className="flex h-[42px] items-center rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
                  <input
                    type="number"
                    min="1"
                    max="2000"
                    value={targetHours}
                    onChange={(e) =>
                      setTargetHours(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full bg-transparent font-mono-tabular text-sm font-medium focus:outline-none"
                  />
                  <span className="text-xs text-slate-400">hs</span>
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Cantidad de días hábiles
                </label>
                <div className="flex h-[42px] items-center rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
                  <input
                    type="number"
                    min="1"
                    max="400"
                    value={targetDays}
                    onChange={(e) =>
                      setTargetDays(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full bg-transparent font-mono-tabular text-sm font-medium focus:outline-none"
                  />
                  <span className="text-xs text-slate-400">días</span>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Horas por día de clase
              </label>
              <div className="flex h-[42px] items-center rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
                <input
                  type="number"
                  min="0.5"
                  max="12"
                  step="0.5"
                  value={calcDailyHours}
                  onChange={(e) =>
                    setCalcDailyHours(
                      Math.max(0.5, Number(e.target.value) || 1)
                    )
                  }
                  className="w-full bg-transparent font-mono-tabular text-sm font-medium focus:outline-none"
                />
                <span className="text-xs text-slate-400">hs/día</span>
              </div>
            </div>
          </div>

          {forwardSchedule && endDateObj && nextStartObj ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <Calculator className="h-4 w-4 text-blue-600" />
                    <span>Resultado proyectado (Lunes a Viernes)</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-baseline gap-3">
                    <span className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100">
                      Finaliza el {WEEKDAY_NAMES_FULL[endDateObj.getDay()]}{" "}
                      {formatDdMmYyyy(forwardSchedule.effectiveEndDate)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Primer día efectivo de clases:{" "}
                    <strong className="font-mono-tabular text-slate-900 dark:text-slate-100">
                      {formatDdMmYyyy(forwardSchedule.effectiveStartDate)}
                    </strong>{" "}
                    · {forwardSchedule.classDates.length} días hábiles (
                    {forwardTotalHours} hs totales) ·{" "}
                    {forwardSchedule.skippedHolidays.length} feriados sorteados.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onCreatePeriodFromCalculation({
                      startDate: forwardSchedule.effectiveStartDate,
                      dailyHours: calcDailyHours,
                      totalHours: forwardTotalHours,
                    })
                  }
                  className="min-h-[42px] flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Agregar al planificador</span>
                </button>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-950">
                <div className="flex items-center gap-2 text-sm">
                  <ArrowRight className="h-4 w-4 text-emerald-600" />
                  <span className="text-slate-600 dark:text-slate-400">
                    El siguiente cursado puede iniciar el{" "}
                    <strong className="font-mono-tabular text-slate-900 dark:text-slate-100">
                      {WEEKDAY_NAMES_FULL[nextStartObj.getDay()]}{" "}
                      {formatDdMmYyyy(forwardSchedule.nextSuggestedStartDate)}
                    </strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onFocusMonth(forwardSchedule.effectiveEndDate)}
                  className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Ver mes de cierre en el widget
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              Ingresá una fecha de inicio válida en formato DD-MM-AAAA (ejemplo: 01-03-2027).
            </div>
          )}
        </div>
      )}
    </div>
  );
};
