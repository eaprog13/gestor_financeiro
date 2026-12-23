import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  eachDayOfInterval,
  eachMonthOfInterval,
  getDaysInMonth,
  getDaysInYear,
  getISOWeek,
  getISOWeekYear,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
  subMonths,
  subWeeks,
  subYears,
} from "date-fns";
import { formatCurrency, formatMonthShort, formatShortDate } from "@/lib/format";
import type { Category } from "@/core/types";

// Cálculo puro — sem acesso à base de dados. Quem carrega os dados é
// getMetricsData()/getDashboardData() em src/lib/data.ts; aqui só se
// fazem contas, para tudo ser testável com dados fixos (metrics.test.ts).

export type RawExpense = {
  id: string;
  amount: number;
  date: Date;
  categoryId: string;
  note: string | null;
  /** Veio de uma despesa fixa — não entra no "ritmo" das projeções (ver projetar). */
  recurringId?: string | null;
  /** Membro que a registou. */
  createdBy?: string | null;
};

/**
 * Projeção do fim do mês: só o gasto VARIÁVEL segue o ritmo diário; o fixo
 * (renda, luz) conta uma vez, tal como é — o já registado e o que falta
 * registar. Antes, uma renda de 650 € paga no dia 1 projetava 20 000 €.
 */
function projetar(variavel: number, fixoRegistado: number, fixoPendente: number, dia: number, diasDoMes: number) {
  return (variavel / dia) * diasDoMes + fixoRegistado + fixoPendente;
}

function sumInRange(expenses: RawExpense[], start: Date, end: Date) {
  let total = 0;
  for (const expense of expenses) {
    if (expense.date >= start && expense.date < end) total += expense.amount;
  }
  return total;
}

function sumByCategoryInRange(expenses: RawExpense[], start: Date, end: Date) {
  const totals = new Map<string, number>();
  for (const expense of expenses) {
    if (expense.date >= start && expense.date < end) {
      totals.set(expense.categoryId, (totals.get(expense.categoryId) ?? 0) + expense.amount);
    }
  }
  return totals;
}

function firstExpenseDate(expenses: RawExpense[]): Date | null {
  let first: Date | null = null;
  for (const expense of expenses) {
    if (!first || expense.date < first) first = expense.date;
  }
  return first;
}

/** Média só dos períodos que já tinham dados: no 2.º mês de uso, a "média de
 * 12 meses" dividia por 11 meses vazios e saía artificialmente baixa — o
 * que fazia disparar avisos "muito acima da média" falsos durante o 1.º ano. */
function averageOfPeriods(points: { start: Date; value: number }[], first: Date | null, startOf: (d: Date) => Date) {
  if (!first) return 0;
  const firstPeriod = startOf(first);
  const counted = points.filter((point) => point.start >= firstPeriod);
  return counted.length > 0 ? counted.reduce((sum, point) => sum + point.value, 0) / counted.length : 0;
}

export type Delta = {
  /** Percentage change vs. the comparison period; null when there's no baseline (previous period was zero). */
  percent: number | null;
};

function delta(current: number, previous: number): Delta {
  if (previous === 0) return { percent: current === 0 ? 0 : null };
  return { percent: ((current - previous) / previous) * 100 };
}

export type SeriesPoint = {
  label: string;
  /** Rótulo mais completo, para o valor em destaque por cima do gráfico (ex.: "Seg, 4/8"). */
  detail?: string;
  /** Emphasized value (current period). */
  value: number;
  /** Optional muted comparison value, drawn alongside `value` (e.g. same month, previous year). */
  value2?: number;
};

export type Mover = {
  category: Category;
  current: number;
  /** Mesma categoria no mês passado, ATÉ AO MESMO DIA do mês. */
  previous: number;
  diff: number;
  percent: number | null;
};

/** Dias de mês necessários para a projeção "ao ritmo atual" valer alguma coisa:
 * no dia 2, uma única despesa grande (a renda) multiplicava-se por 30. */
export const MIN_DIAS_PROJECAO = 7;
const MIN_DIAS_PROJECAO_ANO = 30;

