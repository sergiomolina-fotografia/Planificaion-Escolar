import * as XLSX from "xlsx";
import {
  CalendarEvent,
  ComputedCoursePeriod,
  CoursePeriod,
  DayEventCategory,
  PeriodColorKey,
} from "../types/calendar";

export const MONTH_NAMES_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export const MONTH_SHORT_ES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

// Strictly Sunday-first ordering as requested
export const WEEKDAY_HEADERS_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
export const WEEKDAY_HEADERS_SINGLE = ["D", "L", "M", "M", "J", "V", "S"];
export const WEEKDAY_NAMES_FULL = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

export const PERIOD_COLOR_MAP: Record<
  PeriodColorKey,
  {
    label: string;
    bgSoft: string;
    bgSolid: string;
    text: string;
    border: string;
    dot: string;
    hex: string;
  }
> = {
  cobalt: {
    label: "Azul",
    bgSoft: "bg-blue-50 dark:bg-blue-950/50",
    bgSolid: "bg-blue-600",
    text: "text-blue-700 dark:text-blue-300",
    border: "border-blue-200 dark:border-blue-800",
    dot: "bg-blue-600",
    hex: "#2563EB",
  },
  emerald: {
    label: "Verde",
    bgSoft: "bg-emerald-50 dark:bg-emerald-950/50",
    bgSolid: "bg-emerald-600",
    text: "text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-200 dark:border-emerald-800",
    dot: "bg-emerald-600",
    hex: "#059669",
  },
  amber: {
    label: "Ámbar",
    bgSoft: "bg-amber-50 dark:bg-amber-950/50",
    bgSolid: "bg-amber-600",
    text: "text-amber-700 dark:text-amber-300",
    border: "border-amber-200 dark:border-amber-800",
    dot: "bg-amber-600",
    hex: "#D97706",
  },
  rose: {
    label: "Coral",
    bgSoft: "bg-rose-50 dark:bg-rose-950/50",
    bgSolid: "bg-rose-600",
    text: "text-rose-700 dark:text-rose-300",
    border: "border-rose-200 dark:border-rose-800",
    dot: "bg-rose-600",
    hex: "#E11D48",
  },
  violet: {
    label: "Índigo",
    bgSoft: "bg-indigo-50 dark:bg-indigo-950/50",
    bgSolid: "bg-indigo-600",
    text: "text-indigo-700 dark:text-indigo-300",
    border: "border-indigo-200 dark:border-indigo-800",
    dot: "bg-indigo-600",
    hex: "#4F46E5",
  },
  teal: {
    label: "Turquesa",
    bgSoft: "bg-teal-50 dark:bg-teal-950/50",
    bgSolid: "bg-teal-600",
    text: "text-teal-700 dark:text-teal-300",
    border: "border-teal-200 dark:border-teal-800",
    dot: "bg-teal-600",
    hex: "#0D9488",
  },
};

export const CATEGORY_LABELS: Record<DayEventCategory, string> = {
  feriado: "Feriado",
  receso: "Receso",
  jornada: "Jornada / Asueto",
  examen: "Mesas de examen",
  inicio_fin: "Inicio / Cierre",
};

export function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return "—";
  const d = parseDateStr(dateStr);
  const day = String(d.getDate()).padStart(2, "0");
  const month = MONTH_SHORT_ES[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatDdMmYyyy(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "—";
  const [y, m, d] = dateStr.split("-");
  return `${d}-${m}-${y}`;
}

export function parseDdMmYyyyToIso(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let year: number;
  let month: number;
  let day: number;

  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const ymd = trimmed.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);

  if (dmy) {
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  } else if (ymd) {
    year = Number(ymd[1]);
    month = Number(ymd[2]);
    day = Number(ymd[3]);
  } else {
    return null;
  }

  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return null;
  }

  const probe = new Date(year, month - 1, day);
  if (
    probe.getFullYear() !== year ||
    probe.getMonth() !== month - 1 ||
    probe.getDate() !== day
  ) {
    return null;
  }

  return formatDateStr(probe);
}

