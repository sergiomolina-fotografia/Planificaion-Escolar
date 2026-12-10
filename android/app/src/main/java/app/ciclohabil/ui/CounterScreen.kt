package app.ciclohabil.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.ciclohabil.data.CalendarEvent
import app.ciclohabil.domain.CalendarMath
import java.time.LocalDate

@Composable
fun CounterScreen(events: List<CalendarEvent>) {
    var startStr by remember { mutableStateOf(CalendarMath.formatDdMmYyyy(LocalDate.now())) }
    var endStr by remember { mutableStateOf(CalendarMath.formatDdMmYyyy(LocalDate.now().plusDays(45))) }
    var dailyHoursStr by remember { mutableStateOf("3") }

    val dayMap = remember(events) { CalendarMath.buildBlockedDatesMap(events) }
    val startDate = CalendarMath.parseDate(startStr)
    val endDate = CalendarMath.parseDate(endStr)
    val dailyHours = dailyHoursStr.toDoubleOrNull()?.coerceAtLeast(0.5) ?: 3.0

    val stats = remember(startDate, endDate, dayMap) {
        if (startDate != null && endDate != null) {
            CalendarMath.countBusinessDaysInRange(startDate, endDate, dayMap)
        } else null
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "Contador de Días Hábiles",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold
        )
        Text(
            text = "Formato DD-MM-AAAA · Cuenta días hábiles de lunes a viernes entre dos fechas, excluyendo feriados, recesos y fines de semana.",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        OutlinedTextField(
            value = startStr,
            onValueChange = { startStr = it },
            label = { Text("Desde (DD-MM-AAAA)") },
            placeholder = { Text("ej: 10-12-2026") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
            value = endStr,
            onValueChange = { endStr = it },
            label = { Text("Hasta (DD-MM-AAAA)") },
            placeholder = { Text("ej: 24-01-2027") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
            value = dailyHoursStr,
            onValueChange = { dailyHoursStr = it },
            label = { Text("Horas por día de clase") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        if (stats != null) {
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = "${stats.businessDays} días hábiles",
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                    Text(
                        text = "Carga horaria estimada: ${"%.1f".format(stats.businessDays * dailyHours)} hs (${dailyHours} hs/día)",
                        style = MaterialTheme.typography.titleSmall
                    )
                    Spacer(Modifier.height(4.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Días totales: ${stats.totalCalendarDays}", style = MaterialTheme.typography.bodySmall)
                        Text("Fines de semana: ${stats.weekendDays}", style = MaterialTheme.typography.bodySmall)
                        Text("Feriados: ${stats.blockedWeekdayCount}", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }

            if (stats.blockedEvents.isNotEmpty()) {
                Text(
                    text = "Feriados / recesos excluidos (${stats.blockedEvents.size}):",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold
                )
                stats.blockedEvents.forEach { ev ->
                    Text(
                        text = "• ${CalendarMath.formatDdMmYyyy(ev.date)} — ${ev.title}",
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
        } else {
            Text(
                text = "Ingresa fechas válidas en formato DD-MM-AAAA (ej: 10-12-2026).",
                color = MaterialTheme.colorScheme.error,
                style = MaterialTheme.typography.bodySmall
            )
        }
    }
}
