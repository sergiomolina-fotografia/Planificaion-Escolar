package app.ciclohabil.data

import androidx.compose.ui.graphics.Color

enum class DayEventCategory(val key: String, val label: String) {
    FERIADO("feriado", "Feriado"),
    RECESO("receso", "Receso"),
    JORNADA("jornada", "Jornada / Asueto"),
    EXAMEN("examen", "Mesas de examen"),
    INICIO_FIN("inicio_fin", "Inicio / Cierre");

    companion object {
        fun fromKey(key: String?): DayEventCategory =
            entries.firstOrNull { it.key.equals(key?.trim(), ignoreCase = true) } ?: FERIADO
    }
}

data class CalendarEvent(
    val id: String,
    val date: String, // YYYY-MM-DD
    val endDate: String? = null, // YYYY-MM-DD inclusive
    val title: String,
    val category: DayEventCategory,
    val blocksClasses: Boolean = true
)

enum class PeriodColorKey(val key: String, val label: String, val colorLong: Long) {
    COBALT("cobalt", "Azul", 0xFF2563EB),
    EMERALD("emerald", "Verde", 0xFF059669),
    AMBER("amber", "Ámbar", 0xFFD97706),
    ROSE("rose", "Coral", 0xFFE11D48),
    VIOLET("violet", "Índigo", 0xFF4F46E5),
    TEAL("teal", "Turquesa", 0xFF0D9488);

    val composeColor: Color get() = Color(colorLong)

    companion object {
        fun fromKey(key: String?): PeriodColorKey =
            entries.firstOrNull { it.key.equals(key?.trim(), ignoreCase = true) } ?: COBALT
    }
}

enum class PeriodPlanMode(val key: String, val label: String) {
    BY_HOURS("by_hours", "Por horas totales"),
    BY_DATES("by_dates", "Por rango de fechas");

    companion object {
        fun fromKey(key: String?): PeriodPlanMode =
            entries.firstOrNull { it.key.equals(key?.trim(), ignoreCase = true) } ?: BY_HOURS
    }
}

data class CoursePeriod(
    val id: String,
    val name: String,
    val color: PeriodColorKey = PeriodColorKey.COBALT,
    val mode: PeriodPlanMode = PeriodPlanMode.BY_HOURS,
    val startDate: String, // YYYY-MM-DD
    val chainFromPrevious: Boolean = false,
    val gapBusinessDays: Int = 0,
    val dailyHours: Double = 3.0,
    val totalTargetHours: Double = 90.0,
    val fixedEndDate: String? = null,
    // 0=Dom, 1=Lun, 2=Mar, 3=Mié, 4=Jue, 5=Vie, 6=Sáb
    val allowedWeekdays: List<Int> = listOf(1, 2, 3, 4, 5),
    val avoidOtherCourses: Boolean = true,
    val notes: String = ""
)

data class SkippedHoliday(
    val date: String,
    val title: String,
    val category: DayEventCategory
)

data class ComputedCoursePeriod(
    val period: CoursePeriod,
    val effectiveStartDate: String,
    val effectiveEndDate: String,
    val businessDaysCount: Int,
    val totalHoursScheduled: Double,
    val skippedHolidays: List<SkippedHoliday>,
    val skippedOtherCourseDaysCount: Int = 0,
    val classDates: Set<String>,
    val nextSuggestedStartDate: String
)

enum class WidgetTheme(val key: String, val label: String) {
    LIGHT("light", "Claro"),
    DARK("dark", "Oscuro"),
    COBALT("cobalt", "Azul");

    companion object {
        fun fromKey(key: String?): WidgetTheme =
            entries.firstOrNull { it.key.equals(key?.trim(), ignoreCase = true) } ?: LIGHT
    }
}

data class AppSettings(
    val calendarName: String = "Calendario Escolar 2026–2027",
    val widgetTheme: WidgetTheme = WidgetTheme.LIGHT,
    val geminiApiKey: String = "",
    val backendUrl: String = ""
)
