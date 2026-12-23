import { describe, expect, it } from "vitest";
import {
  calcularReferenciasMagnitude,
  classificarMagnitude,
  computeBudget,
  computeInsights,
  computeMonthStory,
  computeMetrics,
  type RawExpense,
} from "@/lib/metrics";
import type { Category } from "@/core/types";

function category(over: Partial<Category> = {}): Category {
  return {
    id: "cat-1",
    name: "Supermercado",
    icon: "ShoppingCart",
    color: "#16a34a",
    isDefault: true,
    order: 0,
    budget: null,
    createdAt: new Date("2026-01-01"),
    ...over,
  };
}

function expense(over: Partial<RawExpense>): RawExpense {
  return { id: "e", amount: 10, date: new Date("2026-08-15T12:00:00"), categoryId: "cat-1", note: null, ...over };
}

const now = new Date("2026-08-15T18:00:00"); // sábado

describe("computeMetrics", () => {
  it("soma as despesas de hoje e as de ontem", () => {
    const categories = [category()];
    const expenses = [
      expense({ id: "1", date: new Date("2026-08-15T09:00:00"), amount: 20 }),
      expense({ id: "2", date: new Date("2026-08-14T09:00:00"), amount: 10 }),
    ];

    const metrics = computeMetrics(expenses, categories, now);

    expect(metrics.daily.today).toBe(20);
    expect(metrics.daily.yesterday).toBe(10);
  });

  it("ignora despesas fora do intervalo pedido (não gasta no mês seguinte)", () => {
    const categories = [category()];
    const expenses = [expense({ id: "1", date: new Date("2026-09-01T09:00:00"), amount: 999 })];

    const metrics = computeMetrics(expenses, categories, now);
    expect(metrics.monthly.thisMonth).toBe(0);
  });

  it("identifica a categoria com maior gasto do mês (topCategory) e a sua quota", () => {
    const categories = [category({ id: "cat-1", name: "Supermercado" }), category({ id: "cat-2", name: "Lazer" })];
    const expenses = [
      expense({ id: "1", categoryId: "cat-1", amount: 80, date: new Date("2026-08-05") }),
      expense({ id: "2", categoryId: "cat-2", amount: 20, date: new Date("2026-08-06") }),
    ];

    const metrics = computeMetrics(expenses, categories, now);
    expect(metrics.highlights.topCategory?.category.id).toBe("cat-1");
    expect(metrics.highlights.topCategory?.share).toBeCloseTo(80);
  });

  it("movers só inclui categorias com movimento este mês ou no anterior", () => {
    const categories = [category({ id: "cat-1" }), category({ id: "cat-2", name: "Sem movimento" })];
    const expenses = [expense({ id: "1", categoryId: "cat-1", amount: 50, date: new Date("2026-08-05") })];

    const metrics = computeMetrics(expenses, categories, now);
    const ids = metrics.monthly.movers.map((m) => m.category.id);
    expect(ids).toContain("cat-1");
    expect(ids).not.toContain("cat-2");
  });

  it("annual.averageAllTime é a média dos anos ANTERIORES, excluindo o corrente", () => {
    const categories = [category()];
    const expenses = [
      expense({ id: "1", date: new Date("2024-01-15T12:00:00"), amount: 100 }),
      expense({ id: "2", date: new Date("2025-06-01T12:00:00"), amount: 300 }),
      expense({ id: "3", date: new Date("2026-06-01T12:00:00"), amount: 999 }), // ano corrente, fica de fora
    ];

    const metrics = computeMetrics(expenses, categories, now);
    expect(metrics.annual.averageAllTime).toBe(200); // (100 + 300) / 2
  });

  it("o primeiro ano, se começou a meio, é anualizado (não puxa a média para baixo)", () => {
    const categories = [category()];
    const expenses = [
      // 2024 começou em julho: 6 meses (jul–dez) a 50 €/mês = 300 € → anualizado 600 €
      expense({ id: "1", date: new Date("2024-07-10T12:00:00"), amount: 300 }),
      expense({ id: "2", date: new Date("2025-06-01T12:00:00"), amount: 600 }),
    ];

    const metrics = computeMetrics(expenses, categories, now);
    expect(metrics.annual.averageAllTime).toBe(600);
  });

  it("compara o mês corrente com o mês passado ATÉ AO MESMO DIA, não com o mês inteiro", () => {
    const categories = [category()];
    const expenses = [
      expense({ id: "1", date: new Date("2026-07-10T12:00:00"), amount: 100 }), // até dia 15 de julho: conta
      expense({ id: "2", date: new Date("2026-07-25T12:00:00"), amount: 500 }), // depois de dia 15: não conta
      expense({ id: "3", date: new Date("2026-08-05T12:00:00"), amount: 100 }),
    ];

    const metrics = computeMetrics(expenses, categories, now);
    expect(metrics.monthly.vsLastMonth.percent).toBe(0); // antes: 100 vs 600 = -83%, a verde
    expect(metrics.monthly.dayOfMonth).toBe(15);
  });

  it("compara o ano até à mesma data do ano passado", () => {
    const categories = [category()];
    const expenses = [
      expense({ id: "1", date: new Date("2025-03-01T12:00:00"), amount: 200 }),
      expense({ id: "2", date: new Date("2025-11-01T12:00:00"), amount: 5000 }), // depois de 15/8: não conta
      expense({ id: "3", date: new Date("2026-03-01T12:00:00"), amount: 300 }),
    ];

    const metrics = computeMetrics(expenses, categories, now);
    expect(metrics.annual.vsLastYear.percent).toBeCloseTo(50);
  });

  it("a média mensal só conta os meses que já tinham dados (1.º ano de uso)", () => {
    const categories = [category()];
    // A app começou a ser usada em julho: só há um mês completo.
    const expenses = [expense({ id: "1", date: new Date("2026-07-10T12:00:00"), amount: 100 })];

    const metrics = computeMetrics(expenses, categories, now);
    expect(metrics.monthly.average12m).toBe(100); // antes: 100 / 11 ≈ 9 €
  });

  it("a média diária usa os dias completos desde a 1.ª despesa, sem o dia de hoje", () => {
    const categories = [category()];
    const expenses = [
      expense({ id: "1", date: new Date("2026-08-11T12:00:00"), amount: 40 }), // há 4 dias
      expense({ id: "2", date: new Date("2026-08-15T09:00:00"), amount: 999 }), // hoje: fica de fora
    ];

    const metrics = computeMetrics(expenses, categories, now);
    expect(metrics.daily.average30d).toBe(10); // 40 € em 4 dias completos
  });

  it("não projeta o mês nos primeiros dias (uma renda no dia 2 multiplicava por 30)", () => {
    const categories = [category()];
    const inicioDoMes = new Date("2026-08-02T18:00:00");
    const mesesAnteriores = Array.from({ length: 11 }, (_, i) =>
      expense({ id: `prev-${i}`, amount: 100, date: new Date(2026, 6 - i, 10) }),
    );
    const expenses = [...mesesAnteriores, expense({ id: "renda", amount: 800, date: new Date("2026-08-01T12:00:00") })];

    const metrics = computeMetrics(expenses, categories, inicioDoMes);
    expect(metrics.monthly.projectionReliable).toBe(false);
    expect(metrics.highlights.savingsMonth).toBeNull();
    expect(computeInsights(metrics).some((insight) => insight.id.startsWith("projecao"))).toBe(false);
  });

  it("annual.averageAllTime é undefined sem nenhum ano anterior", () => {
    const categories = [category()];
    const expenses = [expense({ id: "1", date: new Date("2026-06-01"), amount: 100 })];

    const metrics = computeMetrics(expenses, categories, now);
    expect(metrics.annual.averageAllTime).toBeUndefined();
  });

  it("identifica a menor despesa do mês (smallestExpense)", () => {
    const categories = [category()];
    const expenses = [
      expense({ id: "1", amount: 80, date: new Date("2026-08-05") }),
      expense({ id: "2", amount: 5, date: new Date("2026-08-06") }),
    ];

    const metrics = computeMetrics(expenses, categories, now);
    expect(metrics.highlights.smallestExpense?.amount).toBe(5);
  });

  it("savingsMonth compara a PROJEÇÃO do mês com a média (não o gasto até agora)", () => {
    const categories = [category()];
    // 11 meses anteriores a 100 €/mês (média = 100). Dia 15 de 31, já 20 €
    // gastos → projeção 41,33 € → 58,7% abaixo da média.
    const mesesAnteriores = Array.from({ length: 11 }, (_, i) =>
      expense({ id: `prev-${i}`, amount: 100, date: new Date(2026, 6 - i, 10) }),
    );
    const expenses = [...mesesAnteriores, expense({ id: "atual", amount: 20, date: new Date("2026-08-10") })];

    const metrics = computeMetrics(expenses, categories, now);
    expect(metrics.highlights.savingsMonth).not.toBeNull();
    expect(metrics.highlights.savingsMonth?.percent).toBeCloseTo(((100 - (20 / 15) * 31) / 100) * 100);
  });

  it("savingsMonth fica null quando a projeção está perto da média", () => {
    const categories = [category()];
    const mesesAnteriores = Array.from({ length: 11 }, (_, i) =>
      expense({ id: `prev-${i}`, amount: 100, date: new Date(2026, 6 - i, 10) }),
    );
    // 47 € ao dia 15 → projeção 97 € → só 3% abaixo
    const expenses = [...mesesAnteriores, expense({ id: "atual", amount: 47, date: new Date("2026-08-10") })];

    const metrics = computeMetrics(expenses, categories, now);
    expect(metrics.highlights.savingsMonth).toBeNull();
  });

  it("não diz 'vais fechar acima' e 'poupaste' ao mesmo tempo", () => {
    const categories = [category()];
    // Média 1000 €; dia 15 com 600 € gastos: abaixo da média até agora,
    // mas a projeção (1240 €) fica acima — antes saíam as duas conclusões.
    const mesesAnteriores = Array.from({ length: 11 }, (_, i) =>
      expense({ id: `prev-${i}`, amount: 1000, date: new Date(2026, 6 - i, 10) }),
    );
    const expenses = [...mesesAnteriores, expense({ id: "atual", amount: 600, date: new Date("2026-08-10") })];

    const metrics = computeMetrics(expenses, categories, now);
    const ids = computeInsights(metrics).map((insight) => insight.id);
    expect(ids).toContain("projecao-alta");
    expect(metrics.highlights.savingsMonth).toBeNull();
  });
});