export type MetricsData = {
  daily: {
    today: number;
    yesterday: number;
    /** Média dos últimos 30 dias COMPLETOS (sem hoje, que ainda vai a meio). */
    average30d: number;
    series: SeriesPoint[];
  };
  weekly: {
    thisWeek: number;
    /** vs. a semana passada até ao mesmo dia da semana — nunca semana a meio contra semana inteira. */
    vsLastWeek: Delta;
    average8w: number;
    series: SeriesPoint[];
  };
  monthly: {
    thisMonth: number;
    dayOfMonth: number;
    /** vs. o mês passado até ao mesmo dia. */
    vsLastMonth: Delta;
    projected: number;
    /** false nos primeiros dias do mês — ver MIN_DIAS_PROJECAO. */
    projectionReliable: boolean;
    /** Despesas fixas deste mês ainda por registar (já incluídas na projeção). */
    fixedPending: number;
    average12m: number;
    series: SeriesPoint[];
    movers: Mover[];
    /** Quanto registou cada membro este mês (memberId null = despesas antigas, sem autor). */
    byMember: { memberId: string | null; total: number; count: number }[];
  };
  annual: {
    thisYear: number;
    /** vs. o ano passado até à mesma data. */
    vsLastYear: Delta;
    projectedYear: number;
    projectionReliable: boolean;
    /** Média dos anos anteriores (o primeiro, se começou a meio, anualizado) — undefined sem histórico prévio. */
    averageAllTime?: number;
    series: SeriesPoint[];
  };
  yearOverYear: {
    currentYearLabel: string;
    previousYearLabel: string;
    series: SeriesPoint[];
  };
  highlights: {
    topCategory: { category: Category; total: number; share: number } | null;
    biggestExpense: { amount: number; date: Date; note: string | null; category: Category } | null;
    /** Espelho de biggestExpense — a mais pequena despesa do mês. */
    smallestExpense: { amount: number; date: Date; note: string | null; category: Category } | null;
    /** Só preenchido quando a PROJEÇÃO do mês fica visivelmente abaixo da média (ver LIMIAR_POUPANCA). */
    savingsMonth: { amount: number; percent: number } | null;
  };
};

export type InsightTone = "positive" | "warning" | "neutral";

export type Insight = {
  id: string;
  tone: InsightTone;
  text: string;
};

const weekdayFormatter = new Intl.DateTimeFormat("pt-PT", { weekday: "short" });

/**
 * Todas as comparações com o período anterior são "até ao mesmo ponto": no
 * dia 5, este mês compara com os primeiros 5 dias do mês passado — antes
 * comparava 5 dias com um mês inteiro e dava sempre "-80%", a verde, a quem
 * não tinha poupado nada.
 */
