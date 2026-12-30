import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

function useCredits(classId: string | null = null) {
  return useQuery({
    queryKey: ["ai-credits", classId],
    staleTime: 0,
    refetchInterval: 15000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_ai_credit_summary", { _class_id: classId });
      if (error) throw error;
      return data;
    },
  });
}

export function CreditHint({ cost, classId }: { cost: number; classId?: string | null | undefined }) {
  const { data } = useCredits(classId ?? null);
  return (
    <p className="mt-1 text-xs text-muted-foreground">
      {cost} credits{data && !data.exempt ? ` · ${data.remaining} left` : ""}
    </p>
  );
}

const LABELS: Record<string, string> = {
  quiz_question: "Quiz questions",
  rubric_generate: "Rubrics",
  ai_check: "AI-writing checks",
  handwriting_transcribe: "Handwriting",
};

export function AiCreditMeter() {
  const { data } = useCredits();
  const client = useQueryClient();
  if (!data || data.exempt) return null;
  const teachers = new Map<string, string>(data.usage.map((u: any) => [u.teacher_id, u.teacher ?? "Teacher"]));
  async function saveCap(teacherId: string, value: string) {
    const { data: auth } = await supabase.auth.getUser();
    const table = (supabase as any).from("ai_credit_caps");
    const key = { owner_id: auth.user?.id, teacher_id: teacherId };
    const { error } = value === "" ? await table.delete().match(key) : await table.upsert({ ...key, monthly_cap: Math.max(0, Math.floor(Number(value))) });
    if (error) window.alert("Could not save the limit.");
    client.invalidateQueries({ queryKey: ["ai-credits"] });
  }
  return (
    <section className="mt-4 rounded-lg border border-border p-4 text-sm">
      <h3 className="font-semibold">AI credits</h3>
      <p>{data.remaining} left · {data.used} used · {data.allowance} a month{data.rollover ? ` · ${data.rollover} carried over` : ""}</p>
      <p className="text-muted-foreground">Resets {data.resets}</p>
      {data.usage.map((u: any, i: number) => (
        <p key={i}>{LABELS[u.action]} · {u.teacher ?? "Teacher"} · {u.class ?? "No class"}: {u.credits}</p>
      ))}
      {data.owner && [...teachers].map(([id, name]) => (
        <label key={id} className="mt-2 flex items-center gap-2">
          Monthly limit for {name}
          <input type="number" min={0} placeholder="None" defaultValue={data.caps[id] ?? ""} onBlur={(e) => saveCap(id, e.target.value)} className="w-24 rounded border border-border bg-background px-2 py-1" />
        </label>
      ))}
    </section>
  );
}
