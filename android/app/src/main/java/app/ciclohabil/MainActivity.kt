package app.ciclohabil

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Calculate
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import app.ciclohabil.data.CalendarRepository
import app.ciclohabil.domain.CalendarMath
import app.ciclohabil.ui.CalendarScreen
import app.ciclohabil.ui.CounterScreen
import app.ciclohabil.ui.ImportSettingsScreen
import app.ciclohabil.ui.PeriodsScreen
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                colorScheme = lightColorScheme(
                    primary = Color(0xFF0B2D5B),
                    secondary = Color(0xFF00B894)
                )
            ) {
                CicloHabilApp()
            }
        }
    }
}

@Composable
fun CicloHabilApp() {
    val context = LocalContext.current
    val repo = remember { CalendarRepository(context) }
    val scope = rememberCoroutineScope()

    var events by remember { mutableStateOf(repo.loadEvents()) }
    var periods by remember { mutableStateOf(repo.loadPeriods()) }
    var settings by remember { mutableStateOf(repo.loadSettings()) }
    var selectedTab by remember { mutableIntStateOf(0) }

    val computedPeriods = remember(periods, events) {
        CalendarMath.computeAllPeriods(periods, events)
    }

    Scaffold(
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = selectedTab == 0,
                    onClick = { selectedTab = 0 },
                    icon = { Icon(Icons.Default.CalendarMonth, contentDescription = null) },
                    label = { Text("Calendario") }
                )
                NavigationBarItem(
                    selected = selectedTab == 1,
                    onClick = { selectedTab = 1 },
                    icon = { Icon(Icons.Default.DateRange, contentDescription = null) },
                    label = { Text("Cursados") }
                )
                NavigationBarItem(
                    selected = selectedTab == 2,
                    onClick = { selectedTab = 2 },
                    icon = { Icon(Icons.Default.Calculate, contentDescription = null) },
                    label = { Text("Contador") }
                )
                NavigationBarItem(
                    selected = selectedTab == 3,
                    onClick = { selectedTab = 3 },
                    icon = { Icon(Icons.Default.Settings, contentDescription = null) },
                    label = { Text("Ajustes") }
                )
            }
        }
    ) { innerPadding ->
        Box(modifier = Modifier.padding(innerPadding)) {
            when (selectedTab) {
                0 -> CalendarScreen(
                    calendarName = settings.calendarName,
                    events = events,
                    periods = periods,
                    computedPeriods = computedPeriods,
                    onSaveEvent = { savedEv ->
                        val exists = events.any { it.id == savedEv.id }
                        val updated = if (exists) {
                            events.map { if (it.id == savedEv.id) savedEv else it }
                        } else {
                            events + savedEv
                        }
                        events = updated
                        scope.launch { repo.saveEvents(updated) }
                    },
                    onDeleteEvent = { id ->
                        val updated = events.filterNot { it.id == id }
                        events = updated
                        scope.launch { repo.saveEvents(updated) }
                    },
                    onAddPeriod = { newPeriod ->
                        val updated = periods + newPeriod
                        periods = updated
                        scope.launch { repo.savePeriods(updated) }
                    }
                )
                1 -> PeriodsScreen(
                    computedPeriods = computedPeriods,
                    onSavePeriod = { saved ->
                        val exists = periods.any { it.id == saved.id }
                        val updated = if (exists) {
                            periods.map { if (it.id == saved.id) saved else it }
                        } else {
                            periods + saved
                        }
                        periods = updated
                        scope.launch { repo.savePeriods(updated) }
                    },
                    onDeletePeriod = { id ->
                        val updated = periods.filterNot { it.id == id }
                        periods = updated
                        scope.launch { repo.savePeriods(updated) }
                    }
                )
                2 -> CounterScreen(events = events)
                3 -> ImportSettingsScreen(
                    events = events,
                    computedPeriods = computedPeriods,
                    settings = settings,
                    onImportResult = { res ->
                        if (res.events.isNotEmpty()) {
                            events = res.events
                            scope.launch { repo.saveEvents(res.events) }
                        }
                        if (res.suggestedPeriods.isNotEmpty()) {
                            periods = res.suggestedPeriods
                            scope.launch { repo.savePeriods(res.suggestedPeriods) }
                        }
                        if (!res.calendarName.isNullOrBlank()) {
                            val updatedSettings = settings.copy(calendarName = res.calendarName)
                            settings = updatedSettings
                            scope.launch { repo.saveSettings(updatedSettings) }
                        }
                    },
                    onDeleteEvent = { id ->
                        val updated = events.filterNot { it.id == id }
                        events = updated
                        scope.launch { repo.saveEvents(updated) }
                    },
                    onUpdateSettings = { newSettings ->
                        settings = newSettings
                        scope.launch { repo.saveSettings(newSettings) }
                    },
                    onRefreshWidget = {
                        scope.launch { repo.refreshWidget() }
                    },
                    onResetDefaults = {
                        scope.launch {
                            repo.resetToDefaults()
                            events = repo.loadEvents()
                            periods = repo.loadPeriods()
                            settings = repo.loadSettings()
                        }
                    }
                )
            }
        }
    }
}
