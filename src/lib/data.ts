import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { addMonths, addYears, startOfDay, startOfMonth, startOfYear } from "date-fns";
import { obterContentor } from "@/composition/container";
import { getSession } from "@/lib/auth/session";
import { registoDoMes } from "@/core/services/recurringService";
import {
  calcularReferenciasMagnitude,
  classificarMagnitude,
  computeBudget,
  computeMetrics,
  computeMonthStory,
  type BudgetSummary,
  type MonthStory,
  type ExpenseTier,
  type MetricsData,
} from "@/lib/metrics";
import { formatMonthLabel } from "@/lib/format";
import { agora } from "@/lib/tempo";
import type { Category, Expense, ExpenseWithCategory, Profile, RecurringExpense } from "@/core/types";

// ── Leituras partilhadas por pedido ───────────────────────────────────────
// cache() do React: dentro do MESMO pedido, o layout e a página (e qualquer
// componente) partilham o resultado em vez de repetirem a consulta — padrão
// recomendado nas docs do Next (02-guides/authentication.md). Entre pedidos
// não há cache nenhuma: cada carregamento lê dados frescos.

/**
 * Camada de acesso a dados (como recomendado em
 * node_modules/next/dist/docs/01-app/02-guides/data-security.md): cada
 * leitura confirma a sessão ela própria, em vez de confiar que o layout já
 * o fez — os layouts e as páginas renderizam em paralelo, e uma rota nova
 * que se esquecesse da verificação ficava aberta. Custa quase nada: a
 * sessão é verificada localmente e fica em cache no pedido (getSession).
 */
async function exigirSessao() {
  if (!(await getSession())) redirect("/login");
}

export const getCategories = cache(async (): Promise<Category[]> => {
  await exigirSessao();
  return obterContentor().categorias.listar();
});

/** Todas as despesas (paginadas no adapter), por data desc. Uma só leitura por pedido. */
const getAllExpenses = cache(async (): Promise<Expense[]> => {
  await exigirSessao();
  return obterContentor().despesas.listar();
});

export const getRecurring = cache(async (): Promise<RecurringExpense[]> => {
  await exigirSessao();
  return obterContentor().despesasFixas.listar();
});

export const getUsers = cache(async (): Promise<Profile[]> => {
  await exigirSessao();
  return obterContentor().perfis.listar();
});

/** Perfil de quem está autenticado — usado pelo layout (tema) e pelas páginas. */
export const getCurrentProfile = cache(async () => {
  const session = await getSession();
  return session ? obterContentor().perfis.obterPorId(session.sub) : null;
});

/** Quem registou, para mostrar nas listas — só o necessário (nome), nunca o email. */
export type Author = { id: string; name: string };

export type ExpenseListItem = ExpenseWithCategory & { author: Author | null; tier: ExpenseTier };

function juntarDetalhes(
  expenses: Expense[],
  categories: Category[],
  users: Profile[],
): (ExpenseWithCategory & { author: Author | null })[] {
  const categoriaPorId = new Map(categories.map((category) => [category.id, category]));
  const autorPorId = new Map(users.map((user) => [user.id, { id: user.id, name: user.name }]));
  const resultado: (ExpenseWithCategory & { author: Author | null })[] = [];
  for (const expense of expenses) {
    const category = categoriaPorId.get(expense.categoryId);
    if (!category) continue;
    // numa conta só de uma pessoa, "quem registou" é sempre a mesma — não se mostra
    const author = users.length > 1 && expense.createdBy ? (autorPorId.get(expense.createdBy) ?? null) : null;
    resultado.push({ ...expense, category, author });
  }
  return resultado;
}

/** "year" ou "yyyy-MM" -> intervalo [from, to) + rótulo, para "Despesas por
 * categoria" (ver CategoryViewPicker). Qualquer valor que não seja "year"
 * nem bata com "yyyy-MM" cai para "year" — nunca deixa a página rebentar
 * por causa de um query param manual/estragado. */
