"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Pencil, Repeat } from "lucide-react";
import clsx from "clsx";
import { deleteExpense } from "@/app/actions";
import { registerRecurring } from "@/app/recurringActions";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useToast } from "@/components/feedback/Toaster";
import { formatCurrency } from "@/lib/format";

export type RecurringItem = {
  id: string;
  name: string;
  icon: string;
  color: string;
  amount: number;
  dayOfMonth: number;
  /** Despesa deste mês já registada a partir desta fixa (valor real, pode diferir do habitual). */
  registered: { expenseId: string; amount: number } | null;
  late: boolean;
};

/**
 * Despesas fixas do mês, como uma lista de verificação: as que faltam têm
 * um botão "Registar" (um toque, com o valor habitual — ou outro, só este
 * mês, no lápis); as registadas ficam com um visto. Nada é criado sozinho.
 */
export function RecurringCard({ items, monthLabel }: { items: RecurringItem[]; monthLabel: string }) {
  const registadas = items.filter((item) => item.registered).length;
  const tudo = registadas === items.length;
  const percent = items.length > 0 ? (registadas / items.length) * 100 : 0;

  // por registar primeiro (as atrasadas à cabeça), depois as já registadas
  const ordenadas = [...items].sort(
    (a, b) =>
      Number(Boolean(a.registered)) - Number(Boolean(b.registered)) ||
      Number(b.late) - Number(a.late) ||
      a.dayOfMonth - b.dayOfMonth,
  );

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground-muted">
          <Repeat size={14} aria-hidden /> Despesas fixas · {monthLabel}
        </h2>
        {tudo ? (
          <span className="animate-selo inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">
            <Check size={12} aria-hidden /> Tudo registado
          </span>
        ) : (
          <span className="text-xs font-medium tabular-nums text-foreground-muted">
            {registadas} de {items.length}
          </span>
        )}
      </div>

      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-surface-muted">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>

      <ul className="flex flex-col divide-y divide-border">
        {ordenadas.map((item) => (
          <RecurringRow key={item.id} item={item} />
        ))}
      </ul>

      <Link href="/categorias#despesas-fixas" className="mt-2 inline-block text-xs font-medium text-accent hover:underline">
        Gerir despesas fixas
      </Link>
    </section>
  );
}

function RecurringRow({ item }: { item: RecurringItem }) {
  const [aRegistar, iniciar] = useTransition();
  const [outroValor, setOutroValor] = useState(false);
  const [valor, setValor] = useState("");
  const avisar = useToast();

  function registar() {
    iniciar(async () => {
      const resultado = await registerRecurring(item.id, outroValor ? valor : undefined);
      if (!resultado.ok) {
        avisar({ message: resultado.message, tone: "error" });
        return;
      }
      setOutroValor(false);
      setValor("");
      const id = resultado.expenseId;
      avisar({
        message: `Registado · ${resultado.message}`,
        action: id
          ? {
              label: "Anular",
              onClick: async () => {
                const anulado = await deleteExpense(id);
                avisar(anulado.ok ? { message: "Registo anulado." } : { message: "Não foi possível anular.", tone: "error" });
              },
            }
          : undefined,
      });
    });
  }

  const feita = item.registered !== null;

  return (
    <li className={clsx("py-2.5 transition-opacity", feita && "opacity-70")}>
      <div className="flex items-center gap-3">
        <CategoryIcon icon={item.icon} color={item.color} size={14} />
        <div className="min-w-0 flex-1">
          <p className={clsx("truncate text-sm font-medium", feita && "line-through decoration-foreground-muted/40")}>
            {item.name}
          </p>
          <p className="text-xs text-foreground-muted">
            {feita ? (
              "Registada este mês"
            ) : item.late ? (
              <span className="font-medium text-flag">Costuma ser a {item.dayOfMonth} · por registar</span>
            ) : (
              `Dia ${item.dayOfMonth}`
            )}
          </p>
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums">
          {formatCurrency(item.registered?.amount ?? item.amount)}
        </span>
        {feita ? (
          <span
            aria-label="Registada"
            className="animate-selo flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent"
          >
            <Check size={16} />
          </span>
        ) : (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setOutroValor((v) => !v)}
              aria-label={`Outro valor este mês: ${item.name}`}
              aria-pressed={outroValor}
              className={clsx(
                "rounded-lg p-2 transition-colors hover:bg-surface-muted",
                outroValor ? "text-accent" : "text-foreground-muted",
              )}
            >
              <Pencil size={14} />
            </button>
            {!outroValor && (
              <button
                type="button"
                onClick={registar}
                disabled={aRegistar}
                className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition-all active:scale-95 disabled:opacity-60"
              >
                {aRegistar ? "…" : "Registar"}
              </button>
            )}
          </div>
        )}
      </div>

      {outroValor && !feita && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            registar();
          }}
          className="animate-entrada mt-2 flex items-center gap-2 pl-[2.4rem]"
        >
          <label className="flex min-w-0 flex-1 items-center rounded-lg border border-border bg-surface pr-3 focus-within:border-accent">
            <span className="sr-only">Valor este mês</span>
            <input
              autoFocus
              required
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={valor}
              onChange={(event) => setValor(event.target.value)}
              placeholder={item.amount.toFixed(2).replace(".", ",")}
              className="min-w-0 flex-1 bg-transparent px-3 py-1.5 text-sm tabular-nums outline-none"
            />
            <span aria-hidden className="text-sm text-foreground-muted">
              €
            </span>
          </label>
          <button
            type="submit"
            disabled={aRegistar}
            className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition-all active:scale-95 disabled:opacity-60"
          >
            {aRegistar ? "…" : "Registar"}
          </button>
        </form>
      )}
    </li>
  );
}
