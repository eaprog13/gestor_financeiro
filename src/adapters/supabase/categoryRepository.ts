import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CategoryFields, RepositorioCategoria, NewCategory } from "@/core/ports/repositories";
import type { Category } from "@/core/types";
import { paraCategoria } from "@/adapters/supabase/categoryRow";

/** "%" e "_" são curingas no ILIKE — escapados para o nome valer só por si. */
function semCuringas(texto: string) {
  return texto.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export class RepositorioCategoriaSupabase implements RepositorioCategoria {
  constructor(private readonly bd: SupabaseClient) {}

  async listar(): Promise<Category[]> {
    const { data, error } = await this.bd.from("categories").select("*").order("sort_order", { ascending: true });
    if (error) throw new Error(`[categories.listar] ${error.message}`);
    return (data ?? []).map(paraCategoria);
  }

  async obterPorId(id: string): Promise<Category | null> {
    const { data, error } = await this.bd.from("categories").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(`[categories.obterPorId] ${error.message}`);
    return data ? paraCategoria(data) : null;
  }

  async obterPorNome(name: string): Promise<Category | null> {
    // ILIKE sem curingas = igualdade sem distinguir maiúsculas/minúsculas;
    // limit(1) e não maybeSingle(): se já existirem "Casa" e "casa" (criadas
    // antes desta regra), maybeSingle() rebentava com "várias linhas".
    const { data, error } = await this.bd.from("categories").select("*").ilike("name", semCuringas(name)).limit(1);
    if (error) throw new Error(`[categories.obterPorNome] ${error.message}`);
    return data?.[0] ? paraCategoria(data[0]) : null;
  }

  async contar(): Promise<number> {
    const { count, error } = await this.bd.from("categories").select("id", { count: "exact", head: true });
    if (error) throw new Error(`[categories.contar] ${error.message}`);
    return count ?? 0;
  }

  async criar(dados: NewCategory): Promise<Category> {
    const { data, error } = await this.bd
      .from("categories")
      .insert({
        name: dados.name,
        icon: dados.icon,
        color: dados.color,
        is_default: dados.isDefault ?? false,
        sort_order: dados.order,
        // só escrito quando há orçamento: assim criar categorias continua a
        // funcionar mesmo antes de a coluna "budget" existir (schema.sql)
        ...(dados.budget ? { budget: dados.budget } : {}),
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(`[categories.criar] ${error?.message}`);
    return paraCategoria(data);
  }

  async atualizar(id: string, dados: CategoryFields): Promise<Category> {
    const { data, error } = await this.bd
      .from("categories")
      .update({ name: dados.name, icon: dados.icon, color: dados.color, budget: dados.budget })
      .eq("id", id)
      .select("*")
      .single();
    if (error || !data) throw new Error(`[categories.atualizar] ${error?.message}`);
    return paraCategoria(data);
  }

  async reordenar(ids: string[]): Promise<void> {
    // Um update por categoria (não há upsert em lote com valores diferentes
    // por linha no cliente JS do Supabase sem RPC) — para o número de
    // categorias desta app (dezenas, não milhares), é simples e rápido
    // que chegue.
    const resultados = await Promise.all(
      ids.map((id, indice) => this.bd.from("categories").update({ sort_order: indice }).eq("id", id))
    );
    const comErro = resultados.find((r) => r.error);
    if (comErro?.error) throw new Error(`[categories.reordenar] ${comErro.error.message}`);
  }

  async remover(id: string): Promise<void> {
    const { error } = await this.bd.from("categories").delete().eq("id", id);
    if (error) throw new Error(`[categories.remover] ${error.message}`);
  }
}
