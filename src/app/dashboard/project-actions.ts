"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { newWhiteboardName, projectHref } from "@/lib/project-types";
import { getProjectSession } from "@/lib/projects";
import { emptyBoard } from "@/components/whiteboard/model";

export async function createWhiteboard() {
  const { supabase, userId } = await getProjectSession();
  const { data, error } = await supabase.from("projects").insert({
    user_id: userId,
    name: newWhiteboardName,
    type: "whiteboard",
    content: emptyBoard(),
  }).select("id").single();

  if (error || !data) return "Não foi possível criar a Whiteboard. Tente novamente.";
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/projects");
  redirect(projectHref(data.id));
}
