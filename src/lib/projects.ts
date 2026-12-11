import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const getProjectSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) redirect("/login");
  return { supabase, userId: data.claims.sub, claims: data.claims };
});

const summaryFields = "id,name,type,updated_at,created_at";

export async function listProjects(offset: number, limit: number) {
  const { supabase, userId } = await getProjectSession();
  return supabase.from("projects").select(summaryFields)
    .eq("user_id", userId)
    .order("updated_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false })
    .range(offset, offset + limit - 1);
}

export async function getProject(id: string) {
  const { supabase, userId } = await getProjectSession();
  return supabase.from("projects").select(`${summaryFields},content`)
    .eq("user_id", userId).eq("id", id).maybeSingle();
}
