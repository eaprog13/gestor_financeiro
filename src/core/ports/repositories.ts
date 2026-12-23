// Ports (contratos) de acesso a dados. O núcleo do negócio (core/services,
// e as páginas/actions que só usam services) depende apenas destas
// interfaces — nunca de um SDK de base de dados concreto. Para trocar de
// base de dados, escreve-se uma nova implementação em src/adapters/ e
// liga-se em src/composition/container.ts — nada mais muda.

import type { Category, Expense, Profile, RecurringExpense } from "@/core/types";

/** Campos editáveis de uma categoria (formulários de /categorias). */
export type CategoryFields = {
  name: string;
  icon: string;
  color: string;
  /** Orçamento mensal em euros; null = sem orçamento. */
  budget: number | null;
};

export type NewCategory = Omit<CategoryFields, "budget"> & {
  budget?: number | null;
  isDefault?: boolean;
  order: number;
};

export interface RepositorioCategoria {
  listar(): Promise<Category[]>;
  obterPorId(id: string): Promise<Category | null>;
  /** Sem distinguir maiúsculas/minúsculas: "supermercado" colide com "Supermercado". */
  obterPorNome(name: string): Promise<Category | null>;
  contar(): Promise<number>;
  criar(dados: NewCategory): Promise<Category>;
  atualizar(id: string, dados: CategoryFields): Promise<Category>;
  /** Novo "order" de cada categoria = a sua posição em "ids" (0, 1, 2, ...) — vem do arrastar no registo rápido. */
  reordenar(ids: string[]): Promise<void>;
  remover(id: string): Promise<void>;
}

export type ExpenseFields = {
  categoryId: string;
  amount: number;
  date: Date;
  note?: string;
};

/** Só ao criar: quem registou e, se veio de uma despesa fixa, qual. Editar não mexe nisto. */
export type ExpenseOrigin = {
  createdBy?: string | null;
  recurringId?: string | null;
};

export interface RepositorioDespesa {
  /**
   * TODAS as despesas, por data desc, sem a categoria embutida (as páginas
   * já carregam as categorias à parte e juntam-nas em memória — ver
   * src/lib/data.ts). A implementação tem de paginar: o Supabase corta
   * cada resposta em 1000 linhas por omissão.
   */
  listar(): Promise<Expense[]>;
  obterPorId(id: string): Promise<Expense | null>;
  /** Quantas despesas usam esta categoria — usado para impedir apagar categorias em uso. */
  contarPorCategoria(categoryId: string): Promise<number>;
  /** "id" só ao restaurar uma despesa acabada de apagar ("Anular"), para voltar a ser a mesma. */
  criar(dados: ExpenseFields & ExpenseOrigin & { id?: string }): Promise<Expense>;
  atualizar(id: string, dados: ExpenseFields): Promise<Expense>;
  remover(id: string): Promise<void>;
}

export type RecurringFields = {
  categoryId: string;
  amount: number;
  note?: string;
  dayOfMonth: number;
};

export interface RepositorioDespesaFixa {
  /** Por dia do mês, depois por data de criação. */
  listar(): Promise<RecurringExpense[]>;
  obterPorId(id: string): Promise<RecurringExpense | null>;
  criar(dados: RecurringFields): Promise<RecurringExpense>;
  atualizar(id: string, dados: RecurringFields): Promise<RecurringExpense>;
  remover(id: string): Promise<void>;
}

export interface RepositorioPerfil {
  listar(): Promise<Profile[]>;
  obterPorId(id: string): Promise<Profile | null>;
  obterPorEmail(email: string): Promise<Profile | null>;
  atualizar(id: string, dados: { name: string }): Promise<Profile>;
  atualizarTema(id: string, theme: string): Promise<Profile>;
  atualizarColorScheme(id: string, colorScheme: string): Promise<Profile>;
  atualizarCategoryView(id: string, categoryView: string): Promise<Profile>;
}