describe("classificarMagnitude", () => {
  // Mesmo conjunto de despesas para todos os testes deste bloco:
  // três pequenas (10€, mediana geral baixa) e três "grandes" espalhadas
  // por dia/mês/ano diferentes, escalando em valor: 200 < 500 < 700.
  const pequenas = [
    expense({ id: "p1", amount: 10, date: new Date("2026-01-05T09:00:00") }),
    expense({ id: "p2", amount: 10, date: new Date("2026-01-06T09:00:00") }),
    expense({ id: "p3", amount: 10, date: new Date("2026-01-07T09:00:00") }),
  ];
  // e4 e e5: mesma semana ISO (terça e quarta-feira), mesmo mês (fevereiro).
  const e4 = expense({ id: "e4", amount: 200, date: new Date("2026-02-10T09:00:00") });
  const e5 = expense({ id: "e5", amount: 500, date: new Date("2026-02-11T09:00:00") });
  const e6 = expense({ id: "e6", amount: 700, date: new Date("2026-11-01T09:00:00") });
  const todas = [...pequenas, e4, e5, e6];

  it("fica 'normal' quando o valor não chega a ser 'grande' (abaixo de 1.5x a mediana geral)", () => {
    const refs = calcularReferenciasMagnitude(todas);
    expect(classificarMagnitude(pequenas[0]!, refs)).toBe("normal");
  });

  it("'record-day': é o maior do seu dia, mas não da sua semana/mês (há um maior mais tarde na mesma semana)", () => {
    const refs = calcularReferenciasMagnitude(todas);
    expect(classificarMagnitude(e4, refs)).toBe("record-day");
  });

  it("'record-month': é o maior do seu mês (o que também implica ser o maior da sua semana), mas não do ano", () => {
    const refs = calcularReferenciasMagnitude(todas);
    expect(classificarMagnitude(e5, refs)).toBe("record-month");
  });

  it("'record-year': é o maior do ano inteiro — o nível mais alto de destaque", () => {
    const refs = calcularReferenciasMagnitude(todas);
    expect(classificarMagnitude(e6, refs)).toBe("record-year");
  });

  it("sem despesas (mediana 0), nunca classifica nada como grande", () => {
    const refs = calcularReferenciasMagnitude([]);
    expect(classificarMagnitude(expense({ id: "x", amount: 999 }), refs)).toBe("normal");
  });

  it("é sensível à própria lista: a mesma despesa muda de nível consoante o resto do histórico à volta", () => {
    // e4 (200€) sozinho no seu mês (sem o e5 de 500€ a seguir) passa a ser
    // o maior do MÊS, não só do dia — confirma que a classificação depende
    // sempre do conjunto passado, não de um valor fixo.
    const refsSemE5 = calcularReferenciasMagnitude([...pequenas, e4, e6]);
    expect(classificarMagnitude(e4, refsSemE5)).toBe("record-month");
  });

  it("'near-record-month': não bate nenhum recorde, mas já vai em ≥70% do recorde do mês", () => {
    // Mesmo dia que e5 (500€, o recorde do mês) — por isso falha logo o
    // record-day/record-week/record-month (e5 domina todos), só sobra o
    // "está perto do recorde do mês" a avaliar. 400/500 = 80% ≥ 70%.
    const e9 = expense({ id: "e9", amount: 400, date: new Date("2026-02-11T09:00:00") });
    const refs = calcularReferenciasMagnitude([...todas, e9]);
    expect(classificarMagnitude(e9, refs)).toBe("near-record-month");
  });

  it("fica 'normal' (não 'near-record-month') quando está abaixo dos 70% do recorde do mês", () => {
    // Mesmo dia que e5 outra vez, mas só 300/500 = 60% — não chega ao limiar.
    const e10 = expense({ id: "e10", amount: 300, date: new Date("2026-02-11T09:00:00") });
    const refs = calcularReferenciasMagnitude([...todas, e10]);
    expect(classificarMagnitude(e10, refs)).toBe("normal");
  });
});

