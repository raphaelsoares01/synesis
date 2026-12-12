"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { boardNames, projectHref, type BoardType } from "@/lib/project-types";
import { getProjectSession } from "@/lib/projects";
import { emptyBoard } from "@/components/whiteboard/model";

export async function createBoard(type: BoardType) {
  if (type !== "whiteboard" && type !== "flowchart") return "Modelo inválido.";
  const { supabase, userId } = await getProjectSession();
  const { data, error } = await supabase.from("projects").insert({
    user_id: userId,
    name: boardNames[type],
    type,
    content: emptyBoard(),
  }).select("id").single();

  if (error || !data) return "Não foi possível criar o projeto. Tente novamente.";
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/projects");
  redirect(projectHref(data.id));
}
