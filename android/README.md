# CicloHábil — App Android y Widget de Calendario Escolar

Aplicación nativa para Android (**Kotlin + Jetpack Compose + Jetpack Glance**) diseñada para visualizar y planificar calendarios escolares centrados en **días hábiles de lunes a viernes**, con widget de pantalla de inicio y carga desde planillas o PDF.

## Características principales

- **Widget nativo en pantalla de inicio (Jetpack Glance):**
  - Semana organizada **comenzando el día domingo** (`D L M M J V S`).
  - Foco en **días hábiles (lunes a viernes)**, opacando sábados, domingos, feriados, recesos y jornadas sin clases.
  - Navegación rápida entre meses con botones `<`, `>` y `Hoy`.
  - Tres temas configurables desde la app: **Claro**, **Oscuro** y **Azul**.
- **Planificador de cursados por horas diarias:**
  - Calcula automáticamente la fecha de finalización según carga horaria diaria (ej. `3 hs/día` hasta completar `90 hs` o `180 hs`), saltando fines de semana y días bloqueados.
  - Permite programar varios períodos al año y **encadenar** un cursado automáticamente al finalizar el anterior (con días hábiles de pausa opcionales).
- **Contador de días hábiles:**
  - Calcula días hábiles, fines de semana, feriados excluidos y carga horaria estimada entre dos fechas.
- **Importación de calendarios:**
  - **100% offline** para planillas `.csv` y `.xlsx` (lector nativo ligero sin dependencias pesadas).
  - Soporte opcional para **PDF e imágenes** configurando una `GEMINI_API_KEY` o la URL del servidor backend (`server.ts`) en la pestaña **Importar**.
  - Alta rápida de eventos/feriados manuales y restauración del calendario de ejemplo `2026–2027`.

## Estructura del proyecto

- `app/src/main/java/app/ciclohabil/data/` — Modelos (`Models.kt`), datos iniciales (`DefaultCalendarData.kt`) y persistencia sincronizada con el widget (`CalendarRepository.kt`).
- `app/src/main/java/app/ciclohabil/domain/` — Motor de cálculo de días hábiles y cursados (`CalendarMath.kt`) e importador CSV/XLSX/PDF (`CalendarImporter.kt`).
- `app/src/main/java/app/ciclohabil/widget/` — Widget de pantalla de inicio en Jetpack Glance (`SchoolCalendarWidget.kt`).
- `app/src/main/java/app/ciclohabil/ui/` — Pantallas en Jetpack Compose (`CalendarScreen.kt`, `PeriodsScreen.kt`, `CounterScreen.kt`, `ImportSettingsScreen.kt`).

## Requisitos y compilación

- **Android Studio** (con Android SDK 35 y JDK 17).
- `minSdk`: 26 (Android 8.0+) · `targetSdk` / `compileSdk`: 35.

Para compilar el APK de prueba desde la terminal:

```bash
./gradlew assembleDebug
```

El APK generado se guarda en:
`app/build/outputs/apk/debug/app-debug.apk`