export function computeMetrics(
  expenses: RawExpense[],
  categories: Category[],
  now: Date = new Date(),
  { fixasPendentes = 0 }: { fixasPendentes?: number } = {},
): MetricsData {
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const first = firstExpenseDate(expenses);

  const todayStart = startOfDay(now);
  const tomorrowStart = addDays(todayStart, 1);

  // ---- Diário ----
  const yesterdayStart = subDays(todayStart, 1);
  const today = sumInRange(expenses, todayStart, tomorrowStart);
  const yesterday = sumInRange(expenses, yesterdayStart, todayStart);
  const diasCompletos = first ? Math.min(30, Math.max(0, differenceInCalendarDays(todayStart, startOfDay(first)))) : 0;
  const average30d = diasCompletos > 0 ? sumInRange(expenses, subDays(todayStart, diasCompletos), todayStart) / diasCompletos : 0;
  const dailySeries: SeriesPoint[] = eachDayOfInterval({
    start: subDays(todayStart, 13),
    end: todayStart,
  }).map((day) => ({
    label: String(day.getDate()),
    detail: `${weekdayFormatter.format(day).replace(/\.$/, "")}, ${formatShortDate(day)}`,
    value: sumInRange(expenses, day, addDays(day, 1)),
  }));

  // ---- Semanal ----
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const lastWeekStart = subWeeks(weekStart, 1);
  const daysIntoWeek = differenceInCalendarDays(todayStart, weekStart) + 1;
  const thisWeek = sumInRange(expenses, weekStart, addWeeks(weekStart, 1));
  const lastWeekSoFar = sumInRange(expenses, lastWeekStart, addDays(lastWeekStart, daysIntoWeek));
  const weeklyPoints = Array.from({ length: 8 }, (_, i) => subWeeks(weekStart, 7 - i)).map((start) => ({
    start,
    label: formatShortDate(start),
    detail: `Semana de ${formatShortDate(start)}`,
    value: sumInRange(expenses, start, addWeeks(start, 1)),
  }));
  // Média das semanas completas (a corrente ainda vai a meio).
  const average8w = averageOfPeriods(weeklyPoints.slice(0, 7), first, (d) => startOfWeek(d, { weekStartsOn: 1 }));

  // ---- Mensal ----
  const monthStart = startOfMonth(now);
  const nextMonthStart = addMonths(monthStart, 1);
  const lastMonthStart = subMonths(monthStart, 1);
  const dayOfMonth = differenceInCalendarDays(todayStart, monthStart) + 1;
  const lastMonthSameDay = addDays(lastMonthStart, Math.min(dayOfMonth, getDaysInMonth(lastMonthStart)));
  const thisMonth = sumInRange(expenses, monthStart, nextMonthStart);
  const lastMonthSoFar = sumInRange(expenses, lastMonthStart, lastMonthSameDay);
  const fixedThisMonth = expenses
    .filter((e) => e.recurringId && e.date >= monthStart && e.date < nextMonthStart)
    .reduce((sum, e) => sum + e.amount, 0);
  const projected = projetar(thisMonth - fixedThisMonth, fixedThisMonth, fixasPendentes, dayOfMonth, getDaysInMonth(now));
  const projectionReliable = dayOfMonth >= MIN_DIAS_PROJECAO;
  const monthlyPoints = eachMonthOfInterval({
    start: subMonths(monthStart, 11),
    end: monthStart,
  }).map((start) => ({
    start,
    label: formatMonthShort(start),
    detail: `${formatMonthShort(start)} ${start.getFullYear()}`,
    value: sumInRange(expenses, start, addMonths(start, 1)),
  }));
  const average12m = averageOfPeriods(monthlyPoints.slice(0, 11), first, startOfMonth);

  const catThisMonth = sumByCategoryInRange(expenses, monthStart, nextMonthStart);
  const catLastMonth = sumByCategoryInRange(expenses, lastMonthStart, lastMonthSameDay);
  const movers: Mover[] = categories
    .map((category) => {
      const current = catThisMonth.get(category.id) ?? 0;
      const previous = catLastMonth.get(category.id) ?? 0;
      return { category, current, previous, diff: current - previous, percent: delta(current, previous).percent };
    })
    .filter((mover) => mover.current > 0 || mover.previous > 0)
    .sort((a, b) => b.diff - a.diff);

  // ---- Anual ----
  const currentYear = now.getFullYear();
  const yearStart = startOfYear(now);
  const lastYearStart = subYears(yearStart, 1);
  const dayOfYear = differenceInCalendarDays(todayStart, yearStart) + 1;
  const thisYear = sumInRange(expenses, yearStart, addYears(yearStart, 1));
  const lastYearSoFar = sumInRange(expenses, lastYearStart, addDays(lastYearStart, dayOfYear));
  const projectedYear = (thisYear / dayOfYear) * getDaysInYear(now);
  const yearsWithData = new Set(
    expenses.map((expense) => expense.date.getFullYear()).filter((year) => year <= currentYear),
  );
  yearsWithData.add(currentYear);
  const totalOfYear = (year: number) => sumInRange(expenses, new Date(year, 0, 1), new Date(year + 1, 0, 1));
  const annualSeries: SeriesPoint[] = [...yearsWithData].sort().map((year) => ({
    label: String(year),
    value: totalOfYear(year),
  }));
  // Anos anteriores ao corrente. O primeiro, se começou a meio (a app
  // passou a ser usada em junho, p. ex.), é anualizado pelos meses que
  // cobre — senão puxava a média para baixo sem razão.
  const priorYears = [...yearsWithData].filter((year) => year < currentYear);
  const averageAllTime =
    priorYears.length > 0
      ? priorYears.reduce((sum, year) => {
          const total = totalOfYear(year);
          if (first && year === first.getFullYear()) return sum + (total / (12 - first.getMonth())) * 12;
          return sum + total;
        }, 0) / priorYears.length
      : undefined;

  // ---- Ano a ano (mês a mês) ----
  const previousYear = currentYear - 1;
  const currentMonthIndex = now.getMonth();
  const yearOverYearSeries: SeriesPoint[] = Array.from({ length: 12 }, (_, month) => ({
    label: formatMonthShort(new Date(2000, month, 1)),
    detail: formatMonthShort(new Date(2000, month, 1)),
    value:
      month <= currentMonthIndex
        ? sumInRange(expenses, new Date(currentYear, month, 1), new Date(currentYear, month + 1, 1))
        : 0,
    value2: sumInRange(expenses, new Date(previousYear, month, 1), new Date(previousYear, month + 1, 1)),
  }));

  // ---- Destaques ----
  const monthExpenses = expenses.filter((expense) => expense.date >= monthStart && expense.date < nextMonthStart);

  const porMembro = new Map<string | null, { total: number; count: number }>();
  for (const expense of monthExpenses) {
    const chave = expense.createdBy ?? null;
    const atual = porMembro.get(chave) ?? { total: 0, count: 0 };
    porMembro.set(chave, { total: atual.total + expense.amount, count: atual.count + 1 });
  }
  const byMember = [...porMembro.entries()]
    .map(([memberId, valores]) => ({ memberId, ...valores }))
    .sort((a, b) => b.total - a.total);
  const topCategoryEntry = [...catThisMonth.entries()].sort((a, b) => b[1] - a[1])[0];
  const topCategoryCat = topCategoryEntry ? categoryById.get(topCategoryEntry[0]) : undefined;
  const topCategory =
    topCategoryEntry && topCategoryCat
      ? {
          category: topCategoryCat,
          total: topCategoryEntry[1],
          share: thisMonth > 0 ? (topCategoryEntry[1] / thisMonth) * 100 : 0,
        }
      : null;

  const comCategoria = (raw: RawExpense | null) => {
    const category = raw ? categoryById.get(raw.categoryId) : undefined;
    return raw && category ? { amount: raw.amount, date: raw.date, note: raw.note, category } : null;
  };
  const biggestExpense = comCategoria(
    monthExpenses.reduce<RawExpense | null>((max, e) => (!max || e.amount > max.amount ? e : max), null),
  );
  const smallestExpense = comCategoria(
    monthExpenses.reduce<RawExpense | null>((min, e) => (!min || e.amount < min.amount ? e : min), null),
  );

  // "Mês em poupança": a PROJEÇÃO do mês contra a média — não o gasto até
  // agora (que a meio do mês está sempre "abaixo" e dizia "poupaste 500 €"
  // ao mesmo tempo que outra conclusão avisava "vais fechar acima da média").
  const LIMIAR_POUPANCA = 10; // pontos percentuais abaixo da média
  const savingsPercent = average12m > 0 ? ((average12m - projected) / average12m) * 100 : 0;
  const savingsMonth =
    projectionReliable && average12m > 0 && savingsPercent >= LIMIAR_POUPANCA
      ? { amount: average12m - projected, percent: savingsPercent }
      : null;

  return {
    daily: {
      today,
      yesterday,
      average30d,
      series: dailySeries,
    },
    weekly: {
      thisWeek,
      vsLastWeek: delta(thisWeek, lastWeekSoFar),
      average8w,
      series: weeklyPoints.map(({ label, detail, value }) => ({ label, detail, value })),
    },
    monthly: {
      thisMonth,
      dayOfMonth,
      vsLastMonth: delta(thisMonth, lastMonthSoFar),
      projected,
      projectionReliable,
      fixedPending: fixasPendentes,
      average12m,
      series: monthlyPoints.map(({ label, detail, value }) => ({ label, detail, value })),
      movers,
      byMember,
    },
    annual: {
      thisYear,
      vsLastYear: delta(thisYear, lastYearSoFar),
      projectedYear,
      projectionReliable: dayOfYear >= MIN_DIAS_PROJECAO_ANO,
      averageAllTime,
      series: annualSeries,
    },
    yearOverYear: {
      currentYearLabel: String(currentYear),
      previousYearLabel: String(previousYear),
      series: yearOverYearSeries,
    },
    highlights: { topCategory, biggestExpense, smallestExpense, savingsMonth },
  };
}