describe("computeInsights", () => {
  it("sem sinais fortes o suficiente, não devolve nenhuma conclusão", () => {
    // 3 categorias com quota equilibrada (nenhuma passa dos 40%) e sem
    // histórico de meses/anos anteriores para haver desvios a assinalar.
    const categories = [
      category({ id: "cat-1", name: "Casa" }),
      category({ id: "cat-2", name: "Lazer" }),
      category({ id: "cat-3", name: "Transporte" }),
    ];
    const expenses = [
      expense({ id: "1", categoryId: "cat-1", amount: 10, date: new Date("2026-08-05") }),
      expense({ id: "2", categoryId: "cat-2", amount: 10, date: new Date("2026-08-06") }),
      expense({ id: "3", categoryId: "cat-3", amount: 10, date: new Date("2026-08-07") }),
    ];
    const metrics = computeMetrics(expenses, categories, now);
    expect(computeInsights(metrics)).toEqual([]);
  });

  it("assinala projeção acima da média quando o ritmo do mês foge muito do habitual", () => {
    const categories = [category()];
    // 11 meses anteriores a 100€, mês corrente já em 200€ a meio do mês — projeção dispara.
    const mesesAnteriores = Array.from({ length: 11 }, (_, i) =>
      expense({ id: `prev-${i}`, amount: 100, date: new Date(2026, 6 - i, 10) }),
    );
    const expenses = [...mesesAnteriores, expense({ id: "atual", amount: 200, date: new Date("2026-08-05") })];

    const metrics = computeMetrics(expenses, categories, now);
    const insights = computeInsights(metrics);
    expect(insights.some((insight) => insight.id === "projecao-alta" && insight.tone === "warning")).toBe(true);
  });

  it("assinala uma categoria com quota muito acima de 40% do mês", () => {
    const categories = [category({ id: "cat-1" }), category({ id: "cat-2", name: "Lazer" })];
    const expenses = [
      expense({ id: "1", categoryId: "cat-1", amount: 90, date: new Date("2026-08-05") }),
      expense({ id: "2", categoryId: "cat-2", amount: 10, date: new Date("2026-08-06") }),
    ];

    const metrics = computeMetrics(expenses, categories, now);
    const insights = computeInsights(metrics);
    expect(insights.some((insight) => insight.id === "quota-categoria" && insight.tone === "neutral")).toBe(true);
  });

  it("devolve no máximo 4 conclusões, ordenadas pela magnitude do sinal", () => {
    const categories = [
      category({ id: "cat-1", name: "Casa" }),
      category({ id: "cat-2", name: "Lazer" }),
      category({ id: "cat-3", name: "Transporte" }),
    ];
    const mesAnterior = [
      expense({ id: "a1", categoryId: "cat-1", amount: 100, date: new Date("2026-07-05") }),
      expense({ id: "a2", categoryId: "cat-2", amount: 100, date: new Date("2026-07-06") }),
    ];
    const mesesAnteriores = Array.from({ length: 10 }, (_, i) =>
      expense({ id: `prev-${i}`, amount: 100, date: new Date(2026, 5 - i, 10) }),
    );
    const mesAtual = [
      expense({ id: "b1", categoryId: "cat-1", amount: 500, date: new Date("2026-08-05") }), // sobe muito
      expense({ id: "b2", categoryId: "cat-2", amount: 5, date: new Date("2026-08-06") }), // desce muito
    ];

    const metrics = computeMetrics([...mesAnterior, ...mesesAnteriores, ...mesAtual], categories, now);
    const insights = computeInsights(metrics);
    expect(insights.length).toBeLessThanOrEqual(4);
    expect(insights.length).toBeGreaterThan(0);
  });
});