export function formatShortDayMonth(dateStr: string): string {
  if (!dateStr) return "—";
  const d = parseDateStr(dateStr);
  return `${d.getDate()} ${MONTH_SHORT_ES[d.getMonth()]}`;
}

export function addCalendarDays(dateStr: string, days: number): string {
  const d = parseDateStr(dateStr);
  d.setDate(d.getDate() + days);
  return formatDateStr(d);
}

export function getTodayStr(): string {
  return formatDateStr(new Date());
}

export interface DayMapEntry {
  events: CalendarEvent[];
  isBlocked: boolean;
}

export function buildBlockedDatesMap(
  events: CalendarEvent[]
): Map<string, DayMapEntry> {
  const map = new Map<string, DayMapEntry>();

  for (const ev of events) {
    if (!ev.date || !/^\d{4}-\d{2}-\d{2}$/.test(ev.date)) continue;
    const start = parseDateStr(ev.date);
    const end =
      ev.endDate && /^\d{4}-\d{2}-\d{2}$/.test(ev.endDate)
        ? parseDateStr(ev.endDate)
        : start;

    const safeEnd = end >= start ? end : start;
    // Cap range at 366 days to prevent runaway loops on malformed dates
    let guard = 0;
    const cursor = new Date(start);
    while (cursor <= safeEnd && guard < 366) {
      const key = formatDateStr(cursor);
      const existing = map.get(key) || { events: [], isBlocked: false };
      existing.events.push(ev);
      if (ev.blocksClasses) {
        existing.isBlocked = true;
      }
      map.set(key, existing);
      cursor.setDate(cursor.getDate() + 1);
      guard++;
    }
  }

  return map;
}

export interface MonthCell {
  dateStr: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  dayOfWeek: number; // 0 = Sunday, 6 = Saturday
  isWeekend: boolean;
}

export function buildMonthGridSundayStart(
  year: number,
  monthIndex: number
): MonthCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startOffset = firstOfMonth.getDay(); // 0=Sunday -> 0 offset
  const gridStart = new Date(year, monthIndex, 1 - startOffset);

  const cells: MonthCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    const dayOfWeek = d.getDay();
    cells.push({
      dateStr: formatDateStr(d),
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex,
      dayOfWeek,
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    });
  }
  return cells;
}

export interface BusinessDayRangeStats {
  businessDays: number;
  totalCalendarDays: number;
  weekendDays: number;
  blockedDaysCount: number;
  skippedOtherCourseDaysCount: number;
  blockedEventsList: { date: string; title: string; category: DayEventCategory }[];
  classDates: string[];
}

