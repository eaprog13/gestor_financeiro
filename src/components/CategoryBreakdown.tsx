import { ViewTransition } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { CategoryViewPicker } from "@/components/CategoryViewPicker";
import { formatCurrency } from "@/lib/format";
import type { Category } from "@/core/types";

const MAX_ROWS = 8;

/**
 * Cada linha leva ao histórico já filtrado por essa categoria (e pelo mês,
 * na vista mensal) — "porque é que gastei tanto aqui?" fica a um toque.
 */
export function CategoryBreakdown({
  breakdown,
  total,
  label,
  view,
  monthOptions,
}: {
  breakdown: { category: Category; total: number }[];
  total: number;
  /** "2026" (vista "year") ou "Agosto 2026" (vista "yyyy-MM") — já formatado. */
  label: string;
  view: string;
  monthOptions: { value: string; label: string }[];
}) {
  const isYear = view === "year";

  if (breakdown.length === 0 || total <= 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div className="mb-1 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground-muted">Despesas por categoria · {label}</h2>
          <CategoryViewPicker current={view} monthOptions={monthOptions} />
        </div>
        <p className="py-6 text-center text-sm text-foreground-muted">
          Sem despesas {isYear ? "este ano" : "neste mês"} para mostrar aqui.
        </p>
      </div>
    );
  }

  const visible = breakdown.slice(0, MAX_ROWS);
  const rest = breakdown.slice(MAX_ROWS);
  const restTotal = rest.reduce((sum, entry) => sum + entry.total, 0);
  // vista do ano: o histórico não filtra por ano, por isso mostra a categoria em todos os meses ("month=" vazio)
  const filtroMes = isYear ? "" : view;

  const rows = [
    ...visible.map((entry) => ({
      key: entry.category.id,
      name: entry.category.name,
      icon: entry.category.icon,
      color: entry.category.color,
      total: entry.total,
      href: `/historico?month=${filtroMes}&categoryId=${entry.category.id}`,
    })),
    ...(rest.length > 0
      ? [
          {
            key: "outras",
            name: `Outras (${rest.length})`,
            icon: "MoreHorizontal",
            color: "#6b7280",
            total: restTotal,
            href: `/historico?month=${filtroMes}`,
          },
        ]
      : []),
  ];

  return (
    <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground-muted">Despesas por categoria · {label}</h2>
        <CategoryViewPicker current={view} monthOptions={monthOptions} />
      </div>
      {/* trocar de vista (ano ↔ mês): o conteúdo antigo desvanece e o novo aparece no mesmo sítio */}
      <ViewTransition key={view} enter="troca" exit="troca" default="none">
        <div className="flex flex-col gap-1">
          {rows.map((row, index) => {
            const percent = total > 0 ? (row.total / total) * 100 : 0;
            return (
              <Link
                key={row.key}
                href={row.href}
                className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-muted"
              >
                <CategoryIcon icon={row.icon} color={row.color} size={14} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-medium">{row.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-foreground-muted">
                      {formatCurrency(row.total)} · {percent.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="barra-cresce h-full rounded-full"
                      style={{
                        width: `${Math.max(percent, 2)}%`,
                        backgroundColor: row.color,
                        animationDelay: `${index * 50}ms`,
                      }}
                    />
                  </div>
                </div>
                <ChevronRight
                  size={14}
                  aria-hidden
                  className="shrink-0 text-foreground-muted/40 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground-muted"
                />
              </Link>
            );
          })}
        </div>
      </ViewTransition>
    </div>
  );
}
