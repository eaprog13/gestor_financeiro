"use server";

import { revalidatePath } from "next/cache";
import { obterContentor } from "@/composition/container";
import {
  atualizarDespesaFixa,
  criarDespesaFixa,
  registarDespesaFixa,
  removerDespesaFixa,
} from "@/core/services/recurringService";
import { requireSession } from "@/lib/auth/session";
import { formatCurrency } from "@/lib/format";
import { agora } from "@/lib/tempo";
import { idSchema, recurringSchema, valorOpcionalSchema } from "@/lib/validation";

// Despesas fixas (renda, luz, ginásio...): gerir em /categorias, registar
// com um toque no início — ver src/core/services/recurringService.ts.

function revalidar() {
  revalidatePath("/");
  revalidatePath("/categorias");
  revalidatePath("/historico");
  revalidatePath("/metricas");
}

export type RecurringFormState = { status: "idle" | "error" | "success"; message?: string };

function lerFixa(formData: FormData) {
  return recurringSchema.safeParse({
    categoryId: formData.get("categoryId"),
    amount: formData.get("amount"),
    note: formData.get("note"),
    dayOfMonth: formData.get("dayOfMonth"),
  });
}

export async function createRecurring(formData: FormData): Promise<RecurringFormState> {
  await requireSession();
  const parsed = lerFixa(formData);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const resultado = await criarDespesaFixa(obterContentor(), parsed.data);
  if (!resultado.ok) return { status: "error", message: resultado.message };

  revalidar();
  return { status: "success", message: "Despesa fixa criada." };
}

export async function updateRecurring(id: string, formData: FormData): Promise<RecurringFormState> {
  await requireSession();
  if (!idSchema.safeParse(id).success) return { status: "error", message: "Despesa fixa inválida." };
  const parsed = lerFixa(formData);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const resultado = await atualizarDespesaFixa(obterContentor(), id, parsed.data);
  if (!resultado.ok) return { status: "error", message: resultado.message };

  revalidar();
  return { status: "success", message: "Despesa fixa atualizada." };
}

export async function deleteRecurring(id: string): Promise<{ ok: boolean }> {
  await requireSession();
  if (!idSchema.safeParse(id).success) return { ok: false };
  await removerDespesaFixa(obterContentor(), id);
  revalidar();
  return { ok: true };
}

/** Regista a fixa deste mês. "amount" opcional: valor diferente só este mês (vazio = o habitual). */
export async function registerRecurring(
  id: string,
  amount?: string,
): Promise<{ ok: boolean; message: string; expenseId?: string }> {
  const session = await requireSession();
  if (!idSchema.safeParse(id).success) return { ok: false, message: "Despesa fixa inválida." };
  const valor = valorOpcionalSchema.safeParse(amount);
  if (!valor.success) return { ok: false, message: valor.error.issues[0]?.message ?? "Valor inválido." };

  const resultado = await registarDespesaFixa(obterContentor(), id, {
    agora: agora(),
    createdBy: session.sub,
    amount: valor.data,
  });
  if (!resultado.ok) return { ok: false, message: resultado.message };

  revalidar();
  return {
    ok: true,
    message: `${formatCurrency(resultado.expense.amount)} em ${resultado.categoryName}`,
    expenseId: resultado.expense.id,
  };
}
