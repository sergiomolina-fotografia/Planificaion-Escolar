import React, { useMemo, useState } from "react";
import { CalendarPlus, X } from "lucide-react";
import {
  ComputedCoursePeriod,
  CoursePeriod,
  PeriodColorKey,
  PeriodPlanMode,
} from "../types/calendar";
import {
  DayMapEntry,
  PERIOD_COLOR_MAP,
  computeAllPeriods,
  formatDdMmYyyy,
  parseDdMmYyyyToIso,
} from "../utils/calendarMath";

interface AddCourseModalProps {
  isOpen: boolean;
  initialDateIso: string;
  existingPeriods: CoursePeriod[];
  dayMap: Map<string, DayMapEntry>;
  onClose: () => void;
  onSave: (newPeriod: CoursePeriod) => void;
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

export const AddCourseModal: React.FC<AddCourseModalProps> = ({
  isOpen,
  initialDateIso,
  existingPeriods,
  dayMap,
  onClose,
  onSave,
}) => {
  const defaultColor = COLOR_KEYS[existingPeriods.length % COLOR_KEYS.length];
  const [name, setName] = useState(`Cursado ${existingPeriods.length + 1}`);
  const [color, setColor] = useState<PeriodColorKey>(defaultColor);
  const [mode, setMode] = useState<PeriodPlanMode>("by_hours");
  const [startDdMmYyyy, setStartDdMmYyyy] = useState(
    formatDdMmYyyy(initialDateIso)
  );
  const [endDdMmYyyy, setEndDdMmYyyy] = useState(
    formatDdMmYyyy(initialDateIso)
  );
  const [dailyHours, setDailyHours] = useState(3);
  const [totalTargetHours, setTotalTargetHours] = useState(90);
  const [allowedWeekdays, setAllowedWeekdays] = useState<number[]>([
    1, 2, 3, 4, 5,
  ]);
  const [avoidOtherCourses, setAvoidOtherCourses] = useState(true);

  // Sync start date whenever initialDateIso changes on reopen
  React.useEffect(() => {
    if (isOpen) {
      setName(`Cursado ${existingPeriods.length + 1}`);
      setColor(COLOR_KEYS[existingPeriods.length % COLOR_KEYS.length]);
      setStartDdMmYyyy(formatDdMmYyyy(initialDateIso));
      setEndDdMmYyyy(formatDdMmYyyy(initialDateIso));
      setAvoidOtherCourses(true);
    }
  }, [isOpen, initialDateIso, existingPeriods.length]);

  const parsedStartIso = parseDdMmYyyyToIso(startDdMmYyyy);
  const parsedEndIso = parseDdMmYyyyToIso(endDdMmYyyy);

  const draftPeriod: CoursePeriod | null = useMemo(() => {
    if (!parsedStartIso) return null;
    if (mode === "by_dates" && !parsedEndIso) return null;
    return {
      id: "draft-preview",
      name: name.trim() || "Nueva cursada",
      color,
      mode,
      startDate: parsedStartIso,
      fixedEndDate: mode === "by_dates" ? parsedEndIso || parsedStartIso : undefined,
      chainFromPrevious: false,
      gapBusinessDays: 0,
      dailyHours: Math.max(0.5, dailyHours),
      totalTargetHours: Math.max(1, totalTargetHours),
      allowedWeekdays:
        allowedWeekdays.length > 0 ? allowedWeekdays : [1, 2, 3, 4, 5],
      avoidOtherCourses,
    };
  }, [
    parsedStartIso,
    parsedEndIso,
    name,
    color,
    mode,
    dailyHours,
    totalTargetHours,
    allowedWeekdays,
    avoidOtherCourses,
  ]);

  const previewComputed: ComputedCoursePeriod | null = useMemo(() => {
    if (!draftPeriod) return null;
    const all = computeAllPeriods([...existingPeriods, draftPeriod], dayMap);
    return all[all.length - 1] || null;
  }, [draftPeriod, existingPeriods, dayMap]);

  if (!isOpen) return null;

  const toggleWeekday = (dow: number) => {
    setAllowedWeekdays((prev) => {
      const next = prev.includes(dow)
        ? prev.filter((d) => d !== dow)
        : [...prev, dow].sort((a, b) => a - b);
      return next.length > 0 ? next : prev;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftPeriod) return;
    onSave({
      ...draftPeriod,
      id: `per-${Date.now()}`,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <CalendarPlus className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Agregar cursada desde el calendario
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Respeta feriados y días ocupados por otras cursadas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-5"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Nombre de la cursada / materia
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Fecha inicio (DD-MM-AAAA)
              </label>
              <input
                type="text"
                placeholder="DD-MM-AAAA"
                value={startDdMmYyyy}
                onChange={(e) => setStartDdMmYyyy(e.target.value)}
                className={`h-[40px] w-full rounded-xl border bg-white px-3 font-mono-tabular text-sm dark:bg-slate-950 ${
                  parsedStartIso
                    ? "border-slate-200 dark:border-slate-700"
                    : "border-rose-400"
                }`}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Modo de cálculo
              </label>
              <div className="grid h-[40px] grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setMode("by_hours")}
                  className={`rounded-lg text-xs font-medium ${
                    mode === "by_hours"
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                      : "text-slate-500"
                  }`}
                >
                  Por horas
                </button>
                <button
                  type="button"
                  onClick={() => setMode("by_dates")}
                  className={`rounded-lg text-xs font-medium ${
                    mode === "by_dates"
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100"
                      : "text-slate-500"
                  }`}
                >
                  Por fechas
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Horas diarias
              </label>
              <div className="flex h-[40px] items-center rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="12"
                  value={dailyHours}
                  onChange={(e) =>
                    setDailyHours(Math.max(0.5, Number(e.target.value) || 1))
                  }
                  className="w-full bg-transparent font-mono-tabular text-sm font-medium focus:outline-none"
                />
                <span className="text-xs text-slate-400">hs/día</span>
              </div>
            </div>

            {mode === "by_hours" ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Carga horaria total
                </label>
                <div className="flex h-[40px] items-center rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
                  <input
                    type="number"
                    min="1"
                    max="2000"
                    value={totalTargetHours}
                    onChange={(e) =>
                      setTotalTargetHours(
                        Math.max(1, Number(e.target.value) || 1)
                      )
                    }
                    className="w-full bg-transparent font-mono-tabular text-sm font-medium focus:outline-none"
                  />
                  <span className="text-xs text-slate-400">hs</span>
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Fecha fin (DD-MM-AAAA)
                </label>
                <input
                  type="text"
                  placeholder="DD-MM-AAAA"
                  value={endDdMmYyyy}
                  onChange={(e) => setEndDdMmYyyy(e.target.value)}
                  className={`h-[40px] w-full rounded-xl border bg-white px-3 font-mono-tabular text-sm dark:bg-slate-950 ${
                    parsedEndIso
                      ? "border-slate-200 dark:border-slate-700"
                      : "border-rose-400"
                  }`}
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {WEEKDAY_OPTIONS.map((w) => {
                const active = allowedWeekdays.includes(w.dow);
                return (
                  <button
                    key={w.dow}
                    type="button"
                    onClick={() => toggleWeekday(w.dow)}
                    className={`min-h-[32px] rounded-lg px-2.5 text-xs font-medium ${
                      active
                        ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                        : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                    }`}
                  >
                    {w.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              {COLOR_KEYS.map((cKey) => (
                <button
                  key={cKey}
                  type="button"
                  onClick={() => setColor(cKey)}
                  className={`h-5 w-5 rounded-full ${PERIOD_COLOR_MAP[cKey].dot} ${
                    color === cKey
                      ? "scale-110 ring-2 ring-slate-900 ring-offset-1 dark:ring-white dark:ring-offset-slate-900"
                      : "opacity-55 hover:opacity-100"
                  }`}
                />
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
            <input
              type="checkbox"
              checked={avoidOtherCourses}
              onChange={(e) => setAvoidOtherCourses(e.target.checked)}
            />
            <span>Respetar feriados y días ocupados por otras cursadas</span>
          </label>

          {/* Live Calculation Preview */}
          {previewComputed ? (
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs dark:border-blue-900 dark:bg-blue-950/30">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Vista previa de fechas calculadas
              </div>
              <div className="mt-1 font-mono-tabular text-sm font-bold text-blue-700 dark:text-blue-300">
                {formatDdMmYyyy(previewComputed.effectiveStartDate)} →{" "}
                {formatDdMmYyyy(previewComputed.effectiveEndDate)}
              </div>
              <div className="mt-1 text-slate-600 dark:text-slate-400">
                {previewComputed.businessDaysCount} días hábiles ·{" "}
                {previewComputed.totalHoursScheduled} hs totales
                {previewComputed.skippedHolidaysCount > 0
                  ? ` · ${previewComputed.skippedHolidaysCount} feriados sorteados`
                  : ""}
                {previewComputed.skippedOtherCourseDaysCount > 0
                  ? ` · ${previewComputed.skippedOtherCourseDaysCount} días ocupados por otras cursadas sorteados`
                  : ""}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              Ingresá fechas válidas en formato DD-MM-AAAA (ej: 10-12-2026).
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-xl border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!previewComputed}
              className="min-h-[38px] rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              Agregar al calendario
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
