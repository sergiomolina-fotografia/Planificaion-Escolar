package app.ciclohabil.domain

import app.ciclohabil.data.CalendarEvent
import app.ciclohabil.data.ComputedCoursePeriod
import app.ciclohabil.data.CoursePeriod
import app.ciclohabil.data.PeriodPlanMode
import app.ciclohabil.data.SkippedHoliday
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.roundToInt

data class DayMapEntry(
    val events: List<CalendarEvent> = emptyList(),
    val isBlocked: Boolean = false
)

data class RangeCountStats(
    val totalCalendarDays: Int,
    val businessDays: Int,
    val weekendDays: Int,
    val blockedWeekdayCount: Int,
    val blockedEvents: List<SkippedHoliday>,
    val classDates: Set<String>
)

object CalendarMath {

    val WEEKDAY_HEADERS_SINGLE = listOf("D", "L", "M", "M", "J", "V", "S")
    val WEEKDAY_HEADERS_SHORT = listOf("Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb")
    val MONTH_NAMES_ES = listOf(
        "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
        "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
    )
    private val MONTH_SHORT_ES = listOf(
        "Ene", "Feb", "Mar", "Abr", "May", "Jun",
        "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"
    )
    private val ISO_FMT = DateTimeFormatter.ISO_LOCAL_DATE
    private val DMY_DASH_FMT = DateTimeFormatter.ofPattern("dd-MM-yyyy")
    private val DMY_SLASH_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy")

    fun parseDate(str: String?): LocalDate? {
        if (str.isNullOrBlank()) return null
        val trimmed = str.trim()
        for (fmt in listOf(ISO_FMT, DMY_DASH_FMT, DMY_SLASH_FMT)) {
            try {
                return LocalDate.parse(trimmed, fmt)
            } catch (_: Exception) {
                // try next format
            }
        }
        return null
    }

    fun formatIso(date: LocalDate): String = date.format(ISO_FMT)

    fun formatDdMmYyyy(date: LocalDate): String = date.format(DMY_DASH_FMT)

    fun formatDdMmYyyy(dateStr: String?): String {
        val d = parseDate(dateStr) ?: return "—"
        return d.format(DMY_DASH_FMT)
    }

    fun formatDisplay(dateStr: String?): String {
        val d = parseDate(dateStr) ?: return "—"
        return "%02d %s %d".format(Locale.US, d.dayOfMonth, MONTH_SHORT_ES[d.monthValue - 1], d.year)
    }

    /** Domingo = 0, Lunes = 1 ... Sábado = 6 */
    fun sundayFirstDayIndex(date: LocalDate): Int = date.dayOfWeek.value % 7

    fun buildBlockedDatesMap(events: List<CalendarEvent>): Map<String, DayMapEntry> {
        val map = mutableMapOf<String, DayMapEntry>()
        for (ev in events) {
            val start = parseDate(ev.date) ?: continue
            val parsedEnd = parseDate(ev.endDate)
            val safeEnd = if (parsedEnd != null && !parsedEnd.isBefore(start)) parsedEnd else start
            var cursor = start
            var guard = 0
            while (!cursor.isAfter(safeEnd) && guard < 366) {
                val key = formatIso(cursor)
                val cur = map[key] ?: DayMapEntry()
                map[key] = cur.copy(
                    events = cur.events + ev,
                    isBlocked = cur.isBlocked || ev.blocksClasses
                )
                cursor = cursor.plusDays(1)
                guard++
            }
        }
        return map
    }

    fun isBusinessDay(
        date: LocalDate,
        dayMap: Map<String, DayMapEntry>,
        allowedWeekdays: Set<Int> = setOf(1, 2, 3, 4, 5),
        occupiedDates: Set<String> = emptySet()
    ): Boolean {
        val dow = sundayFirstDayIndex(date)
        if (!allowedWeekdays.contains(dow)) return false
        val iso = formatIso(date)
        if (occupiedDates.contains(iso)) return false
        val entry = dayMap[iso]
        return entry == null || !entry.isBlocked
    }

    fun findNextBusinessDay(
        fromDate: LocalDate,
        dayMap: Map<String, DayMapEntry>,
        allowedWeekdays: Set<Int>,
        skipBusinessDays: Int = 0,
        occupiedDates: Set<String> = emptySet()
    ): LocalDate {
        var cursor = fromDate
        var skipped = 0
        var guard = 0
        while (guard < 1000) {
            if (isBusinessDay(cursor, dayMap, allowedWeekdays, occupiedDates)) {
                if (skipped >= skipBusinessDays) return cursor
                skipped++
            }
            cursor = cursor.plusDays(1)
            guard++
        }
        return fromDate
    }

