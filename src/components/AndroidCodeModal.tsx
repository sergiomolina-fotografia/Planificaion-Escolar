import React, { useMemo, useState } from "react";
import { Check, Copy, Smartphone, X } from "lucide-react";
import { CalendarEvent, ComputedCoursePeriod } from "../types/calendar";
import { generateAndroidGlanceCode } from "../utils/calendarMath";

interface AndroidCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  events: CalendarEvent[];
  periods: ComputedCoursePeriod[];
}

export const AndroidCodeModal: React.FC<AndroidCodeModalProps> = ({
  isOpen,
  onClose,
  events,
  periods,
}) => {
  const [copied, setCopied] = useState(false);

  const kotlinCode = useMemo(
    () => generateAndroidGlanceCode(events, periods),
    [events, periods]
  );

  if (!isOpen) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(kotlinCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Widget Nativo Android (Jetpack Glance)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Código Kotlin generado con tus feriados y cursados actuales (inicio en Domingo)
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

        <div className="flex-1 overflow-y-auto p-5">
          <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
            Pegá este componente en tu proyecto Android con{" "}
            <code className="font-mono text-slate-900 dark:text-slate-200">
              androidx.glance:glance-appwidget
            </code>
            . Incluye navegación de mes, orden Domingo a Sábado y opacidad automática para fines de semana y feriados importados.
          </div>

          <pre className="max-h-[420px] overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-200">
            <code>{kotlinCode}</code>
          </pre>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-xl border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[38px] flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copiar Kotlin</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