function resolveCategoryView(view: string, now: Date) {
  const match = /^(\d{4})-(\d{2})$/.exec(view);
  const mes = match ? Number(match[2]) : 0;
  if (!match || mes < 1 || mes > 12) {
    const start = startOfYear(now);
    return { view: "year", from: start, to: addYears(start, 1), label: String(start.getFullYear()) };
  }
  const start = new Date(Number(match[1]), mes - 1, 1);
  return { view, from: start, to: addMonths(start, 1), label: formatMonthLabel(start) };
}

/** Junta a cada despesa o seu ExpenseTier (ver lib/metrics.ts). As
 * referências (maior valor por dia/semana/mês/ano) vêm sempre do histórico
 * COMPLETO, não só do subconjunto a apresentar. */
function comMagnitude<T extends Expense>(expenses: T[], todasAsDespesas: Expense[]): (T & { tier: ExpenseTier })[] {
  const refs = calcularReferenciasMagnitude(todasAsDespesas);
  return expenses.map((expense) => ({ ...expense, tier: classificarMagnitude(expense, refs) }));
}

function entre(expenses: Expense[], from: Date, to: Date) {
  return expenses.filter((expense) => expense.date >= from && expense.date < to);
}

// ── Despesas fixas do mês ──────────────────────────────────────────────────

export type RecurringStatus = {
  recurring: RecurringExpense;
  category: Category;
  /** A despesa deste mês registada a partir desta fixa — null se ainda falta. */
  registered: Expense | null;
  /** O dia habitual já passou e ainda não foi registada. */
  late: boolean;
};

function estadoDasFixas(fixas: RecurringExpense[], categories: Category[], expenses: Expense[], now: Date) {
  const categoriaPorId = new Map(categories.map((category) => [category.id, category]));
  const estados: RecurringStatus[] = [];
  for (const recurring of fixas) {
    const category = categoriaPorId.get(recurring.categoryId);
    if (!category) continue;
    const registered = registoDoMes(recurring, expenses, now);
    estados.push({ recurring, category, registered, late: !registered && recurring.dayOfMonth < now.getDate() });
  }
  const pendentesPorCategoria = new Map<string, number>();
  for (const estado of estados) {
    if (estado.registered) continue;
    const id = estado.category.id;
    pendentesPorCategoria.set(id, (pendentesPorCategoria.get(id) ?? 0) + estado.recurring.amount);
  }
  const totalPendente = [...pendentesPorCategoria.values()].reduce((sum, valor) => sum + valor, 0);
  return { estados, pendentesPorCategoria, totalPendente };
}

/**
 * "view" resolve para o ano corrente por defeito ("year"), mas aceita um
 * mês concreto ("yyyy-MM") — ver CategoryViewPicker e a preferência
 * profiles.category_view. Só afeta "Despesas por categoria"; os cartões de
 * resumo, o orçamento e as fixas continuam sempre presos ao mês corrente.
 *
 * Uma só leitura de despesas; o resto são filtros em memória. Sem
 * "requestedView" (?view= no URL), usa a preferência do perfil — lido EM
 * PARALELO com os dados (antes a página esperava pelo perfil e só depois
 * pedia as despesas: duas idas à base de dados seguidas).
 */
