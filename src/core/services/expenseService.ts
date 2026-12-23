import type { Dependencias } from "@/core/deps";
import type { ExpenseFields, ExpenseOrigin } from "@/core/ports/repositories";
import type { Expense } from "@/core/types";

export type ResultadoCriarDespesa =
  | { ok: true; expense: Expense; categoryName: string }
  | { ok: false; message: string };

export async function criarDespesa(
  dependencias: Dependencias,
  dados: ExpenseFields & ExpenseOrigin
): Promise<ResultadoCriarDespesa> {
  const category = await dependencias.categorias.obterPorId(dados.categoryId);
  if (!category) {
    return { ok: false, message: "Categoria não encontrada." };
  }

  const expense = await dependencias.despesas.criar(dados);
  return { ok: true, expense, categoryName: category.name };
}

export type ResultadoAtualizarDespesa =
  | { ok: true; expense: Expense; categoryName: string }
  | { ok: false; message: string };

export async function atualizarDespesa(
  dependencias: Dependencias,
  id: string,
  dados: ExpenseFields
): Promise<ResultadoAtualizarDespesa> {
  const [existente, category] = await Promise.all([
    dependencias.despesas.obterPorId(id),
    dependencias.categorias.obterPorId(dados.categoryId),
  ]);
  if (!existente) {
    return { ok: false, message: "Esta despesa já não existe — pode ter sido apagada noutro dispositivo." };
  }
  if (!category) {
    return { ok: false, message: "Categoria não encontrada." };
  }

  const expense = await dependencias.despesas.atualizar(id, dados);
  return { ok: true, expense, categoryName: category.name };
}

/** Devolve a despesa apagada (ou null se já não existia) — é o que permite o "Anular". */
export async function removerDespesa(dependencias: Dependencias, id: string): Promise<Expense | null> {
  const existente = await dependencias.despesas.obterPorId(id);
  if (!existente) return null;
  await dependencias.despesas.remover(id);
  return existente;
}

export type ResultadoRestaurarDespesa = { ok: true } | { ok: false; message: string };

/**
 * "Anular" de uma despesa apagada: volta a criá-la com o MESMO id (a lista
 * no ecrã e qualquer link continuam a apontar para ela). Se o id já existir
 * — anular duas vezes — não duplica.
 *
 * Autor e despesa fixa vêm do browser (do que se apagou): só ficam se ainda
 * existirem — um id inventado não passa a "assinar" a despesa.
 */
export async function restaurarDespesa(
  dependencias: Dependencias,
  id: string,
  dados: ExpenseFields & ExpenseOrigin
): Promise<ResultadoRestaurarDespesa> {
  if (await dependencias.despesas.obterPorId(id)) return { ok: true };
  const [category, autor, fixa] = await Promise.all([
    dependencias.categorias.obterPorId(dados.categoryId),
    dados.createdBy ? dependencias.perfis.obterPorId(dados.createdBy) : null,
    dados.recurringId ? dependencias.despesasFixas.obterPorId(dados.recurringId) : null,
  ]);
  if (!category) {
    return { ok: false, message: "A categoria desta despesa já não existe." };
  }
  await dependencias.despesas.criar({
    ...dados,
    id,
    createdBy: autor ? autor.id : null,
    recurringId: fixa ? fixa.id : null,
  });
  return { ok: true };
}