// ── Orçamento do mês ─────────────────────────────────────────────────────
// Só as categorias com orçamento definido (em /categorias). O total é a
// soma desses orçamentos contra o gasto NESSAS categorias — o que se gasta
// numa categoria sem orçamento não "come" o orçamento das outras.
//
// As despesas fixas ainda por registar este mês (renda, luz...) já contam
// como "comprometidas": o "podes gastar X €/dia" não pode contar com o
// dinheiro da renda que ainda não saiu.

export type BudgetStatus = "ok" | "risk" | "over";

export type BudgetLine = {
  category: Category;
  budget: number;
  spent: number;
  /** Fixas desta categoria ainda por registar este mês. */
  pending: number;
  /** spent / budget, em % (pode passar de 100). */
  percent: number;
  /** Ao ritmo atual, quanto fecha o mês — só com projeção fiável. */
  projected: number | null;
  status: BudgetStatus;
};

export type BudgetSummary = {
  lines: BudgetLine[];
  totalBudget: number;
  totalSpent: number;
  /** Fixas por registar, nas categorias com orçamento. */
  totalPending: number;
  percent: number;
  /** Orçamento − gasto − fixas por registar. */
  remaining: number;
  /** Dias que faltam, contando com hoje. */
  daysLeft: number;
  /** Quanto se pode gastar por dia até ao fim do mês sem passar o orçamento. */
  perDayLeft: number;
  /** Onde "devia" estar o gasto se fosse distribuído por igual pelo mês (%). */
  pacePercent: number;
  status: BudgetStatus;
};

