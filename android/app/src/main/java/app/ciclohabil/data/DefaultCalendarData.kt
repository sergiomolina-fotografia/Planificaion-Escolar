package app.ciclohabil.data

object DefaultCalendarData {

    const val DEFAULT_CALENDAR_NAME = "Calendario Escolar 2026–2027 (Ejemplo)"

    val defaultEvents: List<CalendarEvent> = listOf(
        CalendarEvent("ev-2026-12-08", "2026-12-08", null, "Inmaculada Concepción de María", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2026-12-18", "2026-12-18", null, "Cierre de Ciclo Lectivo 2026", DayEventCategory.INICIO_FIN, false),
        CalendarEvent("ev-2026-12-21", "2026-12-21", "2026-12-31", "Receso de Fin de Año", DayEventCategory.RECESO, true),
        CalendarEvent("ev-2027-01-01", "2027-01-01", null, "Año Nuevo", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2027-02-08", "2027-02-08", "2027-02-09", "Feriado de Carnaval", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2027-02-22", "2027-02-22", "2027-02-26", "Mesas de Examen Febrero", DayEventCategory.EXAMEN, true),
        CalendarEvent("ev-2027-03-01", "2027-03-01", null, "Inicio de Clases", DayEventCategory.INICIO_FIN, false),
        CalendarEvent("ev-2027-03-24", "2027-03-24", null, "Día de la Memoria por la Verdad y la Justicia", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2027-03-26", "2027-03-26", null, "Viernes Santo", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2027-04-02", "2027-04-02", null, "Día del Veterano y de los Caídos en Malvinas", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2027-05-01", "2027-05-01", null, "Día del Trabajador", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2027-05-14", "2027-05-14", null, "Jornada Institucional Docente", DayEventCategory.JORNADA, true),
        CalendarEvent("ev-2027-05-25", "2027-05-25", null, "Día de la Revolución de Mayo", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2027-06-21", "2027-06-21", null, "Paso a la Inmortalidad del Gral. Belgrano", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2027-07-09", "2027-07-09", null, "Día de la Independencia", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2027-07-12", "2027-07-12", "2027-07-23", "Receso Escolar de Invierno", DayEventCategory.RECESO, true),
        CalendarEvent("ev-2027-08-16", "2027-08-16", null, "Paso a la Inmortalidad del Gral. San Martín", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2027-09-11", "2027-09-11", null, "Día del Maestro", DayEventCategory.JORNADA, true),
        CalendarEvent("ev-2027-10-11", "2027-10-11", null, "Día del Respeto a la Diversidad Cultural", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2027-11-22", "2027-11-22", null, "Día de la Soberanía Nacional", DayEventCategory.FERIADO, true),
        CalendarEvent("ev-2027-12-08", "2027-12-08", null, "Inmaculada Concepción de María", DayEventCategory.FERIADO, true)
    )

    val defaultPeriods: List<CoursePeriod> = listOf(
        CoursePeriod(
            id = "per-1",
            name = "Módulo Introductorio",
            color = PeriodColorKey.TEAL,
            mode = PeriodPlanMode.BY_HOURS,
            startDate = "2026-12-01",
            chainFromPrevious = false,
            gapBusinessDays = 0,
            dailyHours = 3.0,
            totalTargetHours = 42.0,
            notes = "Clases de 3 hs/día · Cierre de diciembre"
        ),
        CoursePeriod(
            id = "per-2",
            name = "1° Cursado Cuatrimestral",
            color = PeriodColorKey.COBALT,
            mode = PeriodPlanMode.BY_HOURS,
            startDate = "2027-03-01",
            chainFromPrevious = false,
            gapBusinessDays = 0,
            dailyHours = 3.0,
            totalTargetHours = 180.0,
            notes = "60 días hábiles × 3 hs diarias"
        ),
        CoursePeriod(
            id = "per-3",
            name = "Taller Intensivo de Invierno",
            color = PeriodColorKey.AMBER,
            mode = PeriodPlanMode.BY_HOURS,
            startDate = "2027-06-01",
            chainFromPrevious = true,
            gapBusinessDays = 1,
            dailyHours = 4.0,
            totalTargetHours = 48.0,
            notes = "Encadenado automáticamente al finalizar el 1° Cursado"
        ),
        CoursePeriod(
            id = "per-4",
            name = "2° Cursado Cuatrimestral",
            color = PeriodColorKey.EMERALD,
            mode = PeriodPlanMode.BY_HOURS,
            startDate = "2027-07-26",
            chainFromPrevious = true,
            gapBusinessDays = 2,
            dailyHours = 3.0,
            totalTargetHours = 180.0,
            notes = "Salta automáticamente el receso invernal y feriados"
        )
    )
}