export function countBusinessDaysInRange(
  startStr: string,
  endStr: string,
  dayMap: Map<string, DayMapEntry>,
  allowedWeekdays: number[] = [1, 2, 3, 4, 5],
  occupiedDates?: Set<string>
): BusinessDayRangeStats {
  if (!startStr || !endStr) {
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

  const start = parseDateStr(startStr);
  const end = parseDateStr(endStr);
  if (end < start) {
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

  let businessDays = 0;
  let totalCalendarDays = 0;
  let weekendDays = 0;
  let blockedDaysCount = 0;
  let skippedOtherCourseDaysCount = 0;
  const blockedEventsList: {
    date: string;
    title: string;
    category: DayEventCategory;
  }[] = [];
  const classDates: string[] = [];

  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 1500) {
    totalCalendarDays++;
    const dow = cursor.getDay();
    const dateKey = formatDateStr(cursor);
    const entry = dayMap.get(dateKey);
    const isWeekend = dow === 0 || dow === 6;

    if (isWeekend) {
      weekendDays++;
    } else if (entry?.isBlocked) {
      blockedDaysCount++;
      const blockingEv = entry.events.find((e) => e.blocksClasses) || entry.events[0];
      if (blockingEv) {
        blockedEventsList.push({
          date: dateKey,
          title: blockingEv.title,
          category: blockingEv.category,
        });
      }
    } else if (allowedWeekdays.includes(dow)) {
      if (occupiedDates?.has(dateKey)) {
        skippedOtherCourseDaysCount++;
      } else {
        businessDays++;
        classDates.push(dateKey);
      }
    }

    cursor.setDate(cursor.getDate() + 1);
    guard++;
  }

  return {
    businessDays,
    totalCalendarDays,
    weekendDays,
    blockedDaysCount,
    skippedOtherCourseDaysCount,
    blockedEventsList,
    classDates,
  };
}

export function findNextBusinessDay(
  fromDateStr: string,
  dayMap: Map<string, DayMapEntry>,
  allowedWeekdays: number[] = [1, 2, 3, 4, 5],
  skipDays = 0,
  occupiedDates?: Set<string>
): string {
  const cursor = parseDateStr(fromDateStr);
  let skipped = 0;
  let guard = 0;

  while (guard < 1500) {
    const dow = cursor.getDay();
    const dateKey = formatDateStr(cursor);
    const entry = dayMap.get(dateKey);
    const isValidDay =
      allowedWeekdays.includes(dow) &&
      !entry?.isBlocked &&
      !occupiedDates?.has(dateKey);

    if (isValidDay) {
      if (skipped >= skipDays) {
        return dateKey;
      }
      skipped++;
    }
    cursor.setDate(cursor.getDate() + 1);
    guard++;
  }
  return fromDateStr;
}

export function scheduleByBusinessDaysCount(
  startStr: string,
  requiredDays: number,
  dayMap: Map<string, DayMapEntry>,
  allowedWeekdays: number[] = [1, 2, 3, 4, 5],
  occupiedDates?: Set<string>
): {
  effectiveStartDate: string;
  effectiveEndDate: string;
  classDates: string[];
  skippedHolidays: { date: string; title: string; category: DayEventCategory }[];
  skippedOtherCourseDaysCount: number;
  nextSuggestedStartDate: string;
} {
  const safeDays = Math.max(1, Math.round(requiredDays));
  const cursor = parseDateStr(startStr);
  const classDates: string[] = [];
  const skippedHolidays: {
    date: string;
    title: string;
    category: DayEventCategory;
  }[] = [];
  let skippedOtherCourseDaysCount = 0;

  let guard = 0;
  let started = false;

  while (classDates.length < safeDays && guard < 1500) {
    const dow = cursor.getDay();
    const dateKey = formatDateStr(cursor);
    const entry = dayMap.get(dateKey);

    if (allowedWeekdays.includes(dow)) {
      if (entry?.isBlocked) {
        if (started) {
          const ev = entry.events.find((e) => e.blocksClasses) || entry.events[0];
          if (ev) {
            skippedHolidays.push({
              date: dateKey,
              title: ev.title,
              category: ev.category,
            });
          }
        }
      } else if (occupiedDates?.has(dateKey)) {
        skippedOtherCourseDaysCount++;
      } else {
        started = true;
        classDates.push(dateKey);
      }
    }

    cursor.setDate(cursor.getDate() + 1);
    guard++;
  }

  const effectiveStartDate = classDates[0] || startStr;
  const effectiveEndDate = classDates[classDates.length - 1] || startStr;
  const nextSuggestedStartDate = findNextBusinessDay(
    addCalendarDays(effectiveEndDate, 1),
    dayMap,
    allowedWeekdays,
    0,
    occupiedDates
  );

  return {
    effectiveStartDate,
    effectiveEndDate,
    classDates,
    skippedHolidays,
    skippedOtherCourseDaysCount,
    nextSuggestedStartDate,
  };
}

export function computeAllPeriods(
  periods: CoursePeriod[],
  dayMap: Map<string, DayMapEntry>
): ComputedCoursePeriod[] {
  const results: ComputedCoursePeriod[] = [];
  const occupiedDates = new Set<string>();

  for (let i = 0; i < periods.length; i++) {
    const period = periods[i];
    const allowed =
      period.allowedWeekdays.length > 0 ? period.allowedWeekdays : [1, 2, 3, 4, 5];
    const dailyHours = Math.max(0.5, period.dailyHours || 3);
    const respectOthers = period.avoidOtherCourses !== false;
    const collisionSet = respectOthers ? occupiedDates : undefined;

    let anchorStart = period.startDate;
    if (i > 0 && period.chainFromPrevious) {
      const prev = results[i - 1];
      const dayAfterPrev = addCalendarDays(prev.effectiveEndDate, 1);
      anchorStart = findNextBusinessDay(
        dayAfterPrev,
        dayMap,
        allowed,
        Math.max(0, period.gapBusinessDays || 0),
        collisionSet
      );
    }

    if (period.mode === "by_hours") {
      const targetHours = Math.max(dailyHours, period.totalTargetHours || dailyHours);
      const neededDays = Math.ceil(targetHours / dailyHours);
      const scheduled = scheduleByBusinessDaysCount(
        anchorStart,
        neededDays,
        dayMap,
        allowed,
        collisionSet
      );

      scheduled.classDates.forEach((d) => occupiedDates.add(d));

      results.push({
        ...period,
        effectiveStartDate: scheduled.effectiveStartDate,
        effectiveEndDate: scheduled.effectiveEndDate,
        businessDaysCount: scheduled.classDates.length,
        totalHoursScheduled: Number((scheduled.classDates.length * dailyHours).toFixed(1)),
        skippedHolidaysCount: scheduled.skippedHolidays.length,
        skippedOtherCourseDaysCount: scheduled.skippedOtherCourseDaysCount,
        skippedHolidays: scheduled.skippedHolidays,
        classDates: scheduled.classDates,
        nextSuggestedStartDate: scheduled.nextSuggestedStartDate,
      });
    } else {
      const endDate =
        period.fixedEndDate && period.fixedEndDate >= anchorStart
          ? period.fixedEndDate
          : anchorStart;
      const stats = countBusinessDaysInRange(
        anchorStart,
        endDate,
        dayMap,
        allowed,
        collisionSet
      );
      const effectiveStartDate = stats.classDates[0] || anchorStart;
      const effectiveEndDate =
        stats.classDates[stats.classDates.length - 1] || endDate;
      const nextSuggestedStartDate = findNextBusinessDay(
        addCalendarDays(effectiveEndDate, 1),
        dayMap,
        allowed,
        0,
        collisionSet
      );

      stats.classDates.forEach((d) => occupiedDates.add(d));

      results.push({
        ...period,
        effectiveStartDate,
        effectiveEndDate,
        businessDaysCount: stats.businessDays,
        totalHoursScheduled: Number((stats.businessDays * dailyHours).toFixed(1)),
        skippedHolidaysCount: stats.blockedEventsList.length,
        skippedOtherCourseDaysCount: stats.skippedOtherCourseDaysCount,
        skippedHolidays: stats.blockedEventsList,
        classDates: stats.classDates,
        nextSuggestedStartDate,
      });
    }
  }

  return results;
}

export function downloadSpreadsheetTemplate() {
  const rows = [
    {
      Fecha: "2027-03-01",
      FechaFin: "",
      Motivo: "Inicio de Ciclo Lectivo",
      Categoria: "inicio_fin",
      BloqueaClases: "NO",
    },
    {
      Fecha: "2027-03-24",
      FechaFin: "",
      Motivo: "Día Nacional de la Memoria",
      Categoria: "feriado",
      BloqueaClases: "SI",
    },
    {
      Fecha: "2027-04-02",
      FechaFin: "",
      Motivo: "Día del Veterano y Malvinas",
      Categoria: "feriado",
      BloqueaClases: "SI",
    },
    {
      Fecha: "2027-05-25",
      FechaFin: "",
      Motivo: "Día de la Revolución de Mayo",
      Categoria: "feriado",
      BloqueaClases: "SI",
    },
    {
      Fecha: "2027-07-12",
      FechaFin: "2027-07-23",
      Motivo: "Receso Invernal",
      Categoria: "receso",
      BloqueaClases: "SI",
    },
    {
      Fecha: "2027-08-17",
      FechaFin: "",
      Motivo: "Paso a la Inmortalidad del Gral. San Martín",
      Categoria: "feriado",
      BloqueaClases: "SI",
    },
  ];

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "CalendarioEscolar");
  XLSX.writeFile(wb, "plantilla_calendario_escolar.xlsx");
}

