package app.ciclohabil.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.action.ActionParameters
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.state.updateAppWidgetState
import androidx.glance.background
import androidx.glance.currentState
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import app.ciclohabil.MainActivity
import app.ciclohabil.data.CalendarRepository
import app.ciclohabil.data.ComputedCoursePeriod
import app.ciclohabil.data.WidgetTheme
import app.ciclohabil.domain.CalendarMath
import app.ciclohabil.domain.DayMapEntry
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.YearMonth

class SchoolCalendarWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = SchoolCalendarWidget()
}

class SchoolCalendarWidget : GlanceAppWidget() {

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val repo = CalendarRepository(context)
        val events = repo.loadEvents()
        val periods = repo.loadPeriods()
        val settings = repo.loadSettings()
        val dayMap = CalendarMath.buildBlockedDatesMap(events)
        val computedPeriods = CalendarMath.computeAllPeriods(periods, events)

        provideContent {
            val prefs = currentState<Preferences>()
            val monthOffset = prefs[MONTH_OFFSET_KEY] ?: 0
            val targetMonth = YearMonth.now().plusMonths(monthOffset.toLong())

            CalendarWidgetContent(
                month = targetMonth,
                theme = settings.widgetTheme,
                dayMap = dayMap,
                computedPeriods = computedPeriods
            )
        }
    }

    companion object {
        val MONTH_OFFSET_KEY = intPreferencesKey("month_offset")
    }
}