describe("computeBudget", () => {
  const casa = category({ id: "casa", name: "Casa", budget: 600 });
  const lazer = category({ id: "lazer", name: "Lazer", budget: 100 });
  const semOrcamento = category({ id: "outra", name: "Outra", budget: null });

  it("sem nenhuma categoria com orçamento, não há resumo (o dashboard mostra o convite)", () => {
    expect(computeBudget([], [semOrcamento], now)).toBeNull();
  });

  it("calcula quanto resta por dia até ao fim do mês, contando com hoje", () => {
    const expenses = [
      expense({ id: "1", categoryId: "casa", amount: 300, date: new Date("2026-08-03T12:00:00") }),
      expense({ id: "2", categoryId: "outra", amount: 999, date: new Date("2026-08-04T12:00:00") }), // sem orçamento: não conta
    ];

    const budget = computeBudget(expenses, [casa, lazer, semOrcamento], now)!;
    expect(budget.totalBudget).toBe(700);
    expect(budget.totalSpent).toBe(300);
    expect(budget.daysLeft).toBe(17); // 15 a 31 de agosto
    expect(budget.perDayLeft).toBeCloseTo(400 / 17);
    expect(budget.pacePercent).toBeCloseTo((15 / 31) * 100);
  });

  it("marca 'over' quando passa e 'risk' quando o ritmo vai passar", () => {
    const expenses = [
      expense({ id: "1", categoryId: "lazer", amount: 120, date: new Date("2026-08-03T12:00:00") }),
      // 400 € ao dia 15 → projeção 827 € > 600 €
      expense({ id: "2", categoryId: "casa", amount: 400, date: new Date("2026-08-05T12:00:00") }),
    ];

    const budget = computeBudget(expenses, [casa, lazer], now)!;
    const porId = new Map(budget.lines.map((line) => [line.category.id, line]));
    expect(porId.get("lazer")?.status).toBe("over");
    expect(porId.get("casa")?.status).toBe("risk");
    expect(budget.lines[0]?.category.id).toBe("lazer"); // mais apertada primeiro
  });

  it("um orçamento ultrapassado é a primeira conclusão das Métricas", () => {
    const expenses = [expense({ id: "1", categoryId: "lazer", amount: 150, date: new Date("2026-08-03T12:00:00") })];
    const metrics = computeMetrics(expenses, [casa, lazer], now);
    const insights = computeInsights(metrics, computeBudget(expenses, [casa, lazer], now));
    expect(insights[0]?.id).toBe("orcamento-passado-lazer");
    expect(insights[0]?.tone).toBe("warning");
  });
});

