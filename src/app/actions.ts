"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import { obterContentor } from "@/composition/container";
import { atualizarCategoria, criarCategoria, reordenarCategorias, removerCategoria } from "@/core/services/categoryService";
import { atualizarDespesa, criarDespesa, removerDespesa, restaurarDespesa } from "@/core/services/expenseService";
import { atualizarCategoryView } from "@/core/services/userService";
import { requireSession, destroySession } from "@/lib/auth/session";
import { categorySchema, categoryViewSchema, expenseSchema, idSchema, restoreExpenseSchema } from "@/lib/validation";
import { formatCurrency } from "@/lib/format";

function revalidateAll() {
  revalidatePath("/");
  revalidatePath("/historico");
  revalidatePath("/categorias");
  revalidatePath("/metricas");
}

/** Despesa guardada ao meio-dia (ver schema.sql) — nunca escorrega de dia por causa do fuso. */
function aoMeioDia(data: string) {
  return new Date(`${data}T12:00:00`);
}

function lerDespesa(formData: FormData) {
  return expenseSchema.safeParse({
    categoryId: formData.get("categoryId"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    note: formData.get("note"),
  });
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

export type ExpenseFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  /** Id da despesa criada — para o "Anular" do aviso de sucesso. */
  expenseId?: string;
};

export async function createExpense(
  _prevState: ExpenseFormState,
  formData: FormData,
): Promise<ExpenseFormState> {
  const session = await requireSession();
  const parsed = lerDespesa(formData);

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Dados inválidos.",
    };
  }

  const { categoryId, amount, date, note } = parsed.data;
  const resultado = await criarDespesa(obterContentor(), {
    categoryId,
    amount,
    note,
    date: aoMeioDia(date),
    createdBy: session.sub,
  });

  if (!resultado.ok) {
    return { status: "error", message: resultado.message };
  }

  revalidateAll();

  return {
    status: "success",
    message: `${formatCurrency(amount)} em ${resultado.categoryName}`,
    expenseId: resultado.expense.id,
  };
}

export async function updateExpense(id: string, formData: FormData): Promise<ExpenseFormState> {
  await requireSession();
  if (!idSchema.safeParse(id).success) return { status: "error", message: "Despesa inválida." };

  const parsed = lerDespesa(formData);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const { categoryId, amount, date, note } = parsed.data;
  const resultado = await atualizarDespesa(obterContentor(), id, { categoryId, amount, note, date: aoMeioDia(date) });
  if (!resultado.ok) return { status: "error", message: resultado.message };

  revalidateAll();
  return { status: "success", message: `${formatCurrency(amount)} em ${resultado.categoryName}` };
}

/** O que o browser guarda de uma despesa apagada, para a poder repor ("Anular"). */
export type DeletedExpense = {
  id: string;
  categoryId: string;
  amount: number;
  date: string;
  note: string | null;
  createdBy: string | null;
  recurringId: string | null;
};

export async function deleteExpense(id: string): Promise<{ ok: boolean; deleted?: DeletedExpense }> {
  await requireSession();
  // os argumentos de uma Server Action vêm do browser: só UUIDs chegam à base de dados
  if (!idSchema.safeParse(id).success) return { ok: false };
  const removida = await removerDespesa(obterContentor(), id);
  revalidateAll();
  if (!removida) return { ok: true };
  return {
    ok: true,
    deleted: {
      id: removida.id,
      categoryId: removida.categoryId,
      amount: removida.amount,
      date: format(removida.date, "yyyy-MM-dd"),
      note: removida.note,
      createdBy: removida.createdBy,
      recurringId: removida.recurringId,
    },
  };
}

export async function restoreExpense(despesa: DeletedExpense): Promise<{ ok: boolean; message?: string }> {
  await requireSession();
  // vem do browser: as mesmas regras de uma despesa nova (a data incluída)
  const parsed = restoreExpenseSchema.safeParse(despesa);
  if (!parsed.success) return { ok: false, message: "Não foi possível repor a despesa." };

  const { id, categoryId, amount, date, note, createdBy, recurringId } = parsed.data;
  const resultado = await restaurarDespesa(obterContentor(), id, {
    categoryId,
    amount,
    note,
    date: aoMeioDia(date),
    createdBy,
    recurringId,
  });
  if (!resultado.ok) return { ok: false, message: resultado.message };

  revalidateAll();
  return { ok: true };
}

export type CategoryFormState = {
  status: "idle" | "error" | "success";
  message?: string;
};

function lerCategoria(formData: FormData) {
  return categorySchema.safeParse({
    name: formData.get("name"),
    icon: formData.get("icon"),
    color: formData.get("color"),
    budget: formData.get("budget"),
  });
}

export async function createCategory(
  _prevState: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  await requireSession();
  const parsed = lerCategoria(formData);

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Dados inválidos.",
    };
  }

  const resultado = await criarCategoria(obterContentor(), parsed.data);
  if (!resultado.ok) {
    return { status: "error", message: resultado.message };
  }

  revalidateAll();

  return { status: "success", message: `Categoria "${resultado.category.name}" criada.` };
}

export async function updateCategory(
  id: string,
  _prevState: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  await requireSession();
  if (!idSchema.safeParse(id).success) {
    return { status: "error", message: "Categoria inválida." };
  }
  const parsed = lerCategoria(formData);

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Dados inválidos.",
    };
  }

  const resultado = await atualizarCategoria(obterContentor(), id, parsed.data);
  if (!resultado.ok) {
    return { status: "error", message: resultado.message };
  }

  revalidateAll();

  return { status: "success", message: `Categoria "${resultado.category.name}" atualizada.` };
}

export async function reorderCategories(ids: string[]): Promise<{ ok: boolean; message?: string }> {
  await requireSession();
  if (!Array.isArray(ids) || ids.length > 500 || !ids.every((id) => idSchema.safeParse(id).success)) {
    return { ok: false, message: "Categorias inválidas." };
  }
  const resultado = await reordenarCategorias(obterContentor(), ids);
  if (!resultado.ok) {
    return { ok: false, message: resultado.message };
  }

  revalidateAll();
  return { ok: true };
}

export async function deleteCategory(
  id: string,
): Promise<{ ok: boolean; message?: string }> {
  await requireSession();
  if (!idSchema.safeParse(id).success) {
    return { ok: false, message: "Categoria inválida." };
  }
  const resultado = await removerCategoria(obterContentor(), id);
  if (!resultado.ok) {
    return { ok: false, message: resultado.message };
  }

  revalidateAll();
  return { ok: true };
}

/**
 * Guarda a vista escolhida em "Despesas por categoria" (dashboard, ver
 * CategoryViewPicker) como novo valor por defeito — "best effort": a troca
 * de vista em si já aconteceu por navegação (?view=...), isto só faz o
 * dashboard lembrar-se da escolha na próxima visita.
 */
export async function updateCategoryView(view: string): Promise<{ ok: boolean; message?: string }> {
  const session = await requireSession();
  const parsed = categoryViewSchema.safeParse({ view });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Vista inválida." };
  }

  await atualizarCategoryView(obterContentor(), session.sub, parsed.data.view);
  return { ok: true };
}
