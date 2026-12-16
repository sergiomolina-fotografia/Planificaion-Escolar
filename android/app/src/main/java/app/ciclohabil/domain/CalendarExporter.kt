package app.ciclohabil.domain

import android.content.Context
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebView
import android.webkit.WebViewClient
import app.ciclohabil.data.CalendarEvent
import app.ciclohabil.data.ComputedCoursePeriod
import java.io.OutputStream
import java.time.DayOfWeek
import java.time.YearMonth
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

object CalendarExporter {

    fun resolveTargetYear(events: List<CalendarEvent>, periods: List<ComputedCoursePeriod>): Int {
        val periodYear = periods.firstOrNull()?.let { CalendarMath.parseDate(it.effectiveStartDate)?.year }
        if (periodYear != null) return periodYear
        val eventYear = events.firstOrNull()?.let { CalendarMath.parseDate(it.date)?.year }
        return eventYear ?: java.time.LocalDate.now().year
    }

    fun printAnnualSummary(
        context: Context,
        calendarName: String,
        year: Int,
        events: List<CalendarEvent>,
        computedPeriods: List<ComputedCoursePeriod>
    ) {
        val html = buildPrintHtml(calendarName, year, events, computedPeriods)
        val webView = WebView(context)
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String?) {
                val printManager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager
                    ?: return
                val jobName = "CicloHabil_$year"
                val adapter = view.createPrintDocumentAdapter(jobName)
                printManager.print(
                    jobName,
                    adapter,
                    PrintAttributes.Builder()
                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                        .build()
                )
            }
        }
        webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
    }

    private fun buildPrintHtml(
        calendarName: String,
        year: Int,
        events: List<CalendarEvent>,
        computedPeriods: List<ComputedCoursePeriod>
    ): String {
        val dayMap = CalendarMath.buildBlockedDatesMap(events)
        val monthsHtml = StringBuilder()

        for (m in 1..12) {
            val ym = YearMonth.of(year, m)
            val firstDay = ym.atDay(1)
            val startOffset = CalendarMath.sundayFirstDayIndex(firstDay)
            val totalDays = ym.lengthOfMonth()

            monthsHtml.append("<div class='month-card'>")
            monthsHtml.append("<div class='month-title'>${CalendarMath.MONTH_NAMES_ES[m - 1]} $year</div>")
            monthsHtml.append("<table><thead><tr>")
            CalendarMath.WEEKDAY_HEADERS_SINGLE.forEachIndexed { idx, h ->
                val cls = if (idx == 0 || idx == 6) "wknd-hdr" else "wkdy-hdr"
                monthsHtml.append("<th class='$cls'>$h</th>")
            }
            monthsHtml.append("</tr></thead><tbody>")

            for (week in 0 until 6) {
                val firstCellDay = week * 7 - startOffset + 1
                if (firstCellDay > totalDays) break
                monthsHtml.append("<tr>")
                for (dow in 0 until 7) {
                    val dayNum = week * 7 + dow - startOffset + 1
                    if (dayNum in 1..totalDays) {
                        val date = ym.atDay(dayNum)
                        val iso = CalendarMath.formatIso(date)
                        val isWeekend = date.dayOfWeek == DayOfWeek.SUNDAY || date.dayOfWeek == DayOfWeek.SATURDAY
                        val isBlocked = dayMap[iso]?.isBlocked == true
                        val activePeriod = if (!isWeekend && !isBlocked) {
                            computedPeriods.firstOrNull { it.classDates.contains(iso) }
                        } else null

                        val cellClass = when {
                            isBlocked -> "blocked"
                            isWeekend -> "weekend"
                            activePeriod != null -> "course"
                            else -> "workday"
                        }
                        val styleAttr = if (activePeriod != null) {
                            val hex = "#%06X".format(0xFFFFFF and activePeriod.period.color.colorLong.toInt())
                            " style='background:${hex}22;color:#0B2D5B;font-weight:700;'"
                        } else ""
                        monthsHtml.append("<td class='$cellClass'$styleAttr>$dayNum</td>")
                    } else {
                        monthsHtml.append("<td></td>")
                    }
                }
                monthsHtml.append("</tr>")
            }
            monthsHtml.append("</tbody></table></div>")
        }

        val sortedEvents = events.sortedBy { it.date }
        val eventsRows = if (sortedEvents.isEmpty()) {
            "<tr><td colspan='4'>Sin feriados ni recesos cargados</td></tr>"
        } else {
            sortedEvents.joinToString("") { ev ->
                val range = if (!ev.endDate.isNullOrBlank() && ev.endDate != ev.date) {
                    "${CalendarMath.formatDdMmYyyy(ev.date)} → ${CalendarMath.formatDdMmYyyy(ev.endDate)}"
                } else {
                    CalendarMath.formatDdMmYyyy(ev.date)
                }
                "<tr><td>$range</td><td>${escapeHtml(ev.title)}</td><td>${escapeHtml(ev.category.label)}</td><td>${if (ev.blocksClasses) "Sí" else "No"}</td></tr>"
            }
        }

        val periodRows = if (computedPeriods.isEmpty()) {
            "<tr><td colspan='5'>Sin cursadas programadas</td></tr>"
        } else {
            computedPeriods.joinToString("") { cp ->
                "<tr><td>${escapeHtml(cp.period.name)}</td><td>${CalendarMath.formatDdMmYyyy(cp.effectiveStartDate)}</td><td>${CalendarMath.formatDdMmYyyy(cp.effectiveEndDate)}</td><td>${cp.businessDaysCount}</td><td>${cp.totalHoursScheduled} hs (${cp.period.dailyHours} hs/día)</td></tr>"
            }
        }

        return """
            <!DOCTYPE html>
            <html lang="es">
            <head>
              <meta charset="UTF-8" />
              <style>
                @page { size: A4 portrait; margin: 8mm; }
                body { font-family: sans-serif; color: #0F172A; margin: 0; font-size: 9px; }
                h1 { font-size: 13px; color: #0B2D5B; margin: 0 0 6px 0; }
                h2 { font-size: 10px; color: #0B2D5B; margin: 8px 0 4px 0; border-bottom: 1px solid #CBD5E1; padding-bottom: 2px; }
                .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
                .month-card { border: 1px solid #E2E8F0; border-radius: 6px; padding: 4px; page-break-inside: avoid; }
                .month-title { font-weight: 700; font-size: 9.5px; color: #0B2D5B; text-align: center; margin-bottom: 2px; }
                .month-card table { width: 100%; border-collapse: collapse; text-align: center; }
                .month-card th, .month-card td { padding: 1px 0; font-size: 8px; border-radius: 3px; }
                .wknd-hdr { color: #94A3B8; font-weight: 400; }
                .wkdy-hdr { color: #0B2D5B; font-weight: 700; }
                .weekend { color: #94A3B8; }
                .blocked { background: #FEE2E2; color: #B91C1C; font-weight: 700; }
                .workday { color: #0F172A; }
                table.list { width: 100%; border-collapse: collapse; margin-top: 2px; }
                table.list th, table.list td { border: 1px solid #E2E8F0; padding: 3px 5px; text-align: left; font-size: 8.5px; }
                table.list th { background: #E6EEF6; color: #0B2D5B; }
              </style>
            </head>
            <body>
              <h1>${escapeHtml(calendarName)} — Calendario $year</h1>
              <div class="grid">$monthsHtml</div>
              <h2>Feriados y Recesos (${sortedEvents.size})</h2>
              <table class="list">
                <thead><tr><th>Fecha</th><th>Motivo</th><th>Categoría</th><th>Suspende clases</th></tr></thead>
                <tbody>$eventsRows</tbody>
              </table>
              <h2>Cursadas Programadas (${computedPeriods.size})</h2>
              <table class="list">
                <thead><tr><th>Cursada</th><th>Inicio</th><th>Fin</th><th>Días hábiles</th><th>Carga horaria</th></tr></thead>
                <tbody>$periodRows</tbody>
              </table>
            </body>
            </html>
        """.trimIndent()
    }

    /** Exporta un archivo .xlsx real (compatible con Google Sheets) en una sola hoja: 12 meses (4x3) + feriados + cursadas */
    fun exportGoogleSheetXlsx(
        outputStream: OutputStream,
        calendarName: String,
        year: Int,
        events: List<CalendarEvent>,
        computedPeriods: List<ComputedCoursePeriod>
    ) {
        val sheetXml = buildSheetXml(calendarName, year, events, computedPeriods)
        ZipOutputStream(outputStream).use { zip ->
            writeZipEntry(zip, "[Content_Types].xml", CONTENT_TYPES_XML)
            writeZipEntry(zip, "_rels/.rels", ROOT_RELS_XML)
            writeZipEntry(zip, "xl/workbook.xml", WORKBOOK_XML)
            writeZipEntry(zip, "xl/_rels/workbook.xml.rels", WORKBOOK_RELS_XML)
            writeZipEntry(zip, "xl/styles.xml", STYLES_XML)
            writeZipEntry(zip, "xl/worksheets/sheet1.xml", sheetXml)
        }
    }

    private fun writeZipEntry(zip: ZipOutputStream, name: String, content: String) {
        zip.putNextEntry(ZipEntry(name))
        zip.write(content.toByteArray(Charsets.UTF_8))
        zip.closeEntry()
    }

    private fun buildSheetXml(
        calendarName: String,
        year: Int,
        events: List<CalendarEvent>,
        computedPeriods: List<ComputedCoursePeriod>
    ): String {
        val dayMap = CalendarMath.buildBlockedDatesMap(events)
        // Grid de celdas por (row 1-based, col 1-based) -> Pair(value, styleId)
        val cells = sortedMapOf<Int, MutableMap<Int, Pair<String, Int>>>()
        fun setCell(r: Int, c: Int, value: String, style: Int = 0) {
            cells.getOrPut(r) { sortedMapOf() }[c] = value to style
        }

        setCell(1, 1, "$calendarName — Calendario $year", style = 1)

        // 12 meses en 4 filas x 3 columnas (cada mes ocupa 7 cols + 1 col separadora)
        for (rowBlock in 0 until 4) {
            val baseRow = 3 + rowBlock * 9
            for (colBlock in 0 until 3) {
                val monthIdx = rowBlock * 3 + colBlock + 1
                val baseCol = 1 + colBlock * 8
                val ym = YearMonth.of(year, monthIdx)
                val firstDay = ym.atDay(1)
                val startOffset = CalendarMath.sundayFirstDayIndex(firstDay)
                val totalDays = ym.lengthOfMonth()

                setCell(baseRow, baseCol, "${CalendarMath.MONTH_NAMES_ES[monthIdx - 1]} $year", style = 2)
                for (i in 0 until 7) {
                    setCell(baseRow + 1, baseCol + i, CalendarMath.WEEKDAY_HEADERS_SINGLE[i], style = 3)
                }

                for (week in 0 until 6) {
                    for (dow in 0 until 7) {
                        val dayNum = week * 7 + dow - startOffset + 1
                        if (dayNum in 1..totalDays) {
                            val date = ym.atDay(dayNum)
                            val iso = CalendarMath.formatIso(date)
                            val isWeekend = date.dayOfWeek == DayOfWeek.SUNDAY || date.dayOfWeek == DayOfWeek.SATURDAY
                            val isBlocked = dayMap[iso]?.isBlocked == true
                            val hasCourse = !isWeekend && !isBlocked && computedPeriods.any { it.classDates.contains(iso) }
                            val style = when {
                                isBlocked -> 5
                                isWeekend -> 4
                                hasCourse -> 6
                                else -> 0
                            }
                            setCell(baseRow + 2 + week, baseCol + dow, dayNum.toString(), style = style)
                        }
                    }
                }
            }
        }

        // Listado de Feriados y Recesos
        var row = 40
        setCell(row, 1, "FERIADOS Y RECESOS", style = 1)
        row++
        listOf("Fecha Inicio", "Fecha Fin", "Motivo", "Categoría", "Suspende Clases").forEachIndexed { idx, h ->
            setCell(row, 1 + idx, h, style = 3)
        }
        row++
        val sortedEvents = events.sortedBy { it.date }
        if (sortedEvents.isEmpty()) {
            setCell(row++, 1, "Sin feriados ni recesos cargados", style = 0)
        } else {
            sortedEvents.forEach { ev ->
                setCell(row, 1, CalendarMath.formatDdMmYyyy(ev.date), style = 0)
                setCell(row, 2, ev.endDate?.let { CalendarMath.formatDdMmYyyy(it) } ?: "", style = 0)
                setCell(row, 3, ev.title, style = 0)
                setCell(row, 4, ev.category.label, style = 0)
                setCell(row, 5, if (ev.blocksClasses) "Sí" else "No", style = 0)
                row++
            }
        }

        // Listado de Cursadas
        row++
        setCell(row, 1, "CURSADAS PROGRAMADAS", style = 1)
        row++
        listOf("Nombre", "Inicio", "Fin", "Días Hábiles", "Horas Totales", "Horas/Día").forEachIndexed { idx, h ->
            setCell(row, 1 + idx, h, style = 3)
        }
        row++
        if (computedPeriods.isEmpty()) {
            setCell(row++, 1, "Sin cursadas programadas", style = 0)
        } else {
            computedPeriods.forEach { cp ->
                setCell(row, 1, cp.period.name, style = 0)
                setCell(row, 2, CalendarMath.formatDdMmYyyy(cp.effectiveStartDate), style = 0)
                setCell(row, 3, CalendarMath.formatDdMmYyyy(cp.effectiveEndDate), style = 0)
                setCell(row, 4, cp.businessDaysCount.toString(), style = 0)
                setCell(row, 5, cp.totalHoursScheduled.toString(), style = 0)
                setCell(row, 6, cp.period.dailyHours.toString(), style = 0)
                row++
            }
        }

        val rowsXml = StringBuilder()
        cells.forEach { (rIdx, colsMap) ->
            rowsXml.append("<row r=\"$rIdx\">")
            colsMap.forEach { (cIdx, pair) ->
                val ref = "${colLetter(cIdx)}$rIdx"
                val (value, style) = pair
                val num = value.toIntOrNull()
                if (num != null && rIdx in 5..38 && cIdx <= 23) {
                    rowsXml.append("<c r=\"$ref\" s=\"$style\"><v>$num</v></c>")
                } else {
                    rowsXml.append("<c r=\"$ref\" t=\"inlineStr\" s=\"$style\"><is><t>${escapeXml(value)}</t></is></c>")
                }
            }
            rowsXml.append("</row>")
        }

        return """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>$rowsXml</sheetData>
</worksheet>"""
    }

    private fun colLetter(col1Based: Int): String {
        var n = col1Based
        val sb = StringBuilder()
        while (n > 0) {
            val rem = (n - 1) % 26
            sb.append(('A'.code + rem).toChar())
            n = (n - 1) / 26
        }
        return sb.reverse().toString()
    }

    private fun escapeHtml(s: String): String =
        s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")

    private fun escapeXml(s: String): String =
        escapeHtml(s).replace("'", "&apos;")

    private const val CONTENT_TYPES_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>"""

    private const val ROOT_RELS_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>"""

    private const val WORKBOOK_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Calendario" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>"""

    private const val WORKBOOK_RELS_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>"""

    private const val STYLES_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="5">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Arial"/></font>
    <font><b/><sz val="12"/><color rgb="FF0B2D5B"/><name val="Arial"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>
    <font><sz val="10"/><color rgb="FF94A3B8"/><name val="Arial"/></font>
    <font><b/><sz val="10"/><color rgb="FFB91C1C"/><name val="Arial"/></font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0B2D5B"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE6EEF6"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFCCFBF1"/></patternFill></fill>
  </fills>
  <borders count="1"><border/></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="7">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="0" fontId="1" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="4" fillId="4" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="0" fontId="1" fillId="5" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>"""
}
