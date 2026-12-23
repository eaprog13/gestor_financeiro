// Implementações em memória dos ports (src/core/ports/repositories.ts),
// usadas só nos testes dos services (categoryService.test.ts,
// expenseService.test.ts). Validam o contrato dos ports e a lógica de
// negócio sem precisar de uma ligação real ao Supabase.

import type { Dependencias } from "@/core/deps";
import type { Category, Expense, Profile, RecurringExpense } from "@/core/types";
import type { CategoryFields, ExpenseFields, ExpenseOrigin, NewCategory, RecurringFields } from "@/core/ports/repositories";

let contador = 0;
function novoId() {
  contador += 1;
  return `id-${contador}`;
}

export class RepositorioCategoriaFalso {
  categorias: Category[] = [];

  async listar() {
    return [...this.categorias].sort((a, b) => a.order - b.order);
  }
  async obterPorId(id: string) {
    return this.categorias.find((c) => c.id === id) ?? null;
  }
  async obterPorNome(name: string) {
    return this.categorias.find((c) => c.name.toLowerCase() === name.toLowerCase()) ?? null;
  }
  async contar() {
    return this.categorias.length;
  }
  async criar(dados: NewCategory): Promise<Category> {
    const category: Category = {
      id: novoId(),
      name: dados.name,
      icon: dados.icon,
      color: dados.color,
      isDefault: dados.isDefault ?? false,
      order: dados.order,
      budget: dados.budget ?? null,
      createdAt: new Date(),
    };
    this.categorias.push(category);
    return category;
  }
  async atualizar(id: string, dados: CategoryFields): Promise<Category> {
    const category = this.categorias.find((c) => c.id === id);
    if (!category) throw new Error("categoria não encontrada");
    Object.assign(category, dados);
    return category;
  }
  async reordenar(ids: string[]) {
    for (const [indice, id] of ids.entries()) {
      const category = this.categorias.find((c) => c.id === id);
      if (category) category.order = indice;
    }
  }
  async remover(id: string) {
    this.categorias = this.categorias.filter((c) => c.id !== id);
  }
}

export class RepositorioDespesaFalso {
  despesas: Expense[] = [];

  async listar() {
    return [...this.despesas].sort((a, b) => b.date.getTime() - a.date.getTime());
  }
  async obterPorId(id: string) {
    return this.despesas.find((e) => e.id === id) ?? null;
  }
  async contarPorCategoria(categoryId: string) {
    return this.despesas.filter((e) => e.categoryId === categoryId).length;
  }
  async criar(dados: ExpenseFields & ExpenseOrigin & { id?: string }): Promise<Expense> {
    if (dados.id && this.despesas.some((e) => e.id === dados.id)) throw new Error("id duplicado");
    const expense: Expense = {
      id: dados.id ?? novoId(),
      amount: dados.amount,
      note: dados.note ?? null,
      date: dados.date,
      categoryId: dados.categoryId,
      createdAt: new Date(),
      createdBy: dados.createdBy ?? null,
      recurringId: dados.recurringId ?? null,
    };
    this.despesas.push(expense);
    return expense;
  }
  async atualizar(id: string, dados: ExpenseFields): Promise<Expense> {
    const expense = this.despesas.find((e) => e.id === id);
    if (!expense) throw new Error("despesa não encontrada");
    Object.assign(expense, { ...dados, note: dados.note ?? null });
    return expense;
  }
  async remover(id: string) {
    this.despesas = this.despesas.filter((e) => e.id !== id);
  }
}

export class RepositorioDespesaFixaFalso {
  fixas: RecurringExpense[] = [];

  async listar() {
    return [...this.fixas].sort((a, b) => a.dayOfMonth - b.dayOfMonth);
  }
  async obterPorId(id: string) {
    return this.fixas.find((f) => f.id === id) ?? null;
  }
  async criar(dados: RecurringFields): Promise<RecurringExpense> {
    const fixa: RecurringExpense = { id: novoId(), ...dados, note: dados.note ?? null, createdAt: new Date() };
    this.fixas.push(fixa);
    return fixa;
  }
  async atualizar(id: string, dados: RecurringFields): Promise<RecurringExpense> {
    const fixa = this.fixas.find((f) => f.id === id);
    if (!fixa) throw new Error("despesa fixa não encontrada");
    Object.assign(fixa, { ...dados, note: dados.note ?? null });
    return fixa;
  }
  async remover(id: string) {
    this.fixas = this.fixas.filter((f) => f.id !== id);
  }
}

export function criarDependenciasFalsas(membros: Profile[] = []): Dependencias {
  const categorias = new RepositorioCategoriaFalso();
  const despesas = new RepositorioDespesaFalso();
  return {
    categorias,
    despesas,
    despesasFixas: new RepositorioDespesaFixaFalso(),
    // Só obterPorId (usado ao repor uma despesa apagada, para validar o
    // autor) — userService tem os seus próprios fakes de perfis em
    // src/core/services/userService.test.ts.
    perfis: { obterPorId: async (id: string) => membros.find((m) => m.id === id) ?? null } as Dependencias["perfis"],
    identidade: {} as Dependencias["identidade"],
  };
}