describe("despesas fixas nas projeções", () => {
  it("a renda paga no dia 1 conta uma vez, não ao ritmo diário", () => {
    const categories = [category()];
    const dia10 = new Date("2026-08-10T18:00:00");
    const expenses = [
      expense({ id: "renda", amount: 600, date: new Date("2026-08-01T12:00:00"), recurringId: "fixa-1" }),
      expense({ id: "var", amount: 100, date: new Date("2026-08-05T12:00:00") }),
    ];

    const metrics = computeMetrics(expenses, categories, dia10);
    // 100 € variáveis em 10 dias → 310 € no mês, + 600 € da renda
    expect(metrics.monthly.projected).toBeCloseTo(310 + 600);
  });

  it("as fixas por registar entram na projeção e no orçamento", () => {
    const casa = category({ id: "casa", name: "Casa", budget: 1000 });
    const expenses = [expense({ id: "1", categoryId: "casa", amount: 100, date: new Date("2026-08-03T12:00:00") })];

    const metrics = computeMetrics(expenses, [casa], now, { fixasPendentes: 650 });
    expect(metrics.monthly.fixedPending).toBe(650);
    expect(metrics.monthly.projected).toBeCloseTo((100 / 15) * 31 + 650);

    const budget = computeBudget(expenses, [casa], now, new Map([["casa", 650]]))!;
    expect(budget.totalPending).toBe(650);
    expect(budget.remaining).toBe(250); // 1000 − 100 gastos − 650 da renda que ainda vai sair
    expect(budget.perDayLeft).toBeCloseTo(250 / 17);
  });
});

