import { addMonths, getDate, startOfMonth } from "date-fns";
import type { Dependencias } from "@/core/deps";
import type { RecurringFields } from "@/core/ports/repositories";
import type { Expense, RecurringExpense } from "@/core/types";

export type ResultadoDespesaFixa = { ok: true; recurring: RecurringExpense } | { ok: false; message: string };

async function categoriaExiste(dependencias: Dependencias, categoryId: string) {
  return (await dependencias.categorias.obterPorId(categoryId)) !== null;
}

export async function criarDespesaFixa(dependencias: Dependencias, dados: RecurringFields): Promise<ResultadoDespesaFixa> {
  if (!(await categoriaExiste(dependencias, dados.categoryId))) return { ok: false, message: "Categoria não encontrada." };
  return { ok: true, recurring: await dependencias.despesasFixas.criar(dados) };
}

export async function atualizarDespesaFixa(
  dependencias: Dependencias,
  id: string,
  dados: RecurringFields,
): Promise<ResultadoDespesaFixa> {
  if (!(await dependencias.despesasFixas.obterPorId(id))) return { ok: false, message: "Esta despesa fixa já não existe." };
  if (!(await categoriaExiste(dependencias, dados.categoryId))) return { ok: false, message: "Categoria não encontrada." };
  return { ok: true, recurring: await dependencias.despesasFixas.atualizar(id, dados) };
}

/** Apaga só a fixa: as despesas já registadas a partir dela ficam no histórico. */
export async function removerDespesaFixa(dependencias: Dependencias, id: string): Promise<void> {
  await dependencias.despesasFixas.remover(id);
}

/**
 * Data com que se regista a fixa deste mês: o dia em que costuma ser paga,
 * se já passou; senão hoje (paga mais cedo). Nunca no futuro.
 */
export function dataDoRegisto(fixa: RecurringExpense, agora: Date): Date {
  const dia = Math.min(fixa.dayOfMonth, getDate(agora));
  return new Date(agora.getFullYear(), agora.getMonth(), dia, 12, 0, 0);
}

/** A despesa deste mês que veio desta fixa, se já foi registada. */
export function registoDoMes(fixa: RecurringExpense, despesas: Expense[], agora: Date): Expense | null {
  const inicio = startOfMonth(agora);
  const fim = addMonths(inicio, 1);
  return despesas.find((d) => d.recurringId === fixa.id && d.date >= inicio && d.date < fim) ?? null;
}

export type ResultadoRegistarFixa =
  | { ok: true; expense: Expense; categoryName: string }
  | { ok: false; message: string };

/**
 * "Registar" a fixa deste mês: cria a despesa ligada a ela. Recusa se a
 * deste mês já existir: um segundo toque, ou outro membro que a registe
 * depois, recebe "já está registada" em vez de a duplicar. (Dois pedidos no
 * mesmo instante ainda podiam passar os dois — numa família não acontece, e
 * a duplicada apaga-se no histórico.)
 */
export async function registarDespesaFixa(
  dependencias: Dependencias,
  id: string,
  dados: { agora: Date; createdBy: string; amount?: number },
): Promise<ResultadoRegistarFixa> {
  const fixa = await dependencias.despesasFixas.obterPorId(id);
  if (!fixa) return { ok: false, message: "Esta despesa fixa já não existe." };
  const category = await dependencias.categorias.obterPorId(fixa.categoryId);
  if (!category) return { ok: false, message: "A categoria desta despesa fixa já não existe." };

  if (registoDoMes(fixa, await dependencias.despesas.listar(), dados.agora)) {
    return { ok: false, message: "Já está registada este mês." };
  }

  const expense = await dependencias.despesas.criar({
    categoryId: fixa.categoryId,
    // valor diferente só este mês (conta da luz mais cara) sem mudar a fixa
    amount: dados.amount ?? fixa.amount,
    note: fixa.note ?? undefined,
    date: dataDoRegisto(fixa, dados.agora),
    createdBy: dados.createdBy,
    recurringId: fixa.id,
  });
  return { ok: true, expense, categoryName: category.name };
}
