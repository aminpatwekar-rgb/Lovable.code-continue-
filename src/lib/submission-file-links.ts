import { supabase } from "@/integrations/supabase/client";

/** Private submission bearer links are valid for at most one minute. */
export async function submissionFileLink(path: string) {
  const { data, error } = await supabase.storage.from("submissions").createSignedUrl(path, 60);
  if (error) throw error;
  return data?.signedUrl ?? "";
}
