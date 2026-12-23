// Tipos de domínio. Independentes de Prisma/Supabase — os adapters é que
// convertem as linhas da base de dados (snake_case) para estas formas.

export type Category = {
  id: string;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
  order: number;
  /** Orçamento mensal em euros — null quando a categoria não tem orçamento. */
  budget: number | null;
  createdAt: Date;
};

export type Expense = {
  id: string;
  amount: number;
  note: string | null;
  date: Date;
  categoryId: string;
  createdAt: Date;
  /** Id do membro que a registou — null nas despesas antigas. */
  createdBy: string | null;
  /** Despesa fixa de onde veio (ver RecurringExpense) — null nas normais. */
  recurringId: string | null;
};

export type ExpenseWithCategory = Expense & { category: Category };

/** Despesa fixa mensal (renda, luz, ginásio...) — registada com um toque no início. */
export type RecurringExpense = {
  id: string;
  categoryId: string;
  amount: number;
  note: string | null;
  /** 1–28: o dia do mês em que costuma ser paga. */
  dayOfMonth: number;
  createdAt: Date;
};

export type Profile = {
  id: string;
  email: string;
  name: string;
  /** Cor de destaque da própria página — ver ThemeId em src/lib/theme.ts. */
  theme: string;
  /** "light" | "dark" | "system" — ver src/lib/colorScheme.ts. */
  colorScheme: string;
  /** "year" ou "yyyy-MM" — vista por defeito de "Despesas por categoria". */
  categoryView: string;
  createdAt: Date;
};
