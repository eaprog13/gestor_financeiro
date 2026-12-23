import Link from "next/link";
import { PressableLink } from "@/components/ui/pressable";
import { ChevronRight, Target } from "lucide-react";
import clsx from "clsx";
import { CategoryIcon } from "@/components/CategoryIcon";
import { formatCurrency } from "@/lib/format";
import { AnimatedNumber } from "@/components/motion/AnimatedNumber";
import type { BudgetStatus, BudgetSummary } from "@/lib/metrics";

const COR_ESTADO: Record<BudgetStatus, { barra: string; texto: string }> = {
  ok: { barra: "bg-accent", texto: "text-accent" },
  risk: { barra: "bg-flag", texto: "text-flag" },
  over: { barra: "bg-danger", texto: "text-danger" },
};

const MAX_LINHAS = 5;

/**
 * "Quanto ainda posso gastar?" — a pergunta a que o resto do dashboard não
 * respondia. Uma frase grande (o valor por dia até ao fim do mês), uma
 * barra com a marca de "onde devias ir hoje" e, por baixo, as categorias
 * mais apertadas. Sem orçamentos definidos, mostra só um convite discreto.
 */
export function BudgetCard({ budget, monthLabel }: { budget: BudgetSummary | null; monthLabel: string }) {
  if (!budget) {
    return (
      <PressableLink
        href="/categorias"
        lift
        className="cartao-vivo group flex items-center gap-3 rounded-2xl border border-dashed border-border bg-surface p-4"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
          <Target size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Define um orçamento mensal</span>
          <span className="block text-xs text-foreground-muted">
            Dá um limite às categorias e vê aqui quanto ainda podes gastar por dia.
          </span>
        </span>
        <ChevronRight size={16} className="shrink-0 text-foreground-muted transition-transform group-hover:translate-x-0.5" />
      </PressableLink>
    );
  }

  const cor = COR_ESTADO[budget.status];
  const ultrapassado = budget.remaining < 0;
  const adiantado = budget.percent - budget.pacePercent; // > 0: a gastar mais depressa do que o mês avança
  const linhas = budget.lines.slice(0, MAX_LINHAS);

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground-muted">Orçamento · {monthLabel}</h2>
        <Link href="/categorias" className="text-xs font-medium text-accent hover:underline">
          Ajustar
        </Link>
      </div>

      {ultrapassado ? (
        <p className="text-2xl font-semibold tracking-tight text-danger">
          {formatCurrency(-budget.remaining)} acima do orçamento
        </p>
      ) : (
        <p className="text-2xl font-semibold tracking-tight">
          <AnimatedNumber value={budget.perDayLeft} className={clsx("tabular-nums", cor.texto)} />
          <span className="text-base font-medium text-foreground-muted"> por dia</span>
        </p>
      )}
      <p className="mt-0.5 text-xs text-foreground-muted">
        {ultrapassado
          ? `Gastos ${formatCurrency(budget.totalSpent)} de ${formatCurrency(budget.totalBudget)} este mês.`
          : `Restam ${formatCurrency(budget.remaining)} de ${formatCurrency(budget.totalBudget)} para ${
              budget.daysLeft === 1 ? "hoje" : `os próximos ${budget.daysLeft} dias`
            }.`}
      </p>

      {/* Barra total com a marca de "hoje": se a barra passa a marca, estás a gastar mais depressa do que o mês avança */}
      {budget.totalPending > 0 && (
        <p className="mt-0.5 text-xs text-foreground-muted">
          Já conta com {formatCurrency(budget.totalPending)} de despesas fixas por registar.
        </p>
      )}

      <div className="relative mt-4">
        <div className="flex h-3 overflow-hidden rounded-full bg-surface-muted">
          <div
            className={clsx("barra-cresce h-full rounded-l-full", cor.barra, budget.totalPending <= 0 && "rounded-r-full")}
            style={{ width: `${Math.min(budget.percent, 100)}%` }}
          />
          {/* fixas por registar: a mesma cor, mais clara — "já comprometido, ainda não pago" */}
          {budget.totalPending > 0 && (
            <div
              className={clsx("barra-cresce h-full rounded-r-full opacity-35", cor.barra)}
              style={{
                width: `${Math.max(0, Math.min((budget.totalPending / budget.totalBudget) * 100, 100 - budget.percent))}%`,
                animationDelay: "200ms",
              }}
            />
          )}
        </div>
        <div
          aria-hidden
          className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-foreground/70"
          style={{ left: `calc(${Math.min(budget.pacePercent, 100)}% - 1px)` }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-foreground-muted">
        <span className={clsx(adiantado >= 3 && "font-medium text-flag")}>
          {budget.percent.toFixed(0)}% usado{adiantado >= 3 ? " · acima do ritmo" : ""}
        </span>
        <span>▏ideal até hoje: {budget.pacePercent.toFixed(0)}%</span>
      </div>

      <ul className="mt-4 flex flex-col gap-2.5 border-t border-border pt-4">
        {linhas.map((linha, index) => {
          const corLinha = COR_ESTADO[linha.status];
          return (
            <li key={linha.category.id}>
              <PressableLink
                href={`/historico?categoryId=${linha.category.id}`}
                ripple={linha.category.color}
                className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors duration-200 hover:bg-surface-hover"
              >
                <CategoryIcon icon={linha.category.icon} color={linha.category.color} size={13} />
                <span className="min-w-0 flex-1">
                  <span className="mb-1 flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-medium">{linha.category.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-foreground-muted">
                      <span className={clsx("font-semibold", linha.status !== "ok" && corLinha.texto)}>
                        {formatCurrency(linha.spent)}
                      </span>{" "}
                      / {formatCurrency(linha.budget)}
                    </span>
                  </span>
                  <span className="block h-1.5 overflow-hidden rounded-full bg-surface-muted">
                    <span
                      className={clsx("barra-cresce block h-full rounded-full", corLinha.barra)}
                      style={{ width: `${Math.min(linha.percent, 100)}%`, animationDelay: `${120 + index * 60}ms` }}
                    />
                  </span>
                </span>
              </PressableLink>
            </li>
          );
        })}
      </ul>
      {budget.lines.length > MAX_LINHAS && (
        <p className="mt-2 text-center text-xs text-foreground-muted">
          + {budget.lines.length - MAX_LINHAS} categorias com orçamento
        </p>
      )}
    </section>
  );
}
