# CicloHábil — Planificador Escolar (Web + App Android & Widget)

Herramienta integral para gestionar calendarios escolares centrados en **días hábiles de lunes a viernes**, con opacado de feriados y fines de semana, contador de días hábiles y planificación de múltiples períodos de cursado por horas diarias.

## Estructura del repositorio

- **`/` (Raíz — App Web + Backend):**
  - Frontend en **React + Vite + TypeScript + Tailwind CSS** (`src/`).
  - Servidor **Express** (`server.ts`) con endpoint `POST /api/parse-calendar` para extraer fechas, feriados, recesos y períodos desde PDFs, imágenes o planillas usando Gemini (`@google/genai`).
- **`android/` (App Android Nativa + Widget):**
  - Proyecto nativo en **Kotlin + Jetpack Compose + Jetpack Glance** (`app.ciclohabil`).
  - Incluye widget de pantalla de inicio con semana comenzando el **domingo** (`D L M M J V S`), días hábiles destacados, feriados/fines de semana opacados y cambio de mes con botones `<`, `>` y `Hoy`.
  - Importación **100% offline** de planillas `.csv` y `.xlsx`, y soporte opcional para `.pdf`/imágenes vía Gemini API Key o conectando al backend `server.ts`.

---

## App Android (`android/`)

### Funcionalidades principales
- **Widget nativo (Jetpack Glance):** vista mensual comenzando en domingo, foco en lunes a viernes, temas Claro / Oscuro / Azul y navegación rápida entre meses.
- **Planificador de cursados:** calcula la fecha exacta de finalización según horas diarias (ej. `3 hs/día` hasta completar `90` o `180` horas), saltando feriados y fines de semana, con encadenamiento automático entre períodos.
- **Contador de días hábiles:** calcula días hábiles, fines de semana, feriados excluidos y carga horaria total entre dos fechas.
- **Importación:** lectura offline de `.csv` y `.xlsx`, más integración opcional con Gemini o `server.ts` para PDFs e imágenes.

### Compilar el APK

```bash
cd android
./gradlew assembleDebug
```

El APK generado queda en `android/app/build/outputs/apk/debug/app-debug.apk`.
Para más detalles de la app móvil, ver [`android/README.md`](android/README.md).

---

## App Web (`src/` y `server.ts`)

```bash
npm install
npm run dev
```

Requiere definir `GEMINI_API_KEY` en `.env` para usar el análisis de PDFs/imágenes en `/api/parse-calendar`.
