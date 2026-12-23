import { ChevronRight } from "lucide-react";
import { AnimatedNumber } from "@/components/motion/AnimatedNumber";
import { PressableLink } from "@/components/ui/pressable";

/**
 * Os três totais do topo do início. Cada um leva ao histórico do mês — o
 * passo natural depois de "gastei quanto?" é "em quê?".
 */
export function SummaryCards({
  monthLabel,
  monthTotal,
  todayTotal,
  monthCount,
  historyHref,
}: {
  monthLabel: string;
  monthTotal: number;
  todayTotal: number;
  monthCount: number;
  /** Histórico filtrado ao mês corrente. */
  historyHref: string;
}) {
  const items = [
    { label: monthLabel, value: monthTotal, format: "moeda" as const },
    { label: "Hoje", value: todayTotal, format: "moeda" as const },
    { label: "Registos este mês", value: monthCount, format: "inteiro" as const },
  ];

  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {items.map((item, index) => (
        // a animação de entrada fica no invólucro: no próprio cartão
        // disputava o transform com a mola do toque
        <div key={item.label} className="animate-entrada min-w-0" style={{ animationDelay: `${index * 60}ms` }}>
          <PressableLink
            href={historyHref}
            transitionTypes={["nav-forward"]}
            lift
            aria-label={`${item.label}: ver no histórico`}
            className="cartao-vivo group block h-full min-w-0 rounded-2xl border border-border bg-surface p-3 sm:p-4"
          >
            {/* Quebra em 2 linhas em vez de cortar (ex.: "Registos este mês"
                em ecrãs de 375px, com 3 cartões na mesma linha). */}
            <span className="flex items-start justify-between gap-1">
              <span className="line-clamp-2 text-xs font-medium leading-tight text-foreground-muted">{item.label}</span>
              <ChevronRight
                size={14}
                aria-hidden
                className="hidden shrink-0 text-foreground-muted/40 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-accent sm:block"
              />
            </span>
            <span className="mt-1 block truncate text-lg font-semibold tabular-nums sm:text-xl">
              <AnimatedNumber value={item.value} format={item.format} />
            </span>
          </PressableLink>
        </div>
      ))}
    </div>
  );
}
