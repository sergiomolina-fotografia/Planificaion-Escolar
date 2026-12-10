import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY no está configurada en el entorno del servidor.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractGeminiErrorDetails(err: unknown): {
  status: number;
  codeStr?: string;
  message: string;
} {
  const anyErr = err as {
    status?: number;
    code?: number;
    message?: string;
    error?: { code?: number; message?: string; status?: string };
  };

  if (anyErr?.error && typeof anyErr.error === "object") {
    return {
      status: anyErr.error.code || 500,
      codeStr: anyErr.error.status,
      message: anyErr.error.message || "Error al consultar el modelo.",
    };
  }

  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof anyErr?.message === "string"
        ? anyErr.message
        : "Error inesperado al analizar el calendario.";

  // @google/genai sometimes embeds JSON inside err.message
  const jsonStart = rawMessage.indexOf("{");
  if (jsonStart >= 0) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error) {
        return {
          status: parsed.error.code || 500,
          codeStr: parsed.error.status,
          message: parsed.error.message || rawMessage,
        };
      }
    } catch {
      // ignore JSON parse errors
    }
  }

  return {
    status: anyErr?.status || anyErr?.code || 500,
    message: rawMessage,
  };
}

function isTransientError(status: number, codeStr?: string, msg?: string): boolean {
  if (status === 503 || status === 429 || status === 500) return true;
  const upper = `${codeStr || ""} ${msg || ""}`.toUpperCase();
  return (
    upper.includes("UNAVAILABLE") ||
    upper.includes("HIGH DEMAND") ||
    upper.includes("OVERLOADED") ||
    upper.includes("TRY AGAIN")
  );
}