    fun countBusinessDaysInRange(
        startDate: LocalDate,
        endDate: LocalDate,
        dayMap: Map<String, DayMapEntry>,
        allowedWeekdays: Set<Int> = setOf(1, 2, 3, 4, 5),
        occupiedDates: Set<String> = emptySet()
    ): RangeCountStats {
        if (endDate.isBefore(startDate)) {
            return RangeCountStats(0, 0, 0, 0, emptyList(), emptySet())
        }
        var total = 0
        var business = 0
        var weekends = 0
        var blockedWeekdays = 0
        val skipped = mutableListOf<SkippedHoliday>()
        val classDates = linkedSetOf<String>()

        var cursor = startDate
        var guard = 0
        while (!cursor.isAfter(endDate) && guard < 2000) {
            total++
            val dow = sundayFirstDayIndex(cursor)
            val iso = formatIso(cursor)
            val entry = dayMap[iso]

            if (cursor.dayOfWeek == DayOfWeek.SATURDAY || cursor.dayOfWeek == DayOfWeek.SUNDAY) {
                weekends++
            } else if (allowedWeekdays.contains(dow)) {
                if (entry != null && entry.isBlocked) {
                    blockedWeekdays++
                    entry.events.filter { it.blocksClasses }.forEach { ev ->
                        skipped.add(SkippedHoliday(iso, ev.title, ev.category))
                    }
                } else if (!occupiedDates.contains(iso)) {
                    business++
                    classDates.add(iso)
                }
            }
            cursor = cursor.plusDays(1)
            guard++
        }

        return RangeCountStats(
            totalCalendarDays = total,
            businessDays = business,
            weekendDays = weekends,
            blockedWeekdayCount = blockedWeekdays,
            blockedEvents = skipped,
            classDates = classDates
        )
    }

    fun computeAllPeriods(
        periods: List<CoursePeriod>,
        events: List<CalendarEvent>
    ): List<ComputedCoursePeriod> {
        val dayMap = buildBlockedDatesMap(events)
        val results = mutableListOf<ComputedCoursePeriod>()
        val occupiedDates = linkedSetOf<String>()

        periods.forEachIndexed { index, period ->
            val allowed = period.allowedWeekdays.toSet().ifEmpty { setOf(1, 2, 3, 4, 5) }
            val dailyHours = max(0.5, period.dailyHours)
            val collisionSet = if (period.avoidOtherCourses) occupiedDates else emptySet()

            var anchorStart = parseDate(period.startDate) ?: LocalDate.now()
            if (period.chainFromPrevious && index > 0) {
                val prevEnd = parseDate(results[index - 1].effectiveEndDate) ?: anchorStart
                anchorStart = findNextBusinessDay(
                    fromDate = prevEnd.plusDays(1),
                    dayMap = dayMap,
                    allowedWeekdays = allowed,
                    skipBusinessDays = max(0, period.gapBusinessDays),
                    occupiedDates = collisionSet
                )
            }

            if (period.mode == PeriodPlanMode.BY_HOURS) {
                val targetHours = max(dailyHours, period.totalTargetHours)
                val neededDays = ceil(targetHours / dailyHours).toInt().coerceAtLeast(1)

                val classDates = linkedSetOf<String>()
                val skipped = mutableListOf<SkippedHoliday>()
                var skippedOtherCourses = 0
                var cursor = anchorStart
                var guard = 0
                while (classDates.size < neededDays && guard < 1800) {
                    val dow = sundayFirstDayIndex(cursor)
                    val iso = formatIso(cursor)
                    val entry = dayMap[iso]
                    if (allowed.contains(dow)) {
                        if (entry != null && entry.isBlocked) {
                            entry.events.filter { it.blocksClasses }.forEach { ev ->
                                skipped.add(SkippedHoliday(iso, ev.title, ev.category))
                            }
                        } else if (collisionSet.contains(iso)) {
                            skippedOtherCourses++
                        } else {
                            classDates.add(iso)
                        }
                    }
                    cursor = cursor.plusDays(1)
                    guard++
                }

                occupiedDates.addAll(classDates)

                val effStart = classDates.firstOrNull() ?: formatIso(anchorStart)
                val effEnd = classDates.lastOrNull() ?: formatIso(anchorStart)
                val endLocal = parseDate(effEnd) ?: anchorStart
                val nextStart = findNextBusinessDay(endLocal.plusDays(1), dayMap, allowed, 0, collisionSet)
                val scheduledHours = ((classDates.size * dailyHours) * 10.0).roundToInt() / 10.0

                results.add(
                    ComputedCoursePeriod(
                        period = period,
                        effectiveStartDate = effStart,
                        effectiveEndDate = effEnd,
                        businessDaysCount = classDates.size,
                        totalHoursScheduled = scheduledHours,
                        skippedHolidays = skipped,
                        skippedOtherCourseDaysCount = skippedOtherCourses,
                        classDates = classDates,
                        nextSuggestedStartDate = formatIso(nextStart)
                    )
                )
            } else {
                val parsedEnd = parseDate(period.fixedEndDate)
                val safeEnd = if (parsedEnd != null && !parsedEnd.isBefore(anchorStart)) parsedEnd else anchorStart
                val stats = countBusinessDaysInRange(anchorStart, safeEnd, dayMap, allowed, collisionSet)
                occupiedDates.addAll(stats.classDates)

                val effStart = stats.classDates.firstOrNull() ?: formatIso(anchorStart)
                val effEnd = stats.classDates.lastOrNull() ?: formatIso(safeEnd)
                val endLocal = parseDate(effEnd) ?: safeEnd
                val nextStart = findNextBusinessDay(endLocal.plusDays(1), dayMap, allowed, 0, collisionSet)
                val scheduledHours = ((stats.businessDays * dailyHours) * 10.0).roundToInt() / 10.0

                results.add(
                    ComputedCoursePeriod(
                        period = period,
                        effectiveStartDate = effStart,
                        effectiveEndDate = effEnd,
                        businessDaysCount = stats.businessDays,
                        totalHoursScheduled = scheduledHours,
                        skippedHolidays = stats.blockedEvents,
                        skippedOtherCourseDaysCount = 0,
                        classDates = stats.classDates,
                        nextSuggestedStartDate = formatIso(nextStart)
                    )
                )
            }
        }
        return results
    }
}
