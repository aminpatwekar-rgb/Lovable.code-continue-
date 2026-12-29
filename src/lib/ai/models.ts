// One place for Gemini model choice. Called only from server functions; holds no secrets.
const env = (name: string, fallback: string) => process.env[name]?.trim() || fallback;

export const textModels = () => [
  ...new Set([
    env("GEMINI_TEXT_MODEL", "gemini-3.5-flash-lite"),
    env("GEMINI_TEXT_FALLBACK_MODEL", "gemini-3.8-flash"),
  ]),
];
export const visionModels = () => [env("GEMINI_VISION_MODEL", "gemini-3.8-flash")];

export const modelUrl = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

/** Moves to the next model only on a 5xx or output that is not JSON. Logs no content. */
export async function geminiWithFallback(
  task: string,
  models: string[],
  init: RequestInit,
): Promise<Response> {
  let response!: Response;
  for (const [index, model] of models.entries()) {
    const started = Date.now();
    const hasNext = index < models.length - 1;
    response = await fetch(modelUrl(model), init);
    const body = response.ok ? await response.clone().json().catch(() => null) : null;
    console.info("[ONYX] AI request", {
      task,
      model,
      status: response.status,
      durationMs: Date.now() - started,
      inputTokens: body?.usageMetadata?.promptTokenCount ?? null,
      outputTokens: body?.usageMetadata?.candidatesTokenCount ?? null,
    });
    if (!hasNext || (!response.ok && response.status < 500)) break;
    if (response.ok) {
      const text: string =
        body?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
      try {
        JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
        break;
      } catch {
        continue;
      }
    }
  }
  return response;
}
