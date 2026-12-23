"use client";

import { ChevronRight, Flame, Repeat } from "lucide-react";
import clsx from "clsx";
import { CategoryIcon } from "@/components/CategoryIcon";
import { MemberAvatar } from "@/components/MemberAvatar";
import { useExpenseEditor } from "@/components/expenses/ExpenseEditor";
import { Pressable } from "@/components/ui/pressable";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Category, Expense } from "@/core/types";
import type { ExpenseTier } from "@/lib/metrics";

// Jogo de cores para despesas grandes (ver lib/metrics.ts,
// classificarMagnitude): uma família própria — dourado (--flag) — que não
// reutiliza o verde/vermelho já usados em KpiCard/MoversList para "gastei
// mais/menos que o período anterior". Uma despesa grande não é "boa" nem
// "má", só notável. Mesmo padrão de "tinta suave" (bg-flag/N text-flag) já
// usado pelo DeltaPill do KpiCard — nunca uma cor sólida a preencher a
// linha, para continuar legível com qualquer cor de destaque escolhida em
// /preferencias. Quanto maior a janela de que é recorde (dia < semana <
// mês < ano), mais forte a tinta e o peso do texto.
const TIER_STYLE: Record<ExpenseTier, { label: string; wash: string; text: string; flame: string } | null> = {
  // Mesma tinta --flag, mas sem fundo (só o texto/ícone) e a esmaecer — é um
  // aviso mais brando que os "record-*" a seguir: ainda não bateu recorde
  // nenhum, só está perto (≥70%) do recorde do mês (ver classificarMagnitude).
  "near-record-month": { label: "Quase recorde do mês", wash: "", text: "text-flag/70", flame: "opacity-40" },
  "record-day": { label: "Maior do dia", wash: "bg-flag/5", text: "text-flag", flame: "opacity-60" },
  "record-week": { label: "Maior da semana", wash: "bg-flag/10", text: "text-flag font-medium", flame: "" },
  "record-month": { label: "Maior do mês", wash: "bg-flag/15", text: "text-flag font-semibold", flame: "" },
  "record-year": {
    label: "Maior do ano",
    wash: "bg-flag/20 border-l-2 border-flag",
    text: "text-flag font-bold",
    flame: "",
  },
  normal: null,
};

/**
 * Uma despesa numa lista. A linha inteira é um botão (com mola e onda ao
 * toque): tocar abre a folha de edição (ExpenseEditor, no layout), onde
 * também se apaga — um alvo de toque grande em vez de um caixote pequeno.
 */
export function ExpenseRow({
  expense,
  showDate = false,
}: {
  expense: Expense & { category: Category; tier?: ExpenseTier; author?: { id: string; name: string } | null };
  showDate?: boolean;
}) {
  const editar = useExpenseEditor();
  const style = TIER_STYLE[expense.tier ?? "normal"];
  const detalhe = [showDate ? formatDate(expense.date) : null, expense.note].filter(Boolean).join(" · ");
  const autor = expense.author ?? null;

  return (
    <Pressable
      type="button"
      onClick={() =>
        editar({
          id: expense.id,
          amount: expense.amount,
          date: expense.date,
          note: expense.note,
          categoryId: expense.categoryId,
        })
      }
      aria-label={`Editar despesa: ${expense.category.name}, ${formatCurrency(expense.amount)}${detalhe ? `, ${detalhe}` : ""}${
        autor ? `, registada por ${autor.name}` : ""
      }`}
      className={clsx(
        "group -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors duration-200 hover:bg-surface-hover",
        style?.wash,
      )}
    >
      {/* ícone da categoria com a inicial de quem registou "colada" no canto */}
      <span className="relative shrink-0">
        <CategoryIcon icon={expense.category.icon} color={expense.category.color} size={16} />
        {autor && (
          <MemberAvatar
            id={autor.id}
            name={autor.name}
            size={15}
            className="absolute -bottom-1 -right-1 ring-2 ring-surface"
          />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium">{expense.category.name}</span>
          {expense.recurringId && (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-surface-muted px-1.5 py-px text-[10px] font-medium text-foreground-muted">
              <Repeat size={9} aria-hidden /> fixa
            </span>
          )}
        </span>
        <span className="block truncate text-xs text-foreground-muted">
          {detalhe || "—"}
          {style && (
            <span className="ml-1.5 inline-flex items-center gap-0.5 font-medium text-flag">
              <Flame size={11} className={style.flame} /> {style.label}
            </span>
          )}
        </span>
      </span>
      <span className={clsx("shrink-0 text-sm tabular-nums", style ? style.text : "font-semibold")}>
        {formatCurrency(expense.amount)}
      </span>
      <ChevronRight
        size={16}
        aria-hidden
        className="shrink-0 text-foreground-muted/50 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-accent"
      />
    </Pressable>
  );
}
