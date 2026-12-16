package app.ciclohabil.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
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
import app.ciclohabil.data.CoursePeriod
import app.ciclohabil.data.DayEventCategory
import app.ciclohabil.data.PeriodColorKey
import app.ciclohabil.data.PeriodPlanMode
import app.ciclohabil.domain.CalendarMath
import app.ciclohabil.domain.DayMapEntry
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.YearMonth

@Composable
fun CalendarScreen(
    calendarName: String,
    events: List<CalendarEvent>,
    periods: List<CoursePeriod>,
    computedPeriods: List<ComputedCoursePeriod>,
    onSaveEvent: (CalendarEvent) -> Unit,
    onDeleteEvent: (String) -> Unit,
    onAddPeriod: (CoursePeriod) -> Unit
) {
    var currentMonth by remember { mutableStateOf(YearMonth.now()) }
    var selectedDate by remember { mutableStateOf(LocalDate.now()) }
    var showEventDialog by remember { mutableStateOf(false) }
    var editingEvent by remember { mutableStateOf<CalendarEvent?>(null) }
    var showAddCourseDialog by remember { mutableStateOf(false) }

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
                Text(
                    text = CalendarMath.formatDdMmYyyy(selectedDate),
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

                if (selEntry != null && selEntry.events.isNotEmpty()) {
                    Spacer(Modifier.height(8.dp))
                    selEntry.events.forEach { ev ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 2.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "• ${ev.title} (${ev.category.label})",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = if (ev.blocksClasses) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface
                                )
                                if (ev.endDate != null && ev.endDate != ev.date) {
                                    Text(
                                        text = "  ${CalendarMath.formatDdMmYyyy(ev.date)} → ${CalendarMath.formatDdMmYyyy(ev.endDate)}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                            IconButton(
                                onClick = {
                                    editingEvent = ev
                                    showEventDialog = true
                                },
                                modifier = Modifier.size(34.dp)
                            ) {
                                Icon(
                                    Icons.Default.Edit,
                                    contentDescription = "Editar feriado o evento",
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                            IconButton(
                                onClick = { onDeleteEvent(ev.id) },
                                modifier = Modifier.size(34.dp)
                            ) {
                                Icon(
                                    Icons.Default.Delete,
                                    contentDescription = "Eliminar feriado o evento",
                                    tint = MaterialTheme.colorScheme.error,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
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

                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (!selWeekend) {
                        Button(
                            onClick = { showAddCourseDialog = true },
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.size(4.dp))
                            Text("Cursada")
                        }
                    }
                    TextButton(
                        onClick = {
                            editingEvent = null
                            showEventDialog = true
                        },
                        modifier = if (selWeekend) Modifier.fillMaxWidth() else Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.size(4.dp))
                        Text("Feriado / Evento")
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
                        text = "${cp.period.name}: ${CalendarMath.formatDdMmYyyy(cp.effectiveStartDate)} → ${CalendarMath.formatDdMmYyyy(cp.effectiveEndDate)}",
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
        }
    }

    if (showEventDialog) {
        EventEditorDialog(
            initialDateIso = CalendarMath.formatIso(selectedDate),
            existingEvent = editingEvent,
            onDismiss = {
                showEventDialog = false
                editingEvent = null
            },
            onSave = { ev ->
                onSaveEvent(ev)
                showEventDialog = false
                editingEvent = null
            },
            onDelete = editingEvent?.let { existing ->
                {
                    onDeleteEvent(existing.id)
                    showEventDialog = false
                    editingEvent = null
                }
            }
        )
    }

    if (showAddCourseDialog) {
        AddQuickCourseDialog(
            initialDateIso = CalendarMath.formatIso(selectedDate),
            existingPeriods = periods,
            events = events,
            onDismiss = { showAddCourseDialog = false },
            onSave = { period ->
                onAddPeriod(period)
                showAddCourseDialog = false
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
private fun EventEditorDialog(
    initialDateIso: String,
    existingEvent: CalendarEvent?,
    onDismiss: () -> Unit,
    onSave: (CalendarEvent) -> Unit,
    onDelete: (() -> Unit)? = null
) {
    var title by remember(existingEvent) { mutableStateOf(existingEvent?.title ?: "") }
    var startDate by remember(existingEvent, initialDateIso) {
        mutableStateOf(CalendarMath.formatDdMmYyyy(existingEvent?.date ?: initialDateIso))
    }
    var endDate by remember(existingEvent) {
        mutableStateOf(existingEvent?.endDate?.let { CalendarMath.formatDdMmYyyy(it) } ?: "")
    }
    var category by remember(existingEvent) {
        mutableStateOf(existingEvent?.category ?: DayEventCategory.FERIADO)
    }
    var blocksClasses by remember(existingEvent) {
        mutableStateOf(existingEvent?.blocksClasses ?: true)
    }

    val parsedStart = CalendarMath.parseDate(startDate)
    val parsedEnd = if (endDate.isBlank()) null else CalendarMath.parseDate(endDate)
    val endDateValid = endDate.isBlank() || parsedEnd != null
    val canSave = title.isNotBlank() && parsedStart != null && endDateValid

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                if (existingEvent != null) "Editar feriado / receso"
                else "Agregar feriado / evento"
            )
        },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Motivo o nombre") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = startDate,
                    onValueChange = { startDate = it },
                    label = { Text("Fecha inicio (DD-MM-AAAA)") },
                    placeholder = { Text("ej: 12-07-2027") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = endDate,
                    onValueChange = { endDate = it },
                    label = { Text("Fecha fin opcional (DD-MM-AAAA)") },
                    placeholder = { Text("Dejar vacío si es un solo día") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    DayEventCategory.entries.forEach { cat ->
                        FilterChip(
                            selected = category == cat,
                            onClick = { category = cat },
                            label = { Text(cat.label) }
                        )
                    }
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = blocksClasses, onCheckedChange = { blocksClasses = it })
                    Text("Suspende días hábiles de clase")
                }
                if (parsedStart == null || !endDateValid) {
                    Text(
                        text = "Ingresá fechas válidas en formato DD-MM-AAAA.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.error
                    )
                }
            }
        },
        confirmButton = {
            Button(
                enabled = canSave,
                onClick = {
                    if (parsedStart != null) {
                        val startIso = CalendarMath.formatIso(parsedStart)
                        val endIso = parsedEnd?.let { CalendarMath.formatIso(it) }
                        onSave(
                            CalendarEvent(
                                id = existingEvent?.id ?: "ev-${System.currentTimeMillis()}",
                                date = startIso,
                                endDate = endIso,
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
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                if (onDelete != null) {
                    TextButton(onClick = onDelete) {
                        Text("Eliminar", color = MaterialTheme.colorScheme.error)
                    }
                }
                TextButton(onClick = onDismiss) { Text("Cancelar") }
            }
        }
    )
}

@Composable
private fun AddQuickCourseDialog(
    initialDateIso: String,
    existingPeriods: List<CoursePeriod>,
    events: List<CalendarEvent>,
    onDismiss: () -> Unit,
    onSave: (CoursePeriod) -> Unit
) {
    var name by remember { mutableStateOf("Cursado ${existingPeriods.size + 1}") }
    var startStr by remember { mutableStateOf(CalendarMath.formatDdMmYyyy(initialDateIso)) }
    var endStr by remember { mutableStateOf(CalendarMath.formatDdMmYyyy(initialDateIso)) }
    var mode by remember { mutableStateOf(PeriodPlanMode.BY_HOURS) }
    var dailyHours by remember { mutableStateOf("3") }
    var targetHours by remember { mutableStateOf("90") }
    var color by remember { mutableStateOf(PeriodColorKey.entries[existingPeriods.size % PeriodColorKey.entries.size]) }
    var avoidOthers by remember { mutableStateOf(true) }

    val parsedStart = CalendarMath.parseDate(startStr)
    val parsedEnd = CalendarMath.parseDate(endStr)
    val draftPeriod = remember(name, startStr, endStr, mode, dailyHours, targetHours, color, avoidOthers) {
        if (parsedStart == null || (mode == PeriodPlanMode.BY_DATES && parsedEnd == null)) null
        else CoursePeriod(
            id = "draft-${System.currentTimeMillis()}",
            name = name.trim().ifBlank { "Cursado" },
            color = color,
            mode = mode,
            startDate = CalendarMath.formatIso(parsedStart),
            fixedEndDate = if (mode == PeriodPlanMode.BY_DATES && parsedEnd != null) CalendarMath.formatIso(parsedEnd) else null,
            dailyHours = dailyHours.toDoubleOrNull()?.coerceAtLeast(0.5) ?: 3.0,
            totalTargetHours = targetHours.toDoubleOrNull()?.coerceAtLeast(1.0) ?: 90.0,
            avoidOtherCourses = avoidOthers
        )
    }

    val previewComputed = remember(draftPeriod, existingPeriods, events) {
        if (draftPeriod == null) null
        else CalendarMath.computeAllPeriods(existingPeriods + draftPeriod, events).lastOrNull()
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Agregar cursada desde calendario") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Nombre de la cursada") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = startStr,
                    onValueChange = { startStr = it },
                    label = { Text("Fecha inicio (DD-MM-AAAA)") },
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
                OutlinedTextField(
                    value = dailyHours,
                    onValueChange = { dailyHours = it },
                    label = { Text("Horas por día (ej: 3)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                if (mode == PeriodPlanMode.BY_HOURS) {
                    OutlinedTextField(
                        value = targetHours,
                        onValueChange = { targetHours = it },
                        label = { Text("Horas totales (ej: 90)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    OutlinedTextField(
                        value = endStr,
                        onValueChange = { endStr = it },
                        label = { Text("Fecha fin (DD-MM-AAAA)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = avoidOthers, onCheckedChange = { avoidOthers = it })
                    Text("Respetar feriados y otras cursadas", style = MaterialTheme.typography.bodySmall)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    PeriodColorKey.entries.forEach { c ->
                        Box(
                            modifier = Modifier
                                .size(if (color == c) 28.dp else 22.dp)
                                .clip(CircleShape)
                                .background(c.composeColor)
                                .clickable { color = c }
                        )
                    }
                }
                if (previewComputed != null) {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)
                    ) {
                        Column(modifier = Modifier.padding(10.dp)) {
                            Text(
                                text = "${CalendarMath.formatDdMmYyyy(previewComputed.effectiveStartDate)} → ${CalendarMath.formatDdMmYyyy(previewComputed.effectiveEndDate)}",
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "${previewComputed.businessDaysCount} días · ${previewComputed.totalHoursScheduled} hs" +
                                    (if (previewComputed.skippedHolidays.isNotEmpty()) " · ${previewComputed.skippedHolidays.size} feriados sorteados" else "") +
                                    (if (previewComputed.skippedOtherCourseDaysCount > 0) " · ${previewComputed.skippedOtherCourseDaysCount} días ocupados sorteados" else ""),
                                style = MaterialTheme.typography.bodySmall
                            )
                        }
                    }
                } else {
                    Text(
                        text = "Ingresá fechas válidas en formato DD-MM-AAAA.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.error
                    )
                }
            }
        },
        confirmButton = {
            Button(
                enabled = draftPeriod != null,
                onClick = {
                    draftPeriod?.let {
                        onSave(it.copy(id = "per-${System.currentTimeMillis()}"))
                    }
                }
            ) { Text("Agregar") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancelar") }
        }
    )
}