const LIMIAR_RISCO = 90; // % do orçamento a partir do qual já é "atenção"

function budgetStatus(spent: number, pending: number, budget: number, projected: number | null): BudgetStatus {
  if (spent > budget) return "over";
  const comprometido = spent + pending;
  if (comprometido >= (budget * LIMIAR_RISCO) / 100 || (projected !== null && projected > budget * 1.05)) return "risk";
  return "ok";
}

export function computeBudget(
  expenses: RawExpense[],
  categories: Category[],
  now: Date = new Date(),
  pendentesPorCategoria: ReadonlyMap<string, number> = new Map(),
): BudgetSummary | null {
  const comOrcamento = categories.filter((category): category is Category & { budget: number } => (category.budget ?? 0) > 0);
  if (comOrcamento.length === 0) return null;

  const monthStart = startOfMonth(now);
  const nextMonthStart = addMonths(monthStart, 1);
  const daysInMonth = getDaysInMonth(now);
  const dayOfMonth = differenceInCalendarDays(startOfDay(now), monthStart) + 1;
  const reliable = dayOfMonth >= MIN_DIAS_PROJECAO;

  const variavel = new Map<string, number>();
  const fixo = new Map<string, number>();
  for (const expense of expenses) {
    if (expense.date < monthStart || expense.date >= nextMonthStart) continue;
    const alvo = expense.recurringId ? fixo : variavel;
    alvo.set(expense.categoryId, (alvo.get(expense.categoryId) ?? 0) + expense.amount);
  }

  const lines: BudgetLine[] = comOrcamento
    .map((category) => {
      const gastoVariavel = variavel.get(category.id) ?? 0;
      const gastoFixo = fixo.get(category.id) ?? 0;
      const pending = pendentesPorCategoria.get(category.id) ?? 0;
      const spent = gastoVariavel + gastoFixo;
      const projected = reliable ? projetar(gastoVariavel, gastoFixo, pending, dayOfMonth, daysInMonth) : null;
      return {
        category,
        budget: category.budget,
        spent,
        pending,
        percent: (spent / category.budget) * 100,
        projected,
        status: budgetStatus(spent, pending, category.budget, projected),
      };
    })
    .sort((a, b) => b.percent - a.percent);

  const totalBudget = lines.reduce((sum, line) => sum + line.budget, 0);
  const totalSpent = lines.reduce((sum, line) => sum + line.spent, 0);
  const totalPending = lines.reduce((sum, line) => sum + line.pending, 0);
  const remaining = totalBudget - totalSpent - totalPending;
  const daysLeft = daysInMonth - dayOfMonth + 1;
  const totalProjected = reliable ? lines.reduce((sum, line) => sum + (line.projected ?? 0), 0) : null;

  return {
    lines,
    totalBudget,
    totalSpent,
    totalPending,
    percent: (totalSpent / totalBudget) * 100,
    remaining,
    daysLeft,
    perDayLeft: Math.max(remaining, 0) / daysLeft,
    pacePercent: (dayOfMonth / daysInMonth) * 100,
    status: budgetStatus(totalSpent, totalPending, totalBudget, totalProjected),
  };
}