export async function getDashboardData(requestedView?: string) {
  const now = agora();
  const monthStart = startOfMonth(now);
  const todayStart = startOfDay(now);

  const [categories, todasAsDespesas, fixas, users, perfil] = await Promise.all([
    getCategories(),
    getAllExpenses(),
    getRecurring(),
    getUsers(),
    requestedView ? null : getCurrentProfile(),
  ]);
  const view = requestedView ?? perfil?.categoryView ?? "year";
  const { view: resolvedView, from: viewStart, to: viewEnd, label: viewLabel } = resolveCategoryView(view, now);

  const monthExpenses = entre(todasAsDespesas, monthStart, addMonths(monthStart, 1));
  const viewExpenses = entre(todasAsDespesas, viewStart, viewEnd);
  const recentExpenses = comMagnitude(juntarDetalhes(todasAsDespesas.slice(0, 8), categories, users), todasAsDespesas);

  const monthTotal = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const todayTotal = monthExpenses.filter((e) => e.date >= todayStart).reduce((sum, e) => sum + e.amount, 0);

  const totalsByCategory = new Map<string, number>();
  for (const expense of viewExpenses) {
    totalsByCategory.set(expense.categoryId, (totalsByCategory.get(expense.categoryId) ?? 0) + expense.amount);
  }
  const breakdownTotal = viewExpenses.reduce((sum, e) => sum + e.amount, 0);

  const breakdown = categories
    .map((category) => ({ category, total: totalsByCategory.get(category.id) ?? 0 }))
    .filter((entry) => entry.total > 0)
    .sort((a, b) => b.total - a.total);

  const fixasDoMes = estadoDasFixas(fixas, categories, todasAsDespesas, now);

  return {
    now,
    categories,
    monthTotal,
    todayTotal,
    monthCount: monthExpenses.length,
    breakdown,
    breakdownTotal,
    breakdownLabel: viewLabel,
    view: resolvedView,
    recentExpenses,
    recurring: fixasDoMes.estados,
    budget: computeBudget(todasAsDespesas, categories, now, fixasDoMes.pendentesPorCategoria),
  };
}

export type HistoryFilters = {
  month?: string; // yyyy-MM
  categoryId?: string;
  member?: string;
  search?: string;
};

/** Minúsculas e sem acentos: "cafe" encontra "Café". */
function normalizarTexto(texto: string) {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export async function getHistory(filters: HistoryFilters) {
  const [categories, todasAsDespesas, users] = await Promise.all([getCategories(), getAllExpenses(), getUsers()]);

  let filtradas = todasAsDespesas;
  if (filters.month) {
    const [year, month] = filters.month.split("-").map(Number);
    if (year && month && month >= 1 && month <= 12) {
      const from = startOfMonth(new Date(year, month - 1, 1));
      filtradas = entre(filtradas, from, addMonths(from, 1));
    }
  }
  if (filters.categoryId) filtradas = filtradas.filter((e) => e.categoryId === filters.categoryId);
  if (filters.member) filtradas = filtradas.filter((e) => e.createdBy === filters.member);
  if (filters.search) {
    const termo = normalizarTexto(filters.search);
    filtradas = filtradas.filter((e) => e.note && normalizarTexto(e.note).includes(termo));
  }

  // As referências de magnitude vêm sempre do histórico completo, mesmo com
  // a página filtrada a um mês ou categoria.
  const expenses: ExpenseListItem[] = comMagnitude(juntarDetalhes(filtradas, categories, users), todasAsDespesas);
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);

  return { expenses, categories, users, total };
}

export async function getMetricsData(): Promise<{
  metrics: MetricsData;
  budget: BudgetSummary | null;
  users: Profile[];
  story: MonthStory;
  now: Date;
}> {
  const [categories, expenses, fixas, users] = await Promise.all([
    getCategories(),
    getAllExpenses(),
    getRecurring(),
    getUsers(),
  ]);
  const now = agora();
  const { pendentesPorCategoria, totalPendente } = estadoDasFixas(fixas, categories, expenses, now);
  return {
    metrics: computeMetrics(expenses, categories, now, { fixasPendentes: totalPendente }),
    budget: computeBudget(expenses, categories, now, pendentesPorCategoria),
    users,
    story: computeMonthStory(expenses, now),
    now,
  };
}

/** Groups already-sorted (desc) expenses by calendar day, preserving order. */
export function groupByDay<T extends { date: Date }>(expenses: T[]) {
  const groups: { day: Date; items: T[] }[] = [];
  for (const expense of expenses) {
    const day = startOfDay(expense.date);
    const last = groups.at(-1);
    if (last && last.day.getTime() === day.getTime()) {
      last.items.push(expense);
    } else {
      groups.push({ day, items: [expense] });
    }
  }
  return groups;
}
