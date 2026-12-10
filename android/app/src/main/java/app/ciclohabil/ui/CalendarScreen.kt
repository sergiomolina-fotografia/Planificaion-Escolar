package app.ciclohabil.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ChevronLeft
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.ciclohabil.data.CalendarEvent
import app.ciclohabil.data.ComputedCoursePeriod
import app.ciclohabil.data.DayEventCategory
import app.ciclohabil.domain.CalendarMath
import app.ciclohabil.domain.DayMapEntry
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.YearMonth

@Composable
fun CalendarScreen(
    calendarName: String,
    events: List<CalendarEvent>,
    computedPeriods: List<ComputedCoursePeriod>,
    onAddEvent: (CalendarEvent) -> Unit
) {
    var currentMonth by remember { mutableStateOf(YearMonth.now()) }
    var selectedDate by remember { mutableStateOf(LocalDate.now()) }
    var showAddDialog by remember { mutableStateOf(false) }

    val dayMap = remember(events) { CalendarMath.buildBlockedDatesMap(events) }
    val today = remember { LocalDate.now() }
    var dragAccum by remember { mutableFloatStateOf(0f) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp)
    ) {
        Text(
            text = calendarName,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.primary
        )
        Spacer(Modifier.height(4.dp))

        // Encabezado del mes con navegación y botón Hoy
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "${CalendarMath.MONTH_NAMES_ES[currentMonth.monthValue - 1]} ${currentMonth.year}",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.weight(1f)
            )
            TextButton(onClick = {
                currentMonth = YearMonth.now()
                selectedDate = LocalDate.now()
            }) {
                Text("Hoy")
            }
            IconButton(onClick = { currentMonth = currentMonth.minusMonths(1) }) {
                Icon(Icons.Default.ChevronLeft, contentDescription = "Mes anterior")
            }
            IconButton(onClick = { currentMonth = currentMonth.plusMonths(1) }) {
                Icon(Icons.Default.ChevronRight, contentDescription = "Mes siguiente")
            }
        }

        Spacer(Modifier.height(8.dp))

        // Grilla mensual deslizable (comienza en Domingo)
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .pointerInput(currentMonth) {
                    detectHorizontalDragGestures(
                        onDragStart = { dragAccum = 0f },
                        onHorizontalDrag = { _, dragAmount -> dragAccum += dragAmount },
                        onDragEnd = {
                            if (dragAccum > 100f) {
                                currentMonth = currentMonth.minusMonths(1)
                            } else if (dragAccum < -100f) {
                                currentMonth = currentMonth.plusMonths(1)
                            }
                            dragAccum = 0f
                        }
                    )
                },
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(10.dp)) {
                Row(modifier = Modifier.fillMaxWidth()) {
                    CalendarMath.WEEKDAY_HEADERS_SHORT.forEachIndexed { idx, label ->
                        val isWeekend = idx == 0 || idx == 6
                        Text(
                            text = label,
                            modifier = Modifier.weight(1f),
                            textAlign = TextAlign.Center,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = if (isWeekend) FontWeight.Normal else FontWeight.Bold,
                            color = if (isWeekend) {
                                MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.5f)
                            } else {
                                MaterialTheme.colorScheme.onSurface
                            }
                        )
                    }
                }

                Spacer(Modifier.height(6.dp))

                val firstDay = currentMonth.atDay(1)
                val startOffset = CalendarMath.sundayFirstDayIndex(firstDay)
                val totalDays = currentMonth.lengthOfMonth()

                for (week in 0 until 6) {
                    val firstCellDay = week * 7 - startOffset + 1
                    if (firstCellDay > totalDays) break
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        for (dow in 0 until 7) {
                            val dayNum = week * 7 + dow - startOffset + 1
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .aspectRatio(1f),
                                contentAlignment = Alignment.Center
                            ) {
                                if (dayNum in 1..totalDays) {
                                    val date = currentMonth.atDay(dayNum)
                                    DayCell(
                                        date = date,
                                        isToday = date == today,
                                        isSelected = date == selectedDate,
                                        entry = dayMap[CalendarMath.formatIso(date)],
                                        periods = computedPeriods,
                                        onClick = { selectedDate = date }
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(14.dp))

        // Detalle del día seleccionado
        val selIso = CalendarMath.formatIso(selectedDate)
        val selEntry = dayMap[selIso]
        val selWeekend = selectedDate.dayOfWeek == DayOfWeek.SATURDAY || selectedDate.dayOfWeek == DayOfWeek.SUNDAY
        val selPeriods = computedPeriods.filter { it.classDates.contains(selIso) }

        Card(
            modifier = Modifier.fillMaxWidth(),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
        ) {
            Column(modifier = Modifier.padding(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = CalendarMath.formatDisplay(selIso),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                        val statusLabel = when {
                            selWeekend -> "Fin de semana (no hábil)"
                            selEntry?.isBlocked == true -> "Día no hábil / clases suspendidas"
                            else -> "Día hábil escolar (Lunes a Viernes)"
                        }
                        Text(
                            text = statusLabel,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    TextButton(onClick = { showAddDialog = true }) {
                        Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.size(4.dp))
                        Text("Evento")
                    }
                }

                if (selEntry != null && selEntry.events.isNotEmpty()) {
                    Spacer(Modifier.height(8.dp))
                    selEntry.events.forEach { ev ->
                        Text(
                            text = "• ${ev.title} (${ev.category.label})",
                            style = MaterialTheme.typography.bodyMedium,
                            color = if (ev.blocksClasses) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface
                        )
                    }
                }

                if (selPeriods.isNotEmpty()) {
                    Spacer(Modifier.height(8.dp))
                    selPeriods.forEach { cp ->
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(10.dp)
                                    .clip(CircleShape)
                                    .background(cp.period.color.composeColor)
                            )
                            Spacer(Modifier.size(8.dp))
                            Text(
                                text = "${cp.period.name} (${cp.period.dailyHours} hs)",
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = FontWeight.Medium
                            )
                        }
                    }
                }
            }
        }

        // Leyenda de períodos activos
        if (computedPeriods.isNotEmpty()) {
            Spacer(Modifier.height(12.dp))
            Text(
                text = "Períodos programados",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold
            )
            Spacer(Modifier.height(6.dp))
            computedPeriods.forEach { cp ->
                Row(
                    modifier = Modifier.padding(vertical = 3.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(10.dp)
                            .clip(CircleShape)
                            .background(cp.period.color.composeColor)
                    )
                    Spacer(Modifier.size(8.dp))
                    Text(
                        text = "${cp.period.name}: ${CalendarMath.formatDisplay(cp.effectiveStartDate)} → ${CalendarMath.formatDisplay(cp.effectiveEndDate)}",
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
        }
    }

    if (showAddDialog) {
        AddQuickEventDialog(
            initialDate = CalendarMath.formatIso(selectedDate),
            onDismiss = { showAddDialog = false },
            onSave = { ev ->
                onAddEvent(ev)
                showAddDialog = false
            }
        )
    }
}

@Composable
private fun DayCell(
    date: LocalDate,
    isToday: Boolean,
    isSelected: Boolean,
    entry: DayMapEntry?,
    periods: List<ComputedCoursePeriod>,
    onClick: () -> Unit
) {
    val iso = CalendarMath.formatIso(date)
    val isWeekend = date.dayOfWeek == DayOfWeek.SATURDAY || date.dayOfWeek == DayOfWeek.SUNDAY
    val isBlocked = entry?.isBlocked == true
    val dimmed = isWeekend || isBlocked
    val activePeriod = if (!dimmed) periods.firstOrNull { it.classDates.contains(iso) } else null

    val bgColor = when {
        isToday -> MaterialTheme.colorScheme.primary
        activePeriod != null -> activePeriod.period.color.composeColor.copy(alpha = 0.18f)
        else -> Color.Transparent
    }

    val borderModifier = if (isSelected && !isToday) {
        Modifier.border(1.5.dp, MaterialTheme.colorScheme.primary, RoundedCornerShape(10.dp))
    } else Modifier

    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(2.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(bgColor)
            .then(borderModifier)
            .clickable(onClick = onClick)
            .alpha(if (dimmed && !isToday) 0.35f else 1f),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = date.dayOfMonth.toString(),
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = if (isToday || activePeriod != null) FontWeight.Bold else FontWeight.Normal,
                color = if (isToday) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface
            )
            if (isBlocked) {
                Box(
                    modifier = Modifier
                        .size(5.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.error)
                )
            } else if (activePeriod != null && !isToday) {
                Box(
                    modifier = Modifier
                        .size(5.dp)
                        .clip(CircleShape)
                        .background(activePeriod.period.color.composeColor)
                )
            }
        }
    }
}

