package app.ciclohabil.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.ciclohabil.data.ComputedCoursePeriod
import app.ciclohabil.data.CoursePeriod
import app.ciclohabil.data.PeriodColorKey
import app.ciclohabil.data.PeriodPlanMode
import app.ciclohabil.domain.CalendarMath
import java.time.LocalDate

@Composable
fun PeriodsScreen(
    computedPeriods: List<ComputedCoursePeriod>,
    onSavePeriod: (CoursePeriod) -> Unit,
    onDeletePeriod: (String) -> Unit
) {
    var editingPeriod by remember { mutableStateOf<CoursePeriod?>(null) }
    var showDialog by remember { mutableStateOf(false) }

    Scaffold(
        floatingActionButton = {
            FloatingActionButton(
                onClick = {
                    val suggestedStart = computedPeriods.lastOrNull()?.nextSuggestedStartDate
                        ?: CalendarMath.formatIso(LocalDate.now())
                    editingPeriod = CoursePeriod(
                        id = "per-${System.currentTimeMillis()}",
                        name = "Nuevo Cursado ${computedPeriods.size + 1}",
                        color = PeriodColorKey.entries[computedPeriods.size % PeriodColorKey.entries.size],
                        startDate = suggestedStart,
                        chainFromPrevious = computedPeriods.isNotEmpty(),
                        dailyHours = 3.0,
                        totalTargetHours = 90.0
                    )
                    showDialog = true
                }
            ) {
                Icon(Icons.Default.Add, contentDescription = "Agregar período")
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Planificador de Cursados",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = "Calcula automáticamente cuándo termina cada cursado según horas diarias y salta feriados y fines de semana.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            if (computedPeriods.isEmpty()) {
                Text(
                    text = "No hay períodos configurados. Toca + para crear el primero.",
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(top = 16.dp)
                )
            }

            computedPeriods.forEachIndexed { idx, cp ->
                val p = cp.period
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(12.dp)
                                    .clip(CircleShape)
                                    .background(p.color.composeColor)
                            )
                            Spacer(Modifier.size(8.dp))
                            Text(
                                text = p.name,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.weight(1f)
                            )
                            IconButton(onClick = {
                                editingPeriod = p
                                showDialog = true
                            }) {
                                Icon(Icons.Default.Edit, contentDescription = "Editar")
                            }
                            IconButton(onClick = { onDeletePeriod(p.id) }) {
                                Icon(Icons.Default.Delete, contentDescription = "Eliminar")
                            }
                        }

                        if (p.chainFromPrevious && idx > 0) {
                            Text(
                                text = "Encadenado al período anterior (+${p.gapBusinessDays} días hábiles de pausa)",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }

                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Inicio: ${CalendarMath.formatDdMmYyyy(cp.effectiveStartDate)}  →  Fin: ${CalendarMath.formatDdMmYyyy(cp.effectiveEndDate)}",
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.SemiBold
                        )
                        Text(
                            text = "${cp.businessDaysCount} días hábiles · ${cp.totalHoursScheduled} hs totales (${p.dailyHours} hs/día)",
                            style = MaterialTheme.typography.bodySmall
                        )
                        if (cp.skippedHolidays.isNotEmpty()) {
                            Text(
                                text = "Feriados/recesos saltados: ${cp.skippedHolidays.size}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.error
                            )
                        }
                        if (cp.skippedOtherCourseDaysCount > 0) {
                            Text(
                                text = "Días de otras cursadas saltados: ${cp.skippedOtherCourseDaysCount}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                        Text(
                            text = "Próximo día hábil disponible: ${CalendarMath.formatDdMmYyyy(cp.nextSuggestedStartDate)}",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
            Spacer(Modifier.height(72.dp))
        }
    }

    if (showDialog && editingPeriod != null) {
        PeriodEditorDialog(
            initial = editingPeriod!!,
            onDismiss = { showDialog = false },
            onSave = { saved ->
                onSavePeriod(saved)
                showDialog = false
            }
        )
    }
}

@Composable
private fun PeriodEditorDialog(
    initial: CoursePeriod,
    onDismiss: () -> Unit,
    onSave: (CoursePeriod) -> Unit
) {
    var name by remember { mutableStateOf(initial.name) }
    var startDate by remember { mutableStateOf(CalendarMath.formatDdMmYyyy(initial.startDate)) }
    var dailyHours by remember { mutableStateOf(initial.dailyHours.toString()) }
    var targetHours by remember { mutableStateOf(initial.totalTargetHours.toString()) }
    var fixedEndDate by remember { mutableStateOf(initial.fixedEndDate?.let { CalendarMath.formatDdMmYyyy(it) } ?: "") }
    var mode by remember { mutableStateOf(initial.mode) }
    var chain by remember { mutableStateOf(initial.chainFromPrevious) }
    var avoidOthers by remember { mutableStateOf(initial.avoidOtherCourses) }
    var gapDays by remember { mutableStateOf(initial.gapBusinessDays.toString()) }
    var color by remember { mutableStateOf(initial.color) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Configurar cursado") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Nombre del período") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    PeriodPlanMode.entries.forEach { m ->
                        FilterChip(
                            selected = mode == m,
                            onClick = { mode = m },
                            label = { Text(m.label) }
                        )
                    }
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = chain, onCheckedChange = { chain = it })
                    Text("Encadenar al período anterior")
                }
                if (chain) {
                    OutlinedTextField(
                        value = gapDays,
                        onValueChange = { gapDays = it },
                        label = { Text("Días hábiles de pausa entre períodos") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    OutlinedTextField(
                        value = startDate,
                        onValueChange = { startDate = it },
                        label = { Text("Fecha inicio (DD-MM-AAAA)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = avoidOthers, onCheckedChange = { avoidOthers = it })
                    Text("Respetar otras cursadas")
                }
                OutlinedTextField(
                    value = dailyHours,
                    onValueChange = { dailyHours = it },
                    label = { Text("Horas por día de clase (ej: 3)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                if (mode == PeriodPlanMode.BY_HOURS) {
                    OutlinedTextField(
                        value = targetHours,
                        onValueChange = { targetHours = it },
                        label = { Text("Horas totales del cursado (ej: 90)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    OutlinedTextField(
                        value = fixedEndDate,
                        onValueChange = { fixedEndDate = it },
                        label = { Text("Fecha fin (DD-MM-AAAA)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                Text("Color:", style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    PeriodColorKey.entries.forEach { c ->
                        Box(
                            modifier = Modifier
                                .size(if (color == c) 30.dp else 24.dp)
                                .clip(CircleShape)
                                .background(c.composeColor)
                                .clickable { color = c }
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val isoStart = CalendarMath.parseDate(startDate)?.let { CalendarMath.formatIso(it) }
                        ?: CalendarMath.formatIso(LocalDate.now())
                    val isoEnd = CalendarMath.parseDate(fixedEndDate)?.let { CalendarMath.formatIso(it) }
                    onSave(
                        initial.copy(
                            name = name.ifBlank { "Cursado" },
                            color = color,
                            mode = mode,
                            startDate = isoStart,
                            chainFromPrevious = chain,
                            avoidOtherCourses = avoidOthers,
                            gapBusinessDays = gapDays.toIntOrNull()?.coerceAtLeast(0) ?: 0,
                            dailyHours = dailyHours.toDoubleOrNull()?.coerceAtLeast(0.5) ?: 3.0,
                            totalTargetHours = targetHours.toDoubleOrNull()?.coerceAtLeast(1.0) ?: 90.0,
                            fixedEndDate = isoEnd
                        )
                    )
                }
            ) { Text("Guardar") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancelar") }
        }
    )
}
