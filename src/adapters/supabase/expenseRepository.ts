import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExpenseFields, ExpenseOrigin, RepositorioDespesa } from "@/core/ports/repositories";
import type { Expense } from "@/core/types";

type LinhaDespesa = {
  id: string;
  amount: number | string;
  note: string | null;
  date: string;
  category_id: string;
  created_at: string;
  created_by: string | null;
  recurring_id: string | null;
};

/** Só as colunas usadas — sem o join "category:categories(*)" de antes: as
 * categorias já vêm carregadas à parte e juntam-se em memória (src/lib/data.ts). */
const COLUNAS = "id, amount, note, date, category_id, created_at, created_by, recurring_id";

/** O PostgREST do Supabase devolve no máximo 1000 linhas por pedido
 * ("Max rows" nas definições da API) — sem paginar, as métricas e o
 * histórico perdiam as despesas mais antigas sem aviso nenhum. */
const TAMANHO_PAGINA = 1000;

function paraDespesa(linha: LinhaDespesa): Expense {
  return {
    id: linha.id,
    amount: Number(linha.amount),
    note: linha.note,
    date: new Date(linha.date),
    categoryId: linha.category_id,
    createdAt: new Date(linha.created_at),
    createdBy: linha.created_by ?? null,
    recurringId: linha.recurring_id ?? null,
  };
}

function paraLinha(dados: ExpenseFields) {
  return {
    category_id: dados.categoryId,
    amount: dados.amount,
    date: dados.date.toISOString(),
    note: dados.note ?? null,
  };
}

export class RepositorioDespesaSupabase implements RepositorioDespesa {
  constructor(private readonly bd: SupabaseClient) {}

  async listar(): Promise<Expense[]> {
    const todas: Expense[] = [];
    for (let inicio = 0; ; inicio += TAMANHO_PAGINA) {
      const { data, error } = await this.bd
        .from("expenses")
        .select(COLUNAS)
        .order("date", { ascending: false })
        // desempate estável: sem ele, duas despesas com a mesma data podiam
        // trocar de página entre pedidos (aparecer duas vezes ou nenhuma)
        .order("id", { ascending: true })
        .range(inicio, inicio + TAMANHO_PAGINA - 1);
      if (error) throw new Error(`[expenses.listar] ${error.message}`);
      const linhas = (data ?? []) as LinhaDespesa[];
      todas.push(...linhas.map(paraDespesa));
      if (linhas.length < TAMANHO_PAGINA) return todas;
    }
  }

  async obterPorId(id: string): Promise<Expense | null> {
    const { data, error } = await this.bd.from("expenses").select(COLUNAS).eq("id", id).maybeSingle();
    if (error) throw new Error(`[expenses.obterPorId] ${error.message}`);
    return data ? paraDespesa(data as LinhaDespesa) : null;
  }

  async contarPorCategoria(categoryId: string): Promise<number> {
    const { count, error } = await this.bd
      .from("expenses")
      .select("id", { count: "exact", head: true })
      .eq("category_id", categoryId);
    if (error) throw new Error(`[expenses.contarPorCategoria] ${error.message}`);
    return count ?? 0;
  }

  async criar(dados: ExpenseFields & ExpenseOrigin & { id?: string }): Promise<Expense> {
    const { data, error } = await this.bd
      .from("expenses")
      .insert({
        ...(dados.id ? { id: dados.id } : {}),
        ...paraLinha(dados),
        created_by: dados.createdBy ?? null,
        recurring_id: dados.recurringId ?? null,
      })
      .select(COLUNAS)
      .single();
    if (error || !data) throw new Error(`[expenses.criar] ${error?.message}`);
    return paraDespesa(data as LinhaDespesa);
  }

  async atualizar(id: string, dados: ExpenseFields): Promise<Expense> {
    const { data, error } = await this.bd
      .from("expenses")
      .update(paraLinha(dados))
      .eq("id", id)
      .select(COLUNAS)
      .single();
    if (error || !data) throw new Error(`[expenses.atualizar] ${error?.message}`);
    return paraDespesa(data as LinhaDespesa);
  }

  async remover(id: string): Promise<void> {
    const { error } = await this.bd.from("expenses").delete().eq("id", id);
    if (error) throw new Error(`[expenses.remover] ${error.message}`);
  }
}
