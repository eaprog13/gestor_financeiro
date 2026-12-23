import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RecurringFields, RepositorioDespesaFixa } from "@/core/ports/repositories";
import type { RecurringExpense } from "@/core/types";

type LinhaDespesaFixa = {
  id: string;
  category_id: string;
  amount: number | string;
  note: string | null;
  day_of_month: number;
  created_at: string;
};

function paraDespesaFixa(linha: LinhaDespesaFixa): RecurringExpense {
  return {
    id: linha.id,
    categoryId: linha.category_id,
    amount: Number(linha.amount),
    note: linha.note,
    dayOfMonth: linha.day_of_month,
    createdAt: new Date(linha.created_at),
  };
}

function paraLinha(dados: RecurringFields) {
  return {
    category_id: dados.categoryId,
    amount: dados.amount,
    note: dados.note ?? null,
    day_of_month: dados.dayOfMonth,
  };
}

export class RepositorioDespesaFixaSupabase implements RepositorioDespesaFixa {
  constructor(private readonly bd: SupabaseClient) {}

  async listar(): Promise<RecurringExpense[]> {
    const { data, error } = await this.bd
      .from("recurring_expenses")
      .select("*")
      .order("day_of_month", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw new Error(`[recurring_expenses.listar] ${error.message}`);
    return (data ?? []).map(paraDespesaFixa);
  }

  async obterPorId(id: string): Promise<RecurringExpense | null> {
    const { data, error } = await this.bd.from("recurring_expenses").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(`[recurring_expenses.obterPorId] ${error.message}`);
    return data ? paraDespesaFixa(data) : null;
  }

  async criar(dados: RecurringFields): Promise<RecurringExpense> {
    const { data, error } = await this.bd.from("recurring_expenses").insert(paraLinha(dados)).select("*").single();
    if (error || !data) throw new Error(`[recurring_expenses.criar] ${error?.message}`);
    return paraDespesaFixa(data);
  }

  async atualizar(id: string, dados: RecurringFields): Promise<RecurringExpense> {
    const { data, error } = await this.bd
      .from("recurring_expenses")
      .update(paraLinha(dados))
      .eq("id", id)
      .select("*")
      .single();
    if (error || !data) throw new Error(`[recurring_expenses.atualizar] ${error?.message}`);
    return paraDespesaFixa(data);
  }

  async remover(id: string): Promise<void> {
    const { error } = await this.bd.from("recurring_expenses").delete().eq("id", id);
    if (error) throw new Error(`[recurring_expenses.remover] ${error.message}`);
  }
}