@Composable
private fun CalendarWidgetContent(
    month: YearMonth,
    theme: WidgetTheme,
    dayMap: Map<String, DayMapEntry>,
    computedPeriods: List<ComputedCoursePeriod>
) {
    val bgColor = when (theme) {
        WidgetTheme.LIGHT -> Color(0xFFFFFFFF)
        WidgetTheme.DARK -> Color(0xFF0F172A)
        WidgetTheme.COBALT -> Color(0xFF1E3A8A)
    }
    val primaryText = when (theme) {
        WidgetTheme.LIGHT -> Color(0xFF0F172A)
        WidgetTheme.DARK, WidgetTheme.COBALT -> Color(0xFFF8FAFC)
    }
    val dimmedText = when (theme) {
        WidgetTheme.LIGHT -> Color(0x55475569)
        WidgetTheme.DARK -> Color(0x5594A3B8)
        WidgetTheme.COBALT -> Color(0x66BFDBFE)
    }
    val headerWeekendColor = when (theme) {
        WidgetTheme.LIGHT -> Color(0xFF94A3B8)
        WidgetTheme.DARK -> Color(0xFF64748B)
        WidgetTheme.COBALT -> Color(0xFF93C5FD)
    }
    val navBg = when (theme) {
        WidgetTheme.LIGHT -> Color(0xFFF1F5F9)
        WidgetTheme.DARK -> Color(0xFF1E293B)
        WidgetTheme.COBALT -> Color(0xFF1D4ED8)
    }

    val today = LocalDate.now()
    val monthTitle = "${CalendarMath.MONTH_NAMES_ES[month.monthValue - 1]} ${month.year}"
    val firstDay = month.atDay(1)
    val startOffset = CalendarMath.sundayFirstDayIndex(firstDay) // Domingo = 0
    val totalDays = month.lengthOfMonth()

    Column(
        modifier = GlanceModifier
            .fillMaxSize()
            .background(bgColor)
            .cornerRadius(16.dp)
            .padding(10.dp)
    ) {
        // Barra superior: título + botones mes anterior / siguiente
        Row(
            modifier = GlanceModifier.fillMaxWidth().padding(bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = monthTitle,
                modifier = GlanceModifier
                    .clickable(actionStartActivity<MainActivity>())
                    .padding(end = 6.dp),
                style = TextStyle(
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = ColorProvider(primaryText)
                )
            )
            Spacer(GlanceModifier.defaultWeight())
            Box(
                modifier = GlanceModifier
                    .background(navBg)
                    .cornerRadius(8.dp)
                    .clickable(actionRunCallback<ResetMonthAction>())
                    .padding(horizontal = 7.dp, vertical = 3.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "Hoy",
                    style = TextStyle(fontSize = 11.sp, color = ColorProvider(primaryText))
                )
            }
            Spacer(GlanceModifier.size(4.dp))
            Box(
                modifier = GlanceModifier
                    .background(navBg)
                    .cornerRadius(8.dp)
                    .clickable(actionRunCallback<PrevMonthAction>())
                    .padding(horizontal = 9.dp, vertical = 3.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "<",
                    style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = ColorProvider(primaryText))
                )
            }
            Spacer(GlanceModifier.size(4.dp))
            Box(
                modifier = GlanceModifier
                    .background(navBg)
                    .cornerRadius(8.dp)
                    .clickable(actionRunCallback<NextMonthAction>())
                    .padding(horizontal = 9.dp, vertical = 3.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = ">",
                    style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = ColorProvider(primaryText))
                )
            }
        }

        // Encabezados Domingo -> Sábado
        Row(modifier = GlanceModifier.fillMaxWidth().padding(bottom = 3.dp)) {
            CalendarMath.WEEKDAY_HEADERS_SINGLE.forEachIndexed { idx, label ->
                val isWeekend = idx == 0 || idx == 6
                Box(
                    modifier = GlanceModifier.defaultWeight(),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = label,
                        style = TextStyle(
                            fontSize = 11.sp,
                            fontWeight = if (isWeekend) FontWeight.Normal else FontWeight.Bold,
                            color = ColorProvider(if (isWeekend) headerWeekendColor else primaryText)
                        )
                    )
                }
            }
        }

        // Grilla de 6 semanas
        for (week in 0 until 6) {
            Row(
                modifier = GlanceModifier.fillMaxWidth().defaultWeight(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                for (dow in 0 until 7) {
                    val dayNum = week * 7 + dow - startOffset + 1
                    Box(
                        modifier = GlanceModifier
                            .defaultWeight()
                            .clickable(actionStartActivity<MainActivity>()),
                        contentAlignment = Alignment.Center
                    ) {
                        if (dayNum in 1..totalDays) {
                            val date = month.atDay(dayNum)
                            val iso = CalendarMath.formatIso(date)
                            val isWeekend = date.dayOfWeek == DayOfWeek.SUNDAY || date.dayOfWeek == DayOfWeek.SATURDAY
                            val isBlocked = dayMap[iso]?.isBlocked == true
                            val dimmed = isWeekend || isBlocked
                            val isToday = date == today
                            val activePeriod = if (!dimmed) {
                                computedPeriods.firstOrNull { it.classDates.contains(iso) }
                            } else null

                            val cellBg = when {
                                isToday -> Color(0xFF2563EB)
                                activePeriod != null -> activePeriod.period.color.composeColor.copy(alpha = 0.22f)
                                else -> Color.Transparent
                            }
                            val textColor = when {
                                isToday -> Color.White
                                dimmed -> dimmedText
                                else -> primaryText
                            }

                            Box(
                                modifier = GlanceModifier
                                    .size(26.dp)
                                    .background(cellBg)
                                    .cornerRadius(8.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = dayNum.toString(),
                                    style = TextStyle(
                                        fontSize = 12.sp,
                                        fontWeight = if (isToday || (!dimmed && activePeriod != null)) FontWeight.Bold else FontWeight.Medium,
                                        color = ColorProvider(textColor)
                                    )
                                )
                            }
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
            prefs[SchoolCalendarWidget.MONTH_OFFSET_KEY] = (prefs[SchoolCalendarWidget.MONTH_OFFSET_KEY] ?: 0) + 1
        }
        SchoolCalendarWidget().update(context, glanceId)
    }
}

class PrevMonthAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        updateAppWidgetState(context, glanceId) { prefs ->
            prefs[SchoolCalendarWidget.MONTH_OFFSET_KEY] = (prefs[SchoolCalendarWidget.MONTH_OFFSET_KEY] ?: 0) - 1
        }
        SchoolCalendarWidget().update(context, glanceId)
    }
}

class ResetMonthAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        updateAppWidgetState(context, glanceId) { prefs ->
            prefs[SchoolCalendarWidget.MONTH_OFFSET_KEY] = 0
        }
        SchoolCalendarWidget().update(context, glanceId)
    }
}
