package app.ciclohabil.data

import android.content.Context
import androidx.glance.appwidget.updateAll
import app.ciclohabil.widget.SchoolCalendarWidget
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

class CalendarRepository(private val context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun loadEvents(): List<CalendarEvent> {
        val raw = prefs.getString(KEY_EVENTS, null) ?: return DefaultCalendarData.defaultEvents
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        CalendarEvent(
                            id = o.optString("id", "ev-$i"),
                            date = o.getString("date"),
                            endDate = o.optString("endDate").takeIf { it.isNotBlank() && it != "null" },
                            title = o.getString("title"),
                            category = DayEventCategory.fromKey(o.optString("category")),
                            blocksClasses = o.optBoolean("blocksClasses", true)
                        )
                    )
                }
            }
        } catch (_: Exception) {
            DefaultCalendarData.defaultEvents
        }
    }

    suspend fun saveEvents(events: List<CalendarEvent>) {
        withContext(Dispatchers.IO) {
            val arr = JSONArray()
            events.forEach { ev ->
                arr.put(JSONObject().apply {
                    put("id", ev.id)
                    put("date", ev.date)
                    put("endDate", ev.endDate ?: JSONObject.NULL)
                    put("title", ev.title)
                    put("category", ev.category.key)
                    put("blocksClasses", ev.blocksClasses)
                })
            }
            prefs.edit().putString(KEY_EVENTS, arr.toString()).apply()
        }
        refreshWidget()
    }

    fun loadPeriods(): List<CoursePeriod> {
        val raw = prefs.getString(KEY_PERIODS, null) ?: return DefaultCalendarData.defaultPeriods
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    val weekdaysArr = o.optJSONArray("allowedWeekdays")
                    val weekdays = if (weekdaysArr != null && weekdaysArr.length() > 0) {
                        List(weekdaysArr.length()) { idx -> weekdaysArr.getInt(idx) }
                    } else {
                        listOf(1, 2, 3, 4, 5)
                    }
                    add(
                        CoursePeriod(
                            id = o.optString("id", "per-$i"),
                            name = o.getString("name"),
                            color = PeriodColorKey.fromKey(o.optString("color")),
                            mode = PeriodPlanMode.fromKey(o.optString("mode")),
                            startDate = o.getString("startDate"),
                            chainFromPrevious = o.optBoolean("chainFromPrevious", false),
                            gapBusinessDays = o.optInt("gapBusinessDays", 0),
                            dailyHours = o.optDouble("dailyHours", 3.0),
                            totalTargetHours = o.optDouble("totalTargetHours", 90.0),
                            fixedEndDate = o.optString("fixedEndDate").takeIf { it.isNotBlank() && it != "null" },
                            allowedWeekdays = weekdays,
                            avoidOtherCourses = o.optBoolean("avoidOtherCourses", true),
                            notes = o.optString("notes", "")
                        )
                    )
                }
            }
        } catch (_: Exception) {
            DefaultCalendarData.defaultPeriods
        }
    }

    suspend fun savePeriods(periods: List<CoursePeriod>) {
        withContext(Dispatchers.IO) {
            val arr = JSONArray()
            periods.forEach { p ->
                arr.put(JSONObject().apply {
                    put("id", p.id)
                    put("name", p.name)
                    put("color", p.color.key)
                    put("mode", p.mode.key)
                    put("startDate", p.startDate)
                    put("chainFromPrevious", p.chainFromPrevious)
                    put("gapBusinessDays", p.gapBusinessDays)
                    put("dailyHours", p.dailyHours)
                    put("totalTargetHours", p.totalTargetHours)
                    put("fixedEndDate", p.fixedEndDate ?: JSONObject.NULL)
                    put("allowedWeekdays", JSONArray(p.allowedWeekdays))
                    put("avoidOtherCourses", p.avoidOtherCourses)
                    put("notes", p.notes)
                })
            }
            prefs.edit().putString(KEY_PERIODS, arr.toString()).apply()
        }
        refreshWidget()
    }

    fun loadSettings(): AppSettings {
        return AppSettings(
            calendarName = prefs.getString(KEY_CALENDAR_NAME, DefaultCalendarData.DEFAULT_CALENDAR_NAME)
                ?: DefaultCalendarData.DEFAULT_CALENDAR_NAME,
            widgetTheme = WidgetTheme.fromKey(prefs.getString(KEY_WIDGET_THEME, WidgetTheme.LIGHT.key)),
            geminiApiKey = prefs.getString(KEY_GEMINI_KEY, "") ?: "",
            backendUrl = prefs.getString(KEY_BACKEND_URL, "") ?: ""
        )
    }

    suspend fun saveSettings(settings: AppSettings) {
        withContext(Dispatchers.IO) {
            prefs.edit()
                .putString(KEY_CALENDAR_NAME, settings.calendarName)
                .putString(KEY_WIDGET_THEME, settings.widgetTheme.key)
                .putString(KEY_GEMINI_KEY, settings.geminiApiKey.trim())
                .putString(KEY_BACKEND_URL, settings.backendUrl.trim())
                .apply()
        }
        refreshWidget()
    }

    suspend fun resetToDefaults() {
        withContext(Dispatchers.IO) {
            prefs.edit()
                .remove(KEY_EVENTS)
                .remove(KEY_PERIODS)
                .putString(KEY_CALENDAR_NAME, DefaultCalendarData.DEFAULT_CALENDAR_NAME)
                .apply()
        }
        refreshWidget()
    }

    suspend fun refreshWidget() {
        try {
            SchoolCalendarWidget().updateAll(context)
        } catch (_: Exception) {
            // Ignored if no widget instances are placed yet
        }
    }

    companion object {
        private const val PREFS_NAME = "ciclohabil_prefs"
        private const val KEY_EVENTS = "events_json"
        private const val KEY_PERIODS = "periods_json"
        private const val KEY_CALENDAR_NAME = "calendar_name"
        private const val KEY_WIDGET_THEME = "widget_theme"
        private const val KEY_GEMINI_KEY = "gemini_api_key"
        private const val KEY_BACKEND_URL = "backend_url"
    }
}