// ── O mês em revista (cartão das Métricas) ──────────────────────────────
// Números "de conversa" que os gráficos não dizem diretamente: quantos dias
// sem gastar, que dia da semana pesa mais, quanto custa em média cada
// despesa. Só o mês corrente, até hoje.

export type MonthStory = {
  total: number;
  count: number;
  averagePerExpense: number;
  /** Dias do mês já passados, contando com hoje. */
  daysElapsed: number;
  /** Desses, quantos sem nenhuma despesa registada. */
  daysWithoutSpending: number;
  /** Dia da semana com mais gasto este mês ("sábado"), com o total. */
  topWeekday: { label: string; total: number } | null;
};

const diaDaSemanaFormatter = new Intl.DateTimeFormat("pt-PT", { weekday: "long" });

export function computeMonthStory(expenses: RawExpense[], now: Date = new Date()): MonthStory {
  const monthStart = startOfMonth(now);
  const tomorrow = addDays(startOfDay(now), 1);
  const doMes = expenses.filter((expense) => expense.date >= monthStart && expense.date < tomorrow);
  const total = doMes.reduce((sum, expense) => sum + expense.amount, 0);
  const daysElapsed = differenceInCalendarDays(startOfDay(now), monthStart) + 1;

  const diasComGastos = new Set(doMes.map((expense) => expense.date.getDate()));
  const porDiaDaSemana = new Map<number, { total: number; exemplo: Date }>();
  for (const expense of doMes) {
    const dia = expense.date.getDay();
    const atual = porDiaDaSemana.get(dia);
    porDiaDaSemana.set(dia, { total: (atual?.total ?? 0) + expense.amount, exemplo: expense.date });
  }
  const topo = [...porDiaDaSemana.values()].sort((a, b) => b.total - a.total)[0];

  return {
    total,
    count: doMes.length,
    averagePerExpense: doMes.length > 0 ? total / doMes.length : 0,
    daysElapsed,
    daysWithoutSpending: Math.max(0, daysElapsed - diasComGastos.size),
    topWeekday: topo ? { label: diaDaSemanaFormatter.format(topo.exemplo), total: topo.total } : null,
  };
}

// ── Conclusões ───────────────────────────────────────────────────────────
// Traduz os números já calculados acima em frases concretas — o objetivo não
// é repetir um KPI ("este mês: 400€"), é apontar o PORQUÊ ou o E AGORA
// ("ao ritmo atual vais fechar 20% acima da média"). Pura função de
// MetricsData (+ orçamento) → Insight[]: nada aqui volta a olhar para
// despesas em bruto.

const LIMIAR_PROJECAO = 15; // % de desvio vs. média para valer a pena avisar
const LIMIAR_QUOTA_CATEGORIA = 40; // % do mês numa só categoria
const LIMIAR_MOVER = 25; // % de subida/descida vs. mês passado
const LIMIAR_MOVER_EUROS = 10; // e pelo menos isto em euros — 2 € → 5 € é "+150%", mas é ruído