export function exportToICS(
  calendarName: string,
  events: CalendarEvent[],
  periods: ComputedCoursePeriod[]
) {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CicloHabil//Calendario Escolar//ES",
    `X-WR-CALNAME:${calendarName}`,
  ];

  const toIcsDate = (str: string) => str.replace(/-/g, "");

  for (const ev of events) {
    const dtStart = toIcsDate(ev.date);
    const dtEnd = toIcsDate(addCalendarDays(ev.endDate || ev.date, 1));
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:ev-${ev.id}@ciclohabil`);
    lines.push(`DTSTART;VALUE=DATE:${dtStart}`);
    lines.push(`DTEND;VALUE=DATE:${dtEnd}`);
    lines.push(`SUMMARY:${ev.title} (${CATEGORY_LABELS[ev.category]})`);
    lines.push("END:VEVENT");
  }

  for (const p of periods) {
    const dtStart = toIcsDate(p.effectiveStartDate);
    const dtEnd = toIcsDate(addCalendarDays(p.effectiveEndDate, 1));
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:period-${p.id}@ciclohabil`);
    lines.push(`DTSTART;VALUE=DATE:${dtStart}`);
    lines.push(`DTEND;VALUE=DATE:${dtEnd}`);
    lines.push(
      `SUMMARY:Cursado: ${p.name} (${p.businessDaysCount} días hábiles · ${p.totalHoursScheduled} hs)`
    );
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "calendario_escolar.ics";
  a.click();
  URL.revokeObjectURL(url);
}