describe("monthly.byMember", () => {
  it("soma por quem registou, com as despesas antigas (sem autor) à parte", () => {
    const categories = [category()];
    const expenses = [
      expense({ id: "1", amount: 30, date: new Date("2026-08-02T12:00:00"), createdBy: "ana" }),
      expense({ id: "2", amount: 20, date: new Date("2026-08-03T12:00:00"), createdBy: "ana" }),
      expense({ id: "3", amount: 40, date: new Date("2026-08-04T12:00:00"), createdBy: "rui" }),
      expense({ id: "4", amount: 5, date: new Date("2026-08-05T12:00:00") }),
      expense({ id: "5", amount: 999, date: new Date("2026-07-05T12:00:00"), createdBy: "rui" }), // mês passado
    ];

    const { byMember } = computeMetrics(expenses, categories, now).monthly;
    expect(byMember).toEqual([
      { memberId: "ana", total: 50, count: 2 },
      { memberId: "rui", total: 40, count: 1 },
      { memberId: null, total: 5, count: 1 },
    ]);
  });
});

describe("computeMonthStory", () => {
  it("conta registos, média, dias sem gastos e o dia da semana mais caro (só o mês até hoje)", () => {
    const expenses = [
      expense({ id: "1", amount: 30, date: new Date("2026-08-01T12:00:00") }), // sábado
      expense({ id: "2", amount: 50, date: new Date("2026-08-08T12:00:00") }), // sábado
      expense({ id: "3", amount: 20, date: new Date("2026-08-10T12:00:00") }), // segunda
      expense({ id: "4", amount: 999, date: new Date("2026-07-31T12:00:00") }), // mês passado
    ];

    const story = computeMonthStory(expenses, now); // 15 de agosto
    expect(story.total).toBe(100);
    expect(story.count).toBe(3);
    expect(story.averagePerExpense).toBeCloseTo(100 / 3);
    expect(story.daysElapsed).toBe(15);
    expect(story.daysWithoutSpending).toBe(12); // 15 dias, 3 com gastos
    expect(story.topWeekday).toEqual({ label: "sábado", total: 80 });
  });

  it("sem despesas este mês: tudo a zero e sem dia da semana", () => {
    const story = computeMonthStory([], now);
    expect(story).toMatchObject({ total: 0, count: 0, averagePerExpense: 0, daysWithoutSpending: 15, topWeekday: null });
  });
});
