package app.ciclohabil.domain

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import android.util.Base64
import android.util.Xml
import app.ciclohabil.data.CalendarEvent
import app.ciclohabil.data.CoursePeriod
import app.ciclohabil.data.DayEventCategory
import app.ciclohabil.data.PeriodColorKey
import app.ciclohabil.data.PeriodPlanMode
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import org.xmlpull.v1.XmlPullParser
import java.io.BufferedReader
import java.io.InputStream
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.zip.ZipInputStream

data class ImportResult(
    val calendarName: String? = null,
    val events: List<CalendarEvent> = emptyList(),
    val suggestedPeriods: List<CoursePeriod> = emptyList(),
    val message: String = ""
)

object CalendarImporter {

    fun getFileName(context: Context, uri: Uri): String {
        context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
            val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (idx >= 0 && cursor.moveToFirst()) {
                return cursor.getString(idx) ?: "archivo"
            }
        }
        return uri.lastPathSegment ?: "archivo"
    }

    suspend fun importFromUri(
        context: Context,
        uri: Uri,
        geminiApiKey: String,
        backendUrl: String
    ): ImportResult = withContext(Dispatchers.IO) {
        val fileName = getFileName(context, uri)
        val mimeType = context.contentResolver.getType(uri) ?: ""
        val lower = fileName.lowercase()

        when {
            lower.endsWith(".csv") || lower.endsWith(".tsv") || mimeType.contains("csv") || mimeType.contains("comma-separated") -> {
                context.contentResolver.openInputStream(uri)?.use { stream ->
                    val text = BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).readText()
                    parseCsvText(text, fileName)
                } ?: throw IllegalStateException("No se pudo abrir el archivo CSV.")
            }
            lower.endsWith(".xlsx") || mimeType.contains("spreadsheetml") -> {
                context.contentResolver.openInputStream(uri)?.use { stream ->
                    val rows = readXlsxRows(stream)
                    parseTableRows(rows, fileName)
                } ?: throw IllegalStateException("No se pudo abrir el archivo Excel (.xlsx).")
            }
            else -> {
                val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                    ?: throw IllegalStateException("No se pudo leer el archivo seleccionado.")
                val effectiveMime = mimeType.ifBlank {
                    when {
                        lower.endsWith(".pdf") -> "application/pdf"
                        lower.endsWith(".png") -> "image/png"
                        lower.endsWith(".jpg") || lower.endsWith(".jpeg") -> "image/jpeg"
                        else -> "application/pdf"
                    }
                }
                val base64 = Base64.encodeToString(bytes, Base64.NO_WRAP)

                when {
                    backendUrl.isNotBlank() -> callBackendParser(backendUrl, base64, effectiveMime, fileName)
                    geminiApiKey.isNotBlank() -> callGeminiDirect(geminiApiKey, base64, effectiveMime, fileName)
                    else -> throw IllegalStateException(
                        "Para importar PDFs o imágenes automáticamente configura tu Gemini API Key o URL de servidor en Ajustes. También puedes importar archivos .CSV o .XLSX 100% offline."
                    )
                }
            }
        }
    }

    fun parseCsvText(text: String, fileName: String): ImportResult {
        val lines = text.lines().filter { it.isNotBlank() }
        if (lines.isEmpty()) return ImportResult(message = "El archivo CSV está vacío.")
        val separator = if (lines.first().count { it == ';' } >= lines.first().count { it == ',' }) ';' else ','
        val rows = lines.map { line -> splitCsvLine(line, separator) }
        return parseTableRows(rows, fileName)
    }

    private fun splitCsvLine(line: String, sep: Char): List<String> {
        val out = mutableListOf<String>()
        val sb = StringBuilder()
        var inQuotes = false
        for (ch in line) {
            when {
                ch == '"' -> inQuotes = !inQuotes
                ch == sep && !inQuotes -> {
                    out.add(sb.toString().trim())
                    sb.clear()
                }
                else -> sb.append(ch)
            }
        }
        out.add(sb.toString().trim())
        return out
    }

    private fun parseTableRows(rows: List<List<String>>, fileName: String): ImportResult {
        if (rows.isEmpty()) return ImportResult(message = "La planilla no contiene filas.")
        val header = rows.first().map { it.lowercase().trim() }
        val hasHeader = header.any {
            it.contains("fecha") || it.contains("date") || it.contains("motivo") || it.contains("titulo") || it.contains("evento")
        }
        val dataRows = if (hasHeader) rows.drop(1) else rows

        val dateIdx = if (hasHeader) header.indexOfFirst { it == "fecha" || it == "date" || it.contains("inicio") }.takeIf { it >= 0 } ?: 0 else 0
        val endIdx = if (hasHeader) header.indexOfFirst { it.contains("fin") || it.contains("end") } else 1
        val titleIdx = if (hasHeader) header.indexOfFirst { it.contains("motivo") || it.contains("titulo") || it.contains("desc") || it.contains("evento") || it.contains("title") }.takeIf { it >= 0 } ?: 2 else 2
        val catIdx = if (hasHeader) header.indexOfFirst { it.contains("cat") } else 3
        val blockIdx = if (hasHeader) header.indexOfFirst { it.contains("bloq") } else 4

        val events = mutableListOf<CalendarEvent>()
        dataRows.forEachIndexed { idx, cols ->
            val rawDate = cols.getOrNull(dateIdx)?.let(::normalizeDateString) ?: return@forEachIndexed
            val rawEnd = if (endIdx >= 0) cols.getOrNull(endIdx)?.let(::normalizeDateString) else null
            val title = cols.getOrNull(titleIdx)?.takeIf { it.isNotBlank() } ?: "Evento escolar"
            val cat = DayEventCategory.fromKey(cols.getOrNull(catIdx))
            val blockStr = cols.getOrNull(blockIdx)?.lowercase()?.trim() ?: ""
            val blocks = if (blockStr.isNotEmpty()) {
                blockStr !in listOf("no", "false", "0")
            } else {
                cat != DayEventCategory.INICIO_FIN
            }

            events.add(
                CalendarEvent(
                    id = "imp-${System.currentTimeMillis()}-$idx",
                    date = rawDate,
                    endDate = rawEnd,
                    title = title,
                    category = cat,
                    blocksClasses = blocks
                )
            )
        }

        return ImportResult(
            calendarName = fileName.substringBeforeLast('.'),
            events = events,
            message = "Se importaron ${events.size} eventos desde $fileName."
        )
    }

    /** Lector ligero de .xlsx usando ZipInputStream + XmlPullParser sin librerías pesadas */
    private fun readXlsxRows(inputStream: InputStream): List<List<String>> {
        val sharedStrings = mutableListOf<String>()
        var sheetXmlBytes: ByteArray? = null

        ZipInputStream(inputStream).use { zip ->
            var entry = zip.nextEntry
            while (entry != null) {
                when (entry.name) {
                    "xl/sharedStrings.xml" -> {
                        val bytes = zip.readBytes()
                        sharedStrings.addAll(parseSharedStrings(bytes))
                    }
                    "xl/worksheets/sheet1.xml" -> {
                        sheetXmlBytes = zip.readBytes()
                    }
                }
                entry = zip.nextEntry
            }
        }

        val sheetBytes = sheetXmlBytes ?: return emptyList()
        return parseSheetXml(sheetBytes, sharedStrings)
    }

    private fun parseSharedStrings(xmlBytes: ByteArray): List<String> {
        val list = mutableListOf<String>()
        val parser = Xml.newPullParser()
        parser.setInput(xmlBytes.inputStream(), "UTF-8")
        var insideSi = false
        val current = StringBuilder()
        var eventType = parser.eventType
        while (eventType != XmlPullParser.END_DOCUMENT) {
            when (eventType) {
                XmlPullParser.START_TAG -> {
                    if (parser.name == "si") {
                        insideSi = true
                        current.clear()
                    } else if (insideSi && parser.name == "t") {
                        current.append(parser.nextText())
                    }
                }
                XmlPullParser.END_TAG -> {
                    if (parser.name == "si" && insideSi) {
                        list.add(current.toString())
                        insideSi = false
                    }
                }
            }
            eventType = parser.next()
        }
        return list
    }

    private fun parseSheetXml(xmlBytes: ByteArray, sharedStrings: List<String>): List<List<String>> {
        val rows = mutableListOf<List<String>>()
        val parser = Xml.newPullParser()
        parser.setInput(xmlBytes.inputStream(), "UTF-8")
        var currentRow = mutableListOf<String>()
        var cellType = ""
        var cellRef = ""
        var eventType = parser.eventType

        while (eventType != XmlPullParser.END_DOCUMENT) {
            when (eventType) {
                XmlPullParser.START_TAG -> {
                    when (parser.name) {
                        "row" -> currentRow = mutableListOf()
                        "c" -> {
                            cellType = parser.getAttributeValue(null, "t") ?: ""
                            cellRef = parser.getAttributeValue(null, "r") ?: ""
                        }
                        "v" -> {
                            val rawVal = parser.nextText()
                            val colIndex = columnIndexFromRef(cellRef)
                            while (currentRow.size < colIndex) currentRow.add("")
                            val resolved = when (cellType) {
                                "s" -> sharedStrings.getOrNull(rawVal.toIntOrNull() ?: -1) ?: ""
                                else -> maybeExcelSerialToDate(rawVal)
                            }
                            currentRow.add(resolved)
                        }
                        "t" -> {
                            val rawVal = parser.nextText()
                            val colIndex = columnIndexFromRef(cellRef)
                            while (currentRow.size < colIndex) currentRow.add("")
                            currentRow.add(rawVal)
                        }
                    }
                }
                XmlPullParser.END_TAG -> {
                    if (parser.name == "row" && currentRow.any { it.isNotBlank() }) {
                        rows.add(currentRow)
                    }
                }
            }
            eventType = parser.next()
        }
        return rows
    }

    private fun columnIndexFromRef(ref: String): Int {
        var col = 0
        for (ch in ref) {
            if (ch.isLetter()) {
                col = col * 26 + (ch.uppercaseChar() - 'A' + 1)
            } else break
        }
        return (col - 1).coerceAtLeast(0)
    }

    private fun maybeExcelSerialToDate(raw: String): String {
        val num = raw.toDoubleOrNull()
        // Fechas Excel modernas entre 2000 y 2050 (~36526 a ~55000)
        if (num != null && num in 36526.0..55000.0 && !raw.contains(".")) {
            val base = LocalDate.of(1899, 12, 30)
            return base.plusDays(num.toLong()).format(DateTimeFormatter.ISO_LOCAL_DATE)
        }
        return raw
    }

    private fun normalizeDateString(raw: String): String? {
        val trimmed = raw.trim()
        if (Regex("""^\d{4}-\d{2}-\d{2}$""").matches(trimmed)) return trimmed
        val dmy = Regex("""^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})$""").find(trimmed)
        if (dmy != null) {
            val d = dmy.groupValues[1].toInt()
            val m = dmy.groupValues[2].toInt()
            val y = dmy.groupValues[3].toInt()
            return try {
                LocalDate.of(y, m, d).format(DateTimeFormatter.ISO_LOCAL_DATE)
            } catch (_: Exception) {
                null
            }
        }
        return null
    }

    private fun callBackendParser(
        backendUrl: String,
        base64: String,
        mimeType: String,
        fileName: String
    ): ImportResult {
        val cleanUrl = backendUrl.trimEnd('/') + "/api/parse-calendar"
        val body = JSONObject().apply {
            put("fileBase64", base64)
            put("mimeType", mimeType)
            put("fileName", fileName)
            put("defaultYear", LocalDate.now().year)
        }
        val conn = (URL(cleanUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 20000
            readTimeout = 45000
            doOutput = true
            setRequestProperty("Content-Type", "application/json; charset=UTF-8")
        }
        OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
        val code = conn.responseCode
        val text = (if (code in 200..299) conn.inputStream else conn.errorStream)
            ?.bufferedReader()?.readText() ?: "{}"
        if (code !in 200..299) {
            throw IllegalStateException("Error del servidor ($code): $text")
        }
        return parseAiJsonResponse(text, fileName)
    }

    private fun callGeminiDirect(
        apiKey: String,
        base64: String,
        mimeType: String,
        fileName: String
    ): ImportResult {
        val endpoint =
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$apiKey"
        val year = LocalDate.now().year
        val prompt = """
            Analiza este calendario escolar ($fileName) y extrae todas las fechas en JSON.
            Año de referencia: $year.
            Devuelve un objeto JSON con:
            - calendarName (string)
            - year (int)
            - events: array de {date: "YYYY-MM-DD", endDate: "YYYY-MM-DD" opcional, title: string, category: "feriado"|"receso"|"jornada"|"examen"|"inicio_fin"}
            - suggestedPeriods: array opcional de {name: string, startDate: "YYYY-MM-DD", endDate: "YYYY-MM-DD" opcional}
        """.trimIndent()

        val payload = JSONObject().apply {
            put("contents", JSONArray().put(JSONObject().apply {
                put("parts", JSONArray().apply {
                    put(JSONObject().put("inlineData", JSONObject().apply {
                        put("mimeType", mimeType)
                        put("data", base64)
                    }))
                    put(JSONObject().put("text", prompt))
                })
            }))
            put("generationConfig", JSONObject().apply {
                put("responseMimeType", "application/json")
            })
        }

        val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 20000
            readTimeout = 45000
            doOutput = true
            setRequestProperty("Content-Type", "application/json; charset=UTF-8")
        }
        OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(payload.toString()) }
        val code = conn.responseCode
        val raw = (if (code in 200..299) conn.inputStream else conn.errorStream)
            ?.bufferedReader()?.readText() ?: "{}"
        if (code !in 200..299) {
            throw IllegalStateException("Error de Gemini ($code): $raw")
        }
        val root = JSONObject(raw)
        val jsonText = root.getJSONArray("candidates")
            .getJSONObject(0)
            .getJSONObject("content")
            .getJSONArray("parts")
            .getJSONObject(0)
            .getString("text")
        return parseAiJsonResponse(jsonText, fileName)
    }

    private fun parseAiJsonResponse(jsonStr: String, fileName: String): ImportResult {
        val obj = JSONObject(jsonStr)
        val calName = obj.optString("calendarName", fileName.substringBeforeLast('.'))
        val evArr = obj.optJSONArray("events") ?: JSONArray()
        val events = buildList {
            for (i in 0 until evArr.length()) {
                val e = evArr.getJSONObject(i)
                val cat = DayEventCategory.fromKey(e.optString("category"))
                add(
                    CalendarEvent(
                        id = "ai-${System.currentTimeMillis()}-$i",
                        date = e.getString("date"),
                        endDate = e.optString("endDate").takeIf { it.isNotBlank() && it != "null" },
                        title = e.getString("title"),
                        category = cat,
                        blocksClasses = cat != DayEventCategory.INICIO_FIN
                    )
                )
            }
        }
        val perArr = obj.optJSONArray("suggestedPeriods") ?: JSONArray()
        val periods = buildList {
            val colors = PeriodColorKey.entries
            for (i in 0 until perArr.length()) {
                val p = perArr.getJSONObject(i)
                val endDate = p.optString("endDate").takeIf { it.isNotBlank() && it != "null" }
                add(
                    CoursePeriod(
                        id = "ai-per-${System.currentTimeMillis()}-$i",
                        name = p.getString("name"),
                        color = colors[i % colors.size],
                        mode = if (endDate != null) PeriodPlanMode.BY_DATES else PeriodPlanMode.BY_HOURS,
                        startDate = p.getString("startDate"),
                        fixedEndDate = endDate,
                        dailyHours = 3.0,
                        totalTargetHours = 90.0
                    )
                )
            }
        }
        return ImportResult(
            calendarName = calName,
            events = events,
            suggestedPeriods = periods,
            message = "IA extrajo ${events.size} eventos y ${periods.size} períodos."
        )
    }

    fun buildTemplateCsv(): String = buildString {
        appendLine("Fecha,FechaFin,Motivo,Categoria,BloqueaClases")
        appendLine("2027-03-01,,Inicio de Ciclo Lectivo,inicio_fin,NO")
        appendLine("2027-03-24,,Día Nacional de la Memoria,feriado,SI")
        appendLine("2027-04-02,,Día del Veterano y Malvinas,feriado,SI")
        appendLine("2027-05-25,,Día de la Revolución de Mayo,feriado,SI")
        appendLine("2027-07-12,2027-07-23,Receso Invernal,receso,SI")
        appendLine("2027-08-16,,Paso a la Inmortalidad del Gral. San Martín,feriado,SI")
    }
}
