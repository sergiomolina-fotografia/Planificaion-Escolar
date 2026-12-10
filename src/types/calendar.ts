export type DayEventCategory =
  | "feriado"
  | "receso"
  | "jornada"
  | "examen"
  | "inicio_fin";

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD inclusive
  title: string;
  category: DayEventCategory;
  blocksClasses: boolean;
}

export type PeriodColorKey =
  | "cobalt"
  | "emerald"
  | "amber"
  | "rose"
  | "violet"
  | "teal";

export type PeriodPlanMode = "by_hours" | "by_dates";

export interface CoursePeriod {
  id: string;
  name: string;
  color: PeriodColorKey;
  mode: PeriodPlanMode;
  startDate: string; // YYYY-MM-DD
  chainFromPrevious: boolean;
  gapBusinessDays: number; // Extra working days pause after previous period
  dailyHours: number; // e.g. 3 hours per class day
  totalTargetHours: number; // e.g. 90 hours total
  fixedEndDate?: string; // Used when mode === 'by_dates'
  allowedWeekdays: number[]; // 0=Dom..6=Sáb, default [1,2,3,4,5]
  avoidOtherCourses?: boolean; // Skip dates already assigned to other courses
  notes?: string;
}

export interface ComputedCoursePeriod extends CoursePeriod {
  effectiveStartDate: string;
  effectiveEndDate: string;
  businessDaysCount: number;
  totalHoursScheduled: number;
  skippedHolidaysCount: number;
  skippedOtherCourseDaysCount: number;
  skippedHolidays: { date: string; title: string; category: DayEventCategory }[];
  classDates: string[];
  nextSuggestedStartDate: string;
}

export interface WidgetSettings {
  theme: "light" | "dark" | "cobalt";
  showCourseBands: boolean;
  showHolidayLabels: boolean;
  dimIntensity: "medium" | "high";
}

export interface ParsedCalendarResponse {
  calendarName: string;
  year: number;
  events: Array<{
    date: string;
    endDate?: string;
    title: string;
    category: DayEventCategory;
  }>;
  suggestedPeriods?: Array<{
    name: string;
    startDate: string;
    endDate?: string;
  }>;
}
