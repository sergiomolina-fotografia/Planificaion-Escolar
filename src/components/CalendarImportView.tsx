import React, { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  AlertCircle,
  Check,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  Download,
} from "lucide-react";
import {
  CalendarEvent,
  DayEventCategory,
  ParsedCalendarResponse,
} from "../types/calendar";
import {
  CATEGORY_LABELS,
  downloadSpreadsheetTemplate,
  formatDisplayDate,
} from "../utils/calendarMath";

interface CalendarImportViewProps {
  calendarName: string;
  events: CalendarEvent[];
  onUpdateCalendarName: (name: string) => void;
  onAddEvent: (ev: Omit<CalendarEvent, "id">) => void;
  onToggleBlockEvent: (id: string) => void;
  onDeleteEvent: (id: string) => void;
  onApplyImportedCalendar: (
    data: ParsedCalendarResponse,
    replaceExisting: boolean,
    createSuggestedPeriods: boolean
  ) => void;
  onResetDefault: () => void;
  onFocusMonth: (dateStr: string) => void;
}

function normalizeSpreadsheetDate(val: unknown): string | null {
  if (!val) return null;
  if (typeof val === "number") {
    // Excel serial date
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    }
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  return null;
}

function tryDeterministicSpreadsheetParse(
  rows: Record<string, unknown>[],
  fileName: string
): ParsedCalendarResponse | null {
  if (rows.length === 0) return null;
  const events: ParsedCalendarResponse["events"] = [];

  for (const row of rows) {
    const entries = Object.entries(row);
    const mapLower = new Map(
      entries.map(([k, v]) => [k.toLowerCase().trim(), v])
    );

    const rawDate =
      mapLower.get("fecha") ??
      mapLower.get("date") ??
      mapLower.get("inicio") ??
      mapLower.get("desde");
    const rawEnd =
      mapLower.get("fechafin") ??
      mapLower.get("fecha_fin") ??
      mapLower.get("fin") ??
      mapLower.get("hasta") ??
      mapLower.get("enddate");
    const rawTitle =
      mapLower.get("motivo") ??
      mapLower.get("titulo") ??
      mapLower.get("nombre") ??
      mapLower.get("descripcion") ??
      mapLower.get("feriado") ??
      mapLower.get("evento");
    const rawCat = String(
      mapLower.get("categoria") ?? mapLower.get("tipo") ?? "feriado"
    )
      .toLowerCase()
      .trim();

    const dateIso = normalizeSpreadsheetDate(rawDate);
    if (!dateIso || !rawTitle) continue;
    const endIso = normalizeSpreadsheetDate(rawEnd) || undefined;

    let category: DayEventCategory = "feriado";
    if (rawCat.includes("receso") || rawCat.includes("vacacion")) {
      category = "receso";
    } else if (rawCat.includes("jornada") || rawCat.includes("asueto")) {
      category = "jornada";
    } else if (rawCat.includes("examen") || rawCat.includes("mesa")) {
      category = "examen";
    } else if (rawCat.includes("inicio") || rawCat.includes("fin")) {
      category = "inicio_fin";
    }

    events.push({
      date: dateIso,
      endDate: endIso,
      title: String(rawTitle).trim(),
      category,
    });
  }

  if (events.length === 0) return null;
  const firstYear = Number(events[0].date.slice(0, 4)) || new Date().getFullYear();
  return {
    calendarName: fileName.replace(/\.[^.]+$/, ""),
    year: firstYear,
    events,
    suggestedPeriods: [],
  };
}

