// AI credit reserve/settle. Settlement runs with the service role so a browser cannot release its own hold.
export type CreditAction = "quiz_question" | "rubric_generate" | "ai_check" | "handwriting_transcribe";

export async function reserveCredits(
  context: { supabase: any; userId: string },
  action: CreditAction,
  units: number,
  classId: string | null = null,
) {
  const { data, error } = await context.supabase.rpc("reserve_ai_credits", {
    _action: action,
    _units: units,
    _class_id: classId,
  });
  if (error) {
    if (error.message.startsWith("This action needs")) throw new Error(error.message);
    console.error("[ONYX] credit reservation failed", error.code);
    throw new Error("Could not check your AI credits. Please try again shortly.");
  }
  return async (usedUnits: number, model?: string) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const settled = await (supabaseAdmin as any).rpc("settle_ai_credits", {
      _actor: context.userId,
      _ledger_id: data,
      _units: usedUnits,
      _provider: "google-gemini-api",
      _model: model ?? null,
    });
    if (settled.error) console.error("[ONYX] credit settlement failed", settled.error.code);
  };
}