export function computeInsights(metrics: MetricsData, budget: BudgetSummary | null = null): Insight[] {
  const candidatos: (Insight & { magnitude: number })[] = [];
  const { monthly, annual, highlights } = metrics;

  // Orçamento primeiro: é o sinal mais acionável (magnitude ≥ 100 para
  // ficar à frente dos desvios estatísticos).
  for (const line of budget?.lines ?? []) {
    if (line.status === "over") {
      candidatos.push({
        id: `orcamento-passado-${line.category.id}`,
        tone: "warning",
        magnitude: 100 + line.percent,
        text: `Já passaste o orçamento de "${line.category.name}" em ${formatCurrency(line.spent - line.budget)} (${line.percent.toFixed(0)}% de ${formatCurrency(line.budget)}).`,
      });
    } else if (line.status === "risk" && line.projected !== null && line.projected > line.budget) {
      candidatos.push({
        id: `orcamento-risco-${line.category.id}`,
        tone: "warning",
        magnitude: 100 + (line.projected / line.budget) * 10,
        text: `Ao ritmo atual, "${line.category.name}" vai fechar o mês em ${formatCurrency(line.projected)} — acima do orçamento de ${formatCurrency(line.budget)}.`,
      });
    }
  }

  if (monthly.projectionReliable && monthly.average12m > 0) {
    const desvio = ((monthly.projected - monthly.average12m) / monthly.average12m) * 100;
    if (desvio >= LIMIAR_PROJECAO) {
      candidatos.push({
        id: "projecao-alta",
        tone: "warning",
        magnitude: desvio,
        text: `Ao ritmo atual, vais fechar o mês em ${formatCurrency(monthly.projected)} — ${formatPercentAbs(desvio)} acima da tua média mensal.`,
      });
    } else if (desvio <= -LIMIAR_PROJECAO) {
      candidatos.push({
        id: "projecao-baixa",
        tone: "positive",
        magnitude: Math.abs(desvio),
        text: `Ao ritmo atual, vais fechar o mês em ${formatCurrency(monthly.projected)} — ${formatPercentAbs(desvio)} abaixo da tua média mensal. Boa!`,
      });
    }
  }

  if (highlights.topCategory && highlights.topCategory.share >= LIMIAR_QUOTA_CATEGORIA) {
    candidatos.push({
      id: "quota-categoria",
      tone: "neutral",
      magnitude: highlights.topCategory.share,
      text: `"${highlights.topCategory.category.name}" já representa ${highlights.topCategory.share.toFixed(0)}% dos gastos deste mês — a maior fatia, de longe.`,
    });
  }

  const maiorSubida = monthly.movers[0];
  if (
    maiorSubida &&
    maiorSubida.diff >= LIMIAR_MOVER_EUROS &&
    maiorSubida.percent !== null &&
    maiorSubida.percent >= LIMIAR_MOVER
  ) {
    candidatos.push({
      id: "maior-subida",
      tone: "warning",
      magnitude: maiorSubida.percent,
      text: `"${maiorSubida.category.name}" vai ${formatPercentAbs(maiorSubida.percent)} acima do mês passado à mesma altura (+${formatCurrency(maiorSubida.diff)}).`,
    });
  }

  const maiorDescida = [...monthly.movers].sort((a, b) => a.diff - b.diff)[0];
  if (
    maiorDescida &&
    maiorDescida.diff <= -LIMIAR_MOVER_EUROS &&
    maiorDescida.percent !== null &&
    maiorDescida.percent <= -LIMIAR_MOVER
  ) {
    candidatos.push({
      id: "maior-descida",
      tone: "positive",
      magnitude: Math.abs(maiorDescida.percent),
      text: `"${maiorDescida.category.name}" vai ${formatPercentAbs(maiorDescida.percent)} abaixo do mês passado à mesma altura (${formatCurrency(maiorDescida.diff)}) — bom trabalho.`,
    });
  }

  if (annual.projectionReliable && annual.averageAllTime !== undefined && annual.averageAllTime > 0) {
    const desvioAnual = ((annual.projectedYear - annual.averageAllTime) / annual.averageAllTime) * 100;
    if (Math.abs(desvioAnual) >= LIMIAR_PROJECAO) {
      candidatos.push({
        id: "ano-vs-media",
        tone: desvioAnual > 0 ? "warning" : "positive",
        magnitude: Math.abs(desvioAnual),
        text: `Ao ritmo deste ano, vais fechar em ${formatCurrency(annual.projectedYear)} — ${formatPercentAbs(desvioAnual)} ${desvioAnual > 0 ? "acima" : "abaixo"} da tua média anual.`,
      });
    }
  }

  return candidatos
    .sort((a, b) => b.magnitude - a.magnitude)
    .slice(0, 4)
    .map((candidato) => ({ id: candidato.id, tone: candidato.tone, text: candidato.text }));
}

function formatPercentAbs(value: number) {
  return `${Math.abs(value).toFixed(0)}%`;
}

