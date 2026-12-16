package app.ciclohabil.ui

import android.content.Intent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChevronLeft
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.TableChart
import androidx.compose.material.icons.filled.UploadFile
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import app.ciclohabil.data.AppSettings
import app.ciclohabil.data.CalendarEvent
import app.ciclohabil.data.ComputedCoursePeriod
import app.ciclohabil.data.WidgetTheme
import app.ciclohabil.domain.CalendarExporter
import app.ciclohabil.domain.CalendarImporter
import app.ciclohabil.domain.CalendarMath
import app.ciclohabil.domain.ImportResult
import kotlinx.coroutines.launch

@Composable
fun ImportSettingsScreen(
    events: List<CalendarEvent>,
    computedPeriods: List<ComputedCoursePeriod>,
    settings: AppSettings,
    onImportResult: (ImportResult) -> Unit,
    onDeleteEvent: (String) -> Unit,
    onUpdateSettings: (AppSettings) -> Unit,
    onRefreshWidget: () -> Unit,
    onResetDefaults: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var isLoading by remember { mutableStateOf(false) }
    var statusMessage by remember { mutableStateOf<String?>(null) }
    var geminiKey by remember(settings.geminiApiKey) { mutableStateOf(settings.geminiApiKey) }
    var backendUrl by remember(settings.backendUrl) { mutableStateOf(settings.backendUrl) }
    var selectedYear by remember {
        mutableIntStateOf(CalendarExporter.resolveTargetYear(events, computedPeriods))
    }

    val exportLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument(
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
    ) { uri ->
        if (uri != null) {
            try {
                context.contentResolver.openOutputStream(uri)?.use { out ->
                    CalendarExporter.exportGoogleSheetXlsx(
                        outputStream = out,
                        calendarName = settings.calendarName,
                        year = selectedYear,
                        events = events,
                        computedPeriods = computedPeriods
                    )
                }
                statusMessage = "Planilla exportada correctamente (formato Google Sheets .xlsx)."
            } catch (e: Exception) {
                statusMessage = "Error al exportar: ${e.message}"
            }
        }
    }

    val filePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            scope.launch {
                isLoading = true
                statusMessage = null
                try {
                    val result = CalendarImporter.importFromUri(
                        context = context,
                        uri = uri,
                        geminiApiKey = geminiKey,
                        backendUrl = backendUrl
                    )
                    onImportResult(result)
                    statusMessage = result.message
                } catch (e: Exception) {
                    statusMessage = "Error: ${e.message}"
                } finally {
                    isLoading = false
                }
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text(
            text = "Ajustes",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold
        )

        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Cargar calendario escolar",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = "• Planillas .CSV y .XLSX funcionan 100% offline.\n• Archivos .PDF o imágenes usan Gemini API Key o tu servidor backend.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Button(
                    onClick = {
                        filePicker.launch(
                            arrayOf(
                                "text/csv",
                                "text/comma-separated-values",
                                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                                "application/pdf",
                                "image/*"
                            )
                        )
                    },
                    enabled = !isLoading,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Default.UploadFile, contentDescription = null)
                    Spacer(Modifier.padding(4.dp))
                    Text("Seleccionar PDF, Excel (.xlsx) o CSV")
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "Año a imprimir / exportar:",
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Medium
                    )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = { selectedYear-- }) {
                            Icon(Icons.Default.ChevronLeft, contentDescription = "Año anterior")
                        }
                        Text(
                            text = selectedYear.toString(),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                        IconButton(onClick = { selectedYear++ }) {
                            Icon(Icons.Default.ChevronRight, contentDescription = "Año siguiente")
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = {
                            CalendarExporter.printAnnualSummary(
                                context = context,
                                calendarName = settings.calendarName,
                                year = selectedYear,
                                events = events,
                                computedPeriods = computedPeriods
                            )
                        },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Print, contentDescription = null)
                        Spacer(Modifier.padding(3.dp))
                        Text("Imprimir")
                    }
                    OutlinedButton(
                        onClick = {
                            exportLauncher.launch("CicloHabil_${selectedYear}.xlsx")
                        },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.TableChart, contentDescription = null)
                        Spacer(Modifier.padding(3.dp))
                        Text("Exportar")
                    }
                }

                if (isLoading) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        CircularProgressIndicator(modifier = Modifier.height(20.dp))
                        Text("Analizando archivo...", style = MaterialTheme.typography.bodySmall)
                    }
                }
                if (statusMessage != null) {
                    Text(
                        text = statusMessage!!,
                        style = MaterialTheme.typography.bodySmall,
                        color = if (statusMessage!!.startsWith("Error")) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary
                    )
                }
            }
        }

        // Configuración del Widget
        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Apariencia del Widget",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    WidgetTheme.entries.forEach { t ->
                        FilterChip(
                            selected = settings.widgetTheme == t,
                            onClick = { onUpdateSettings(settings.copy(widgetTheme = t)) },
                            label = { Text(t.label) }
                        )
                    }
                }
                OutlinedButton(onClick = onRefreshWidget, modifier = Modifier.fillMaxWidth()) {
                    Icon(Icons.Default.Refresh, contentDescription = null)
                    Spacer(Modifier.padding(4.dp))
                    Text("Forzar actualización del Widget")
                }
            }
        }

        // Opciones de IA para PDFs
        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Lectura de PDF / Imágenes con IA (Opcional)",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
                OutlinedTextField(
                    value = geminiKey,
                    onValueChange = { geminiKey = it },
                    label = { Text("Gemini API Key (opcional)") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = backendUrl,
                    onValueChange = { backendUrl = it },
                    label = { Text("URL de servidor backend (opcional)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = {
                        onUpdateSettings(settings.copy(geminiApiKey = geminiKey, backendUrl = backendUrl))
                        statusMessage = "Ajustes guardados."
                    },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Guardar configuración")
                }
            }
        }

        // Lista de eventos cargados
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = "Feriados y eventos (${events.size})",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold
            )
            OutlinedButton(onClick = onResetDefaults) {
                Text("Restaurar ejemplo")
            }
        }

        events.sortedBy { it.date }.forEach { ev ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(ev.title, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
                        val range = if (ev.endDate != null) {
                            "${CalendarMath.formatDisplay(ev.date)} → ${CalendarMath.formatDisplay(ev.endDate)}"
                        } else {
                            CalendarMath.formatDisplay(ev.date)
                        }
                        Text(
                            text = "$range · ${ev.category.label}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    IconButton(onClick = { onDeleteEvent(ev.id) }) {
                        Icon(Icons.Default.Delete, contentDescription = "Eliminar evento")
                    }
                }
            }
        }
    }
}