async function generateCalendarWithRetry(
  ai: GoogleGenAI,
  parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>,
  schemaConfig: Record<string, unknown>
) {
  const attempts: Array<{ model: string; delayMs: number }> = [
    { model: "gemini-4-hydrogen", delayMs: 0 },
    { model: "gemini-4-hydrogen", delayMs: 1200 },
    { model: "gemini-4-hydrogen", delayMs: 2500 },
    { model: "gemini-3.5-flash-lite", delayMs: 1000 },
    { model: "gemini-3.5-flash-lite", delayMs: 2200 },
  ];

  let lastErr: unknown;

  for (let i = 0; i < attempts.length; i++) {
    const { model, delayMs } = attempts[i];
    if (delayMs > 0) {
      await sleep(delayMs);
    }

    try {
      return await ai.models.generateContent({
        model,
        contents: { parts },
        config: schemaConfig,
      });
    } catch (err: unknown) {
      lastErr = err;
      const details = extractGeminiErrorDetails(err);
      const transient = isTransientError(
        details.status,
        details.codeStr,
        details.message
      );
      if (!transient || i === attempts.length - 1) {
        throw err;
      }
      console.warn(
        `Transient Gemini error (${details.status}) on ${model}, retrying next attempt...`
      );
    }
  }

  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/parse-calendar", async (req, res) => {
    try {
      const { fileBase64, mimeType, textContent, fileName, defaultYear } = req.body as {
        fileBase64?: string;
        mimeType?: string;
        textContent?: string;
        fileName?: string;
        defaultYear?: number;
      };

      if (!fileBase64 && !textContent) {
        return res.status(400).json({
          error: "Debes enviar un archivo PDF/imagen o contenido de planilla para analizar.",
        });
      }

      const ai = getAiClient();
      const targetYear = defaultYear || new Date().getFullYear();

      const promptText = `Analiza este documento de calendario escolar (${fileName || "documento"}) y extrae con máxima precisión todas las fechas relevantes en formato JSON.
Año de referencia si algún mes no indica año explícito: ${targetYear}.

Reglas de extracción:
1. Extrae TODOS los días feriados nacionales, provinciales o locales, asuetos, días no laborables y jornadas docentes/institucionales (estas suspenden o modifican días hábiles de cursado).
2. Si aparece un rango de fechas (por ejemplo, "Receso invernal del 13 al 24 de julio" o "Vacaciones de invierno"), devuelve "date" con el inicio (YYYY-MM-DD) y "endDate" con el fin (YYYY-MM-DD), y category "receso".
3. Categorías permitidas en "events":
   - "feriado": Feriado nacional, puente o día no laborable oficial.
   - "receso": Vacaciones / receso escolar / receso invernal o de verano.
   - "jornada": Jornada institucional, capacitación docente o asueto escolar sin dictado de clases.
   - "examen": Mesas de examen o períodos evaluativos sin cursado normal.
   - "inicio_fin": Inicio o finalización de ciclo lectivo / cuatrimestre.
4. Además, si el documento menciona períodos lectivos o cuatrimestres (ej. 1° Cuatrimestre, 2° Cuatrimestre, Trimestre, Módulo), inclúyelos en "suggestedPeriods".
5. Todas las fechas deben estar estrictamente en formato YYYY-MM-DD.`;

      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];

      if (fileBase64 && mimeType) {
        parts.push({
          inlineData: {
            mimeType,
            data: fileBase64,
          },
        });
      }

      if (textContent) {
        parts.push({
          text: `Contenido tabular extraído de la planilla:\n\n${textContent.slice(0, 80000)}`,
        });
      }

      parts.push({ text: promptText });

      const response = await generateCalendarWithRetry(ai, parts, {
        systemInstruction:
          "Eres un extractor experto de calendarios escolares y académicos en español. Devuelve únicamente datos reales presentes en el archivo adjunto, en formato JSON válido con fechas YYYY-MM-DD.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            calendarName: {
              type: Type.STRING,
              description: "Nombre o título detectado del calendario escolar.",
            },
            year: {
              type: Type.INTEGER,
              description: "Año principal del calendario escolar.",
            },
            events: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  date: {
                    type: Type.STRING,
                    description: "Fecha de inicio en formato YYYY-MM-DD.",
                  },
                  endDate: {
                    type: Type.STRING,
                    description: "Fecha de fin opcional en formato YYYY-MM-DD si es un rango o receso.",
                  },
                  title: {
                    type: Type.STRING,
                    description: "Nombre o motivo del feriado, receso o evento escolar.",
                  },
                  category: {
                    type: Type.STRING,
                    description: "Una de: feriado, receso, jornada, examen, inicio_fin.",
                  },
                },
                required: ["date", "title", "category"],
              },
            },
            suggestedPeriods: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: {
                    type: Type.STRING,
                    description: "Nombre del período o cuatrimestre.",
                  },
                  startDate: {
                    type: Type.STRING,
                    description: "Fecha de inicio YYYY-MM-DD.",
                  },
                  endDate: {
                    type: Type.STRING,
                    description: "Fecha de finalización YYYY-MM-DD si aparece.",
                  },
                },
                required: ["name", "startDate"],
              },
            },
          },
          required: ["calendarName", "year", "events"],
        },
      });

      const rawText = (response?.text ?? "{}").trim();
      const parsed = JSON.parse(rawText);
      return res.json(parsed);
    } catch (err: unknown) {
      const details = extractGeminiErrorDetails(err);
      console.error("Error in /api/parse-calendar:", err);

      if (details.status === 503 || details.codeStr === "UNAVAILABLE") {
        return res.status(503).json({
          error:
            "El servicio de lectura de PDFs está con alta demanda temporal en este momento. Esperá unos segundos y tocá Reintentar.",
        });
      }

      if (details.status === 429 || details.codeStr === "RESOURCE_EXHAUSTED") {
        return res.status(429).json({
          error:
            "Se alcanzó el límite temporal de solicitudes para analizar archivos. Intentá nuevamente en unos instantes.",
        });
      }

      if (details.status === 403 || details.status === 400) {
        return res.status(details.status).json({
          error:
            "No se pudo validar la clave de API configurada en Settings > Secrets o el formato del archivo enviado.",
        });
      }

      return res.status(500).json({ error: details.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