export const CalendarImportView: React.FC<CalendarImportViewProps> = ({
  calendarName,
  events,
  onUpdateCalendarName,
  onAddEvent,
  onToggleBlockEvent,
  onDeleteEvent,
  onApplyImportedCalendar,
  onResetDefault,
  onFocusMonth,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<ParsedCalendarResponse | null>(
    null
  );
  const [selectedEventIndexes, setSelectedEventIndexes] = useState<Set<number>>(
    new Set()
  );
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [includePeriods, setIncludePeriods] = useState(true);
  const [defaultYear, setDefaultYear] = useState<number>(2027);

  // Manual add form
  const [newDate, setNewDate] = useState("2027-06-15");
  const [newEndDate, setNewEndDate] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<DayEventCategory>("feriado");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...events]
      .sort((a, b) => a.date.localeCompare(b.date))
      .filter(
        (ev) =>
          !q ||
          ev.title.toLowerCase().includes(q) ||
          ev.date.includes(q) ||
          CATEGORY_LABELS[ev.category].toLowerCase().includes(q)
      );
  }, [events, searchQuery]);

  const parseApiResponse = async (res: Response) => {
    const raw = await res.text();
    let payload: { error?: string } & Partial<ParsedCalendarResponse> = {};
    try {
      payload = JSON.parse(raw);
    } catch {
      if (!res.ok) {
        throw new Error(
          `El servidor respondió con estado ${res.status}. Intentá nuevamente en unos segundos.`
        );
      }
    }
    if (!res.ok) {
      throw new Error(
        payload.error || `Error (${res.status}) al procesar el archivo.`
      );
    }
    return payload as ParsedCalendarResponse;
  };

  const handleFileProcess = async (file: File) => {
    setLastFile(file);
    setParseError(null);
    setPreviewData(null);
    setIsParsing(true);

    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      const isSpreadsheet = ["xlsx", "xls", "ods", "csv"].includes(ext);

      if (isSpreadsheet) {
        const arrayBuf = await file.arrayBuffer();
        const workbook = XLSX.read(arrayBuf, { type: "array" });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);

        const deterministic = tryDeterministicSpreadsheetParse(
          jsonRows,
          file.name
        );

        if (deterministic && deterministic.events.length > 0) {
          setPreviewData(deterministic);
          setSelectedEventIndexes(
            new Set(deterministic.events.map((_, idx) => idx))
          );
          setIsParsing(false);
          return;
        }

        // Fallback to Gemini API for irregular/visual spreadsheets
        const csvText = workbook.SheetNames.map((name) => {
          const sheetCsv = XLSX.utils.sheet_to_csv(workbook.Sheets[name]);
          return `--- Hoja: ${name} ---\n${sheetCsv}`;
        }).join("\n\n");

        const res = await fetch("/api/parse-calendar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            textContent: csvText,
            fileName: file.name,
            defaultYear,
          }),
        });

        const parsed = await parseApiResponse(res);
        setPreviewData(parsed);
        setSelectedEventIndexes(
          new Set((parsed.events || []).map((_, idx) => idx))
        );
      } else {
        // PDF or Image -> base64 to server Gemini extractor
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = String(reader.result || "");
            const comma = result.indexOf(",");
            resolve(comma >= 0 ? result.slice(comma + 1) : result);
          };
          reader.onerror = () => reject(new Error("Error leyendo el archivo."));
          reader.readAsDataURL(file);
        });

        const mimeType =
          file.type || (ext === "pdf" ? "application/pdf" : "image/png");

        const res = await fetch("/api/parse-calendar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileBase64: base64,
            mimeType,
            fileName: file.name,
            defaultYear,
          }),
        });

        const parsed = await parseApiResponse(res);
        setPreviewData(parsed);
        setSelectedEventIndexes(
          new Set((parsed.events || []).map((_, idx) => idx))
        );
      }
    } catch (err: unknown) {
      setParseError(
        err instanceof Error ? err.message : "Error procesando el calendario."
      );
    } finally {
      setIsParsing(false);
    }
  };

  const confirmImport = () => {
    if (!previewData) return;
    const filtered: ParsedCalendarResponse = {
      ...previewData,
      events: previewData.events.filter((_, i) => selectedEventIndexes.has(i)),
    };
    onApplyImportedCalendar(filtered, replaceExisting, includePeriods);
    setPreviewData(null);
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDate || !newTitle.trim()) return;
    onAddEvent({
      date: newDate,
      endDate: newEndDate && newEndDate >= newDate ? newEndDate : undefined,
      title: newTitle.trim(),
      category: newCategory,
      blocksClasses: newCategory !== "inicio_fin",
    });
    setNewTitle("");
    setNewEndDate("");
    onFocusMonth(newDate);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Calendario Escolar e Importación
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Cargá tu calendario oficial desde un PDF o planilla de cálculo (Excel, ODS, CSV) para opacar feriados y recesos en el widget.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadSpreadsheetTemplate}
            className="min-h-[38px] flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Plantilla .xlsx</span>
          </button>
          <button
            type="button"
            onClick={onResetDefault}
            className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            Cargar ejemplo 2026–2027
          </button>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFileProcess(f);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 transition-colors ${
          isDragging
            ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/30"
            : "border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900"
        }`}
      >
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-3 text-slate-400">
            <FileText className="h-7 w-7 text-rose-500" />
            <FileSpreadsheet className="h-7 w-7 text-emerald-600" />
          </div>

          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            Subí un calendario en PDF, imagen o planilla Excel / CSV
          </h3>
          <p className="mt-1 max-w-lg text-xs text-slate-500 dark:text-slate-400">
            Formatos compatibles: .pdf, .xlsx, .xls, .ods, .csv, .png, .jpg. Se detectarán automáticamente feriados, recesos escolares y períodos lectivos.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950">
              <span className="text-slate-500">Año base:</span>
              <input
                type="number"
                value={defaultYear}
                onChange={(e) =>
                  setDefaultYear(Number(e.target.value) || 2027)
                }
                className="w-16 bg-transparent font-mono-tabular font-semibold text-slate-900 focus:outline-none dark:text-slate-100"
              />
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.xlsx,.xls,.ods,.csv,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileProcess(f);
                e.target.value = "";
              }}
            />

            <button
              type="button"
              disabled={isParsing}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              {isParsing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analizando calendario...</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>Seleccionar archivo</span>
                </>
              )}
            </button>
          </div>
        </div>

        {parseError && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{parseError}</span>
            </div>
            {lastFile && (
              <button
                type="button"
                disabled={isParsing}
                onClick={() => handleFileProcess(lastFile)}
                className="min-h-[32px] rounded-lg border border-rose-300 bg-white px-3 font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
              >
                Reintentar ({lastFile.name})
              </button>
            )}
          </div>
        )}
      </div>

      {/* Import Preview & Confirmation Panel */}
      {previewData && (
        <div className="rounded-2xl border border-blue-300 bg-blue-50/40 p-5 dark:border-blue-800 dark:bg-blue-950/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Vista previa: {previewData.calendarName} ({previewData.year})
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Se detectaron {previewData.events.length} fechas y{" "}
                {previewData.suggestedPeriods?.length || 0} períodos lectivos.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting(e.target.checked)}
                />
                <span>Reemplazar fechas actuales</span>
              </label>

              {previewData.suggestedPeriods &&
                previewData.suggestedPeriods.length > 0 && (
                  <label className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={includePeriods}
                      onChange={(e) => setIncludePeriods(e.target.checked)}
                    />
                    <span>Importar períodos sugeridos</span>
                  </label>
                )}

              <button
                type="button"
                onClick={() => setPreviewData(null)}
                className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmImport}
                className="min-h-[36px] flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 font-semibold text-white hover:bg-blue-700"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Confirmar importación</span>
              </button>
            </div>
          </div>

          <div className="mt-4 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {previewData.events.map((ev, idx) => {
              const checked = selectedEventIndexes.has(idx);
              return (
                <label
                  key={`${ev.date}-${idx}`}
                  className="flex cursor-pointer items-center justify-between gap-3 border-b border-slate-100 px-3.5 py-2.5 text-xs last:border-b-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = new Set(selectedEventIndexes);
                        if (checked) next.delete(idx);
                        else next.add(idx);
                        setSelectedEventIndexes(next);
                      }}
                    />
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                      {formatDisplayDate(ev.date)}
                      {ev.endDate ? ` → ${formatDisplayDate(ev.endDate)}` : ""}
                    </span>
                    <span className="text-slate-700 dark:text-slate-300">
                      {ev.title}
                    </span>
                  </div>
                  <span className="text-slate-500 dark:text-slate-400">
                    {CATEGORY_LABELS[ev.category] || ev.category}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Manual Holiday / Recess Editor */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex-1 min-w-[220px]">
            <label className="mb-1 block text-xs text-slate-500 dark:text-slate-400">
              Nombre del calendario activo
            </label>
            <input
              type="text"
              value={calendarName}
              onChange={(e) => onUpdateCalendarName(e.target.value)}
              className="w-full max-w-md rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar feriado o fecha..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-[38px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        {/* Add single holiday or recess form */}
        <form
          onSubmit={handleManualAdd}
          className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12"
        >
          <div className="sm:col-span-2">
            <input
              type="date"
              required
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              title="Fecha de inicio"
              className="h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-tabular text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="sm:col-span-2">
            <input
              type="date"
              value={newEndDate}
              onChange={(e) => setNewEndDate(e.target.value)}
              title="Fecha fin (opcional para recesos)"
              placeholder="Fin opcional"
              className="h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-tabular text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="sm:col-span-4">
            <input
              type="text"
              required
              placeholder="Motivo (ej. Feriado o Receso Invernal)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="sm:col-span-2">
            <select
              value={newCategory}
              onChange={(e) =>
                setNewCategory(e.target.value as DayEventCategory)
              }
              className="h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="feriado">Feriado</option>
              <option value="receso">Receso</option>
              <option value="jornada">Jornada</option>
              <option value="examen">Examen</option>
              <option value="inicio_fin">Inicio/Fin</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="h-[38px] w-full flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Agregar</span>
            </button>
          </div>
        </form>

        {/* Events Table */}
        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {filteredEvents.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No hay eventos cargados que coincidan con la búsqueda.
            </div>
          ) : (
            filteredEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onFocusMonth(ev.date)}
                    className="font-mono-tabular font-semibold text-blue-600 hover:underline dark:text-blue-400 shrink-0"
                  >
                    {formatDisplayDate(ev.date)}
                    {ev.endDate ? ` → ${formatDisplayDate(ev.endDate)}` : ""}
                  </button>
                  <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                    {ev.title}
                  </span>
                  <span className="text-slate-400 shrink-0">
                    · {CATEGORY_LABELS[ev.category]}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <label className="flex cursor-pointer items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <input
                      type="checkbox"
                      checked={ev.blocksClasses}
                      onChange={() => onToggleBlockEvent(ev.id)}
                    />
                    <span>Opacar / No hábil</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => onDeleteEvent(ev.id)}
                    aria-label="Eliminar fecha"
                    className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
