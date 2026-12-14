"use server";

import { revalidatePath } from "next/cache";
import { isAdmin, resolveReports, setQuizHidden } from "@/lib/db";

export async function hideQuiz(id: string, hidden: boolean) {
  if (!(await isAdmin())) throw new Error("forbidden");
  await setQuizHidden(id, hidden);
  revalidatePath("/admin");
}

export async function resolveQuiz(id: string) {
  if (!(await isAdmin())) throw new Error("forbidden");
  await resolveReports(id);
  revalidatePath("/admin");
}