export function generateAndroidGlanceCode(
  events: CalendarEvent[],
  periods: ComputedCoursePeriod[]
): string {
  const blockedDates: string[] = [];
  for (const ev of events) {
    if (!ev.blocksClasses) continue;
    const start = parseDateStr(ev.date);
    const end = ev.endDate ? parseDateStr(ev.endDate) : start;
    const cur = new Date(start);
    let g = 0;
    while (cur <= end && g < 366) {
      blockedDates.push(`"${formatDateStr(cur)}"`);
      cur.setDate(cur.getDate() + 1);
      g++;
    }
  }

  const periodPairs = periods
    .map(
      (p) =>
        `    CourseRange("${p.name.replace(/"/g, '\\"')}", "${p.effectiveStartDate}", "${p.effectiveEndDate}", "${PERIOD_COLOR_MAP[p.color].hex}")`
    )
    .join(",\n");

  return `// SchoolCalendarWidget.kt — Jetpack Glance Widget (Android)
// Comienzo de semana: Domingo | Foco: Lunes a Viernes | Deslizable por mes
package app.ciclohabil.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.glance.*
import androidx.glance.action.ActionParameters
import androidx.glance.action.clickable
import androidx.glance.appwidget.*
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.state.updateAppWidgetState
import androidx.glance.layout.*
import androidx.glance.text.*
import androidx.glance.unit.ColorProvider
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.TextStyle
import java.util.Locale

data class CourseRange(val name: String, val start: String, val end: String, val hex: String)

object SchoolCalendarData {
    val blockedDates = setOf(
        ${blockedDates.slice(0, 60).join(", ")}
    )
    val periods = listOf(
${periodPairs || '    // Sin períodos cargados'}
    )
}

class SchoolCalendarWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val prefs = currentState<androidx.datastore.preferences.core.Preferences>()
            val monthOffset = prefs[intPreferencesKey("month_offset")] ?: 0
            val targetMonth = YearMonth.now().plusMonths(monthOffset.toLong())
            CalendarWidgetContent(targetMonth)
        }
    }
}

@Composable
private fun CalendarWidgetContent(month: YearMonth) {
    val locale = Locale("es", "AR")
    val headers = listOf("D", "L", "M", "M", "J", "V", "S") // Comienza en Domingo
    val firstDay = month.atDay(1)
    val startOffset = firstDay.dayOfWeek.value % 7 // Domingo = 0

    Column(
        modifier = GlanceModifier.fillMaxSize().background(Color.White).padding(12.dp)
    ) {
        Row(
            modifier = GlanceModifier.fillMaxWidth().padding(bottom = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = month.month.getDisplayName(TextStyle.FULL, locale).replaceFirstChar { it.uppercase() } + " " + month.year,
                style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold)
            )
            Spacer(GlanceModifier.defaultWeight())
            Text("<", modifier = GlanceModifier.padding(horizontal = 8.dp).clickable(actionRunCallback<PrevMonthAction>()))
            Text(">", modifier = GlanceModifier.padding(horizontal = 8.dp).clickable(actionRunCallback<NextMonthAction>()))
        }

        Row(modifier = GlanceModifier.fillMaxWidth()) {
            headers.forEachIndexed { idx, label ->
                val isWeekend = idx == 0 || idx == 6
                Box(modifier = GlanceModifier.defaultWeight(), contentAlignment = Alignment.Center) {
                    Text(
                        text = label,
                        style = TextStyle(
                            fontSize = 11.sp,
                            color = ColorProvider(if (isWeekend) Color(0xFF94A3B8) else Color(0xFF0F172A))
                        )
                    )
                }
            }
        }

        val totalDays = month.lengthOfMonth()
        for (week in 0 until 6) {
            Row(modifier = GlanceModifier.fillMaxWidth().defaultWeight()) {
                for (dow in 0 until 7) {
                    val dayNum = week * 7 + dow - startOffset + 1
                    Box(modifier = GlanceModifier.defaultWeight(), contentAlignment = Alignment.Center) {
                        if (dayNum in 1..totalDays) {
                            val date = month.atDay(dayNum)
                            val iso = date.toString()
                            val isWeekend = date.dayOfWeek == DayOfWeek.SUNDAY || date.dayOfWeek == DayOfWeek.SATURDAY
                            val isHoliday = SchoolCalendarData.blockedDates.contains(iso)
                            val dimmed = isWeekend || isHoliday
                            Text(
                                text = dayNum.toString(),
                                style = TextStyle(
                                    fontSize = 12.sp,
                                    fontWeight = if (dimmed) FontWeight.Normal else FontWeight.Medium,
                                    color = ColorProvider(if (dimmed) Color(0x55475569) else Color(0xFF0F172A))
                                )
                            )
                        }
                    }
                }
            }
        }
    }
}

class NextMonthAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        updateAppWidgetState(context, glanceId) { prefs ->
            val key = intPreferencesKey("month_offset")
            prefs[key] = (prefs[key] ?: 0) + 1
        }
        SchoolCalendarWidget().update(context, glanceId)
    }
}

class PrevMonthAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        updateAppWidgetState(context, glanceId) { prefs ->
            val key = intPreferencesKey("month_offset")
            prefs[key] = (prefs[key] ?: 0) - 1
        }
        SchoolCalendarWidget().update(context, glanceId)
    }
}`;
}