// ── Jogo de cores: "esta despesa é grande?" ─────────────────────────────
// Separado de computeMetrics porque responde a uma pergunta diferente: não
// é um KPI agregado do mês corrente, é uma classificação POR DESPESA (usada
// em qualquer listagem — hoje, histórico de anos anteriores, etc.) que
// compara cada valor ao maior valor do seu próprio dia/semana/mês/ano de
// calendário. Como dia ⊆ semana ⊆ mês ⊆ ano, o maior valor de cada janela
// cresce (nunca desce) à medida que a janela alarga — por isso basta
// verificar da maior janela para a mais pequena e devolver a primeira que
// bater certo.

export type ExpenseTier =
  | "record-year"
  | "record-month"
  | "record-week"
  | "record-day"
  | "near-record-month"
  | "normal";

export type MagnitudeRefs = {
  byDay: Map<string, number>;
  byWeek: Map<string, number>;
  byMonth: Map<string, number>;
  byYear: Map<string, number>;
  /** Piso mínimo para uma despesa sequer entrar no "jogo de cores": evita destacar a
   * única despesa (banal) de um dia sem mais nenhuma para comparar. */
  threshold: number;
};

function dayKey(date: Date) {
  return startOfDay(date).getTime().toString();
}

function weekKey(date: Date) {
  return `${getISOWeekYear(date)}-W${getISOWeek(date)}`;
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}`;
}

function yearKey(date: Date) {
  return String(date.getFullYear());
}

function maiorPorChave(expenses: RawExpense[], chave: (date: Date) => string) {
  const totals = new Map<string, number>();
  for (const expense of expenses) {
    const key = chave(expense.date);
    if (expense.amount > (totals.get(key) ?? 0)) totals.set(key, expense.amount);
  }
  return totals;
}

function mediana(valores: number[]) {
  if (valores.length === 0) return 0;
  const sorted = [...valores].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!;
}

/** Multiplicador sobre a mediana geral a partir do qual uma despesa é "grande" o
 * suficiente para entrar no jogo de cores — mesmo sendo, tecnicamente, o maior
 * valor do seu dia. */
const MULTIPLICADOR_DESPESA_GRANDE = 1.5;

export function calcularReferenciasMagnitude(expenses: RawExpense[]): MagnitudeRefs {
  return {
    byDay: maiorPorChave(expenses, dayKey),
    byWeek: maiorPorChave(expenses, weekKey),
    byMonth: maiorPorChave(expenses, monthKey),
    byYear: maiorPorChave(expenses, yearKey),
    threshold: mediana(expenses.map((expense) => expense.amount)) * MULTIPLICADOR_DESPESA_GRANDE,
  };
}

/** A partir de que fração do recorde do mês uma despesa (que não É o
 * recorde) já vale a pena assinalar como "a caminho de o ser". */
const LIMIAR_CANDIDATO_RECORDE = 0.7;

/**
 * Classifica uma despesa pelo maior nível (dia/semana/mês/ano) de que é o
 * recorde — só a partir do momento em que também é "grande" (ver
 * threshold). `refs` deve ter sido calculado a partir de uma lista que
 * inclui esta própria despesa (ver calcularReferenciasMagnitude).
 *
 * "near-record-month": não bate o recorde de nenhuma janela, mas já vai em
 * ≥70% do recorde do MÊS — um aviso mais suave de "está quase lá", pedido
 * como par do "maior do mês" (que assinala o próprio recorde).
 */
export function classificarMagnitude(expense: RawExpense, refs: MagnitudeRefs): ExpenseTier {
  if (refs.threshold <= 0 || expense.amount < refs.threshold) return "normal";
  if (expense.amount >= (refs.byYear.get(yearKey(expense.date)) ?? 0)) return "record-year";
  if (expense.amount >= (refs.byMonth.get(monthKey(expense.date)) ?? 0)) return "record-month";
  if (expense.amount >= (refs.byWeek.get(weekKey(expense.date)) ?? 0)) return "record-week";
  if (expense.amount >= (refs.byDay.get(dayKey(expense.date)) ?? 0)) return "record-day";
  const recordeMes = refs.byMonth.get(monthKey(expense.date)) ?? 0;
  if (recordeMes > 0 && expense.amount >= recordeMes * LIMIAR_CANDIDATO_RECORDE) return "near-record-month";
  return "normal";
}
