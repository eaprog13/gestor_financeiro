"use client";

import { useState, useTransition, type SubmitEvent } from "react";
import { X } from "lucide-react";
import clsx from "clsx";
import { subDays } from "date-fns";
import { createExpense, deleteExpense, type ExpenseFormState } from "@/app/actions";
import { CategoryIcon } from "@/components/CategoryIcon";
import dynamic from "next/dynamic";
import { useToast } from "@/components/feedback/Toaster";
import { Button } from "@/components/ui/button";
import { Pressable } from "@/components/ui/pressable";
import { toDateInputValue } from "@/lib/format";
import type { Category } from "@/core/types";

const idleState: ExpenseFormState = { status: "idle" };

// O arrastar (dnd-kit) só é preciso no modo "Reordenar", raramente usado:
// carregado só quando se entra nele, em vez de pesar no JavaScript do início.
const CategoryGrid = dynamic(() => import("@/components/CategoryGrid").then((m) => m.CategoryGrid), {
  loading: () => (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="esqueleto h-18 rounded-xl" />
      ))}
    </div>
  ),
});

/**
 * Registo rápido: tocar na categoria → valor → Guardar. Depois de guardar
 * volta logo à grelha (pronto para a próxima despesa) e confirma com um
 * aviso que permite "Anular" — em vez de ficar parado à espera.
 *
 * "embedded": dentro da folha do "+" (QuickAddDrawer) — sem cartão à volta
 * nem "Reordenar", e "onSaved" fecha a folha depois de guardar.
 */
export function QuickAddPanel({
  categories,
  embedded = false,
  onSaved,
}: {
  categories: Category[];
  embedded?: boolean;
  onSaved?: () => void;
}) {
  const [selected, setSelected] = useState<Category | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [date, setDate] = useState(() => toDateInputValue());
  // id da última categoria onde se guardou: o ícone dá um salto ao voltar à grelha
  const [acabadaDeGuardar, setAcabadaDeGuardar] = useState<{ id: string; vez: number } | null>(null);
  // Arrastar para reordenar é um modo à parte, não o toque normal: os dois
  // gestos (tocar para escolher / arrastar para mover) competiam pelo
  // mesmo alvo se estivessem sempre ativos ao mesmo tempo.
  const [aReordenar, setAReordenar] = useState(false);
  const avisar = useToast();

  const hoje = toDateInputValue();
  const ontem = toDateInputValue(subDays(new Date(), 1));

  function escolher(category: Category) {
    setError(null);
    setDate(toDateInputValue());
    setSelected(category);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const category = selected;
    setError(null);

    startTransition(async () => {
      const result = await createExpense(idleState, formData);
      if (result.status === "success" && category) {
        setSelected(null);
        setAcabadaDeGuardar({ id: category.id, vez: Date.now() });
        onSaved?.();
        const id = result.expenseId;
        avisar({
          message: `Guardado · ${result.message}`,
          action: id
            ? {
                label: "Anular",
                onClick: async () => {
                  const anulado = await deleteExpense(id);
                  avisar(
                    anulado.ok
                      ? { message: "Registo anulado." }
                      : { message: "Não foi possível anular.", tone: "error" },
                  );
                },
              }
            : undefined,
        });
      } else {
        setError(result.message ?? "Não foi possível guardar.");
      }
    });
  }

  return (
    <div className={embedded ? undefined : "rounded-2xl border border-border bg-surface p-4 sm:p-5"}>
      {!embedded && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground-muted">Registo rápido</h2>
          {!selected && (
            <Button variant="ghost" size="sm" onClick={() => setAReordenar((v) => !v)}>
              {aReordenar ? "Concluído" : "Reordenar"}
            </Button>
          )}
        </div>
      )}

      {!selected ? (
        aReordenar ? (
          <CategoryGrid categories={categories} />
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {categories.map((category) => {
              const pulou = acabadaDeGuardar?.id === category.id;
              return (
                <Pressable
                  key={category.id}
                  type="button"
                  onClick={() => escolher(category)}
                  // a onda leva a cor da categoria: o toque "pinta" o botão escolhido
                  ripple={category.color}
                  className={clsx(
                    "flex flex-col items-center gap-2 rounded-xl border bg-surface-muted px-2 py-3 text-center transition-[border-color,box-shadow,background-color] duration-200 hover:border-accent/40 hover:bg-surface-hover hover:shadow-sm",
                    pulou ? "border-accent/50" : "border-transparent",
                  )}
                >
                  <span key={pulou ? acabadaDeGuardar.vez : undefined} className={pulou ? "animate-guardado" : undefined}>
                    <CategoryIcon icon={category.icon} color={category.color} size={18} />
                  </span>
                  <span className="text-xs font-medium leading-tight">{category.name}</span>
                </Pressable>
              );
            })}
          </div>
        )
      ) : (
        <form onSubmit={handleSubmit} key={selected.id} className="animate-entrada flex flex-col gap-3">
          <input type="hidden" name="categoryId" value={selected.id} />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CategoryIcon icon={selected.icon} color={selected.color} size={18} />
              <span className="font-medium">{selected.name}</span>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setSelected(null)} aria-label="Cancelar" className="rounded-full">
              <X size={18} />
            </Button>
          </div>

          {/* Valor em destaque: é o único campo que quase sempre se preenche */}
          <label className="flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 transition-colors focus-within:border-accent">
            <span className="sr-only">Valor em euros</span>
            <input
              autoFocus
              required
              type="text"
              inputMode="decimal"
              autoComplete="off"
              name="amount"
              placeholder="0,00"
              className="min-w-0 flex-1 bg-transparent text-3xl font-semibold tabular-nums text-foreground outline-none placeholder:text-foreground-muted/40"
            />
            <span aria-hidden className="text-2xl font-semibold text-foreground-muted">
              €
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { valor: hoje, rotulo: "Hoje" },
              { valor: ontem, rotulo: "Ontem" },
            ].map((opcao) => (
              <Pressable
                key={opcao.rotulo}
                type="button"
                aria-pressed={date === opcao.valor}
                onClick={() => setDate(opcao.valor)}
                className={clsx(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-all active:scale-95",
                  date === opcao.valor
                    ? "border-accent bg-accent/10 text-accent"
                    : "border-border text-foreground-muted hover:text-foreground",
                )}
              >
                {opcao.rotulo}
              </Pressable>
            ))}
            <label className="ml-auto">
              <span className="sr-only">Data</span>
              <input
                required
                type="date"
                name="date"
                max={hoje}
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className={clsx(
                  "rounded-full border bg-surface px-3 py-1 text-sm outline-none focus:border-accent",
                  date !== hoje && date !== ontem ? "border-accent text-accent" : "border-border text-foreground-muted",
                )}
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs font-medium text-foreground-muted">
            Nota (opcional)
            <input
              type="text"
              name="note"
              maxLength={200}
              placeholder="ex: compras da semana"
              className="rounded-lg border border-border bg-surface px-3 py-2 text-base text-foreground outline-none focus:border-accent"
            />
          </label>

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" disabled={isPending} className="w-full">
            {isPending ? "A guardar…" : "Guardar despesa"}
          </Button>
        </form>
      )}
    </div>
  );
}