@Composable
private fun AddQuickEventDialog(
    initialDate: String,
    onDismiss: () -> Unit,
    onSave: (CalendarEvent) -> Unit
) {
    var title by remember { mutableStateOf("") }
    var endDate by remember { mutableStateOf("") }
    var category by remember { mutableStateOf(DayEventCategory.FERIADO) }
    var blocksClasses by remember { mutableStateOf(true) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Agregar evento ($initialDate)") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Motivo o nombre") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = endDate,
                    onValueChange = { endDate = it },
                    label = { Text("Fecha fin opcional (YYYY-MM-DD)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(DayEventCategory.FERIADO, DayEventCategory.RECESO, DayEventCategory.JORNADA).forEach { cat ->
                        FilterChip(
                            selected = category == cat,
                            onClick = { category = cat },
                            label = { Text(cat.label.substringBefore(" ")) }
                        )
                    }
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = blocksClasses, onCheckedChange = { blocksClasses = it })
                    Text("Suspende días hábiles de clase")
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    if (title.isNotBlank()) {
                        onSave(
                            CalendarEvent(
                                id = "ev-${System.currentTimeMillis()}",
                                date = initialDate,
                                endDate = endDate.trim().takeIf { it.isNotBlank() },
                                title = title.trim(),
                                category = category,
                                blocksClasses = blocksClasses
                            )
                        )
                    }
                }
            ) { Text("Guardar") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancelar") }
        }
    )
}
