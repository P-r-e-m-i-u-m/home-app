"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { finishShopping, setChecked, undoShopping, type FinishResult } from "@/lib/shopping";

async function email(): Promise<string> {
  const e = (await auth())?.user?.email;
  if (!e) redirect("/login");
  return e;
}

export async function setCheckedAction(kind: "item" | "project", id: string, checked: boolean) {
  await email();
  await setChecked(getDb(), kind === "project" ? "project" : "item", id, checked);
  revalidatePath("/inventory/shopping");
}

export async function finishAction(store: string, total: string): Promise<FinishResult> {
  const paidBy = await email();
  const result = await finishShopping(getDb(), { store, total, paidBy });
  revalidatePath("/", "layout");
  return result;
}

export async function undoAction(undoId: string): Promise<boolean> {
  await email();
  const ok = await undoShopping(getDb(), undoId);
  revalidatePath("/", "layout");
  return ok;
}
