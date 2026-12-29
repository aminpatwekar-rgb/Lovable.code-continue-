import { supabase } from "@/integrations/supabase/client";

/** Classmate displays receive names only, never private account details. */
export async function fetchProfileSummaries(ids: string[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  const summaries: { id: string; full_name: string }[] = [];
  for (let offset = 0; offset < unique.length; offset += 500) {
    const { data, error } = await supabase.rpc("get_profile_summaries", {
      _ids: unique.slice(offset, offset + 500),
    });
    if (error) throw error;
    summaries.push(...(data ?? []));
  }
  return summaries;
}
