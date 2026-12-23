"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Pencil, Plus, Repeat, X } from "lucide-react";
import clsx from "clsx";
import { createRecurring, deleteRecurring, updateRecurring } from "@/app/recurringActions";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ConfirmDeleteButton } from "@/components/ConfirmDeleteButton";
import { useToast } from "@/components/feedback/Toaster";
import { formatCurrency } from "@/lib/format";
import type { Category, RecurringExpense } from "@/core/types";

const DIAS = Array.from({ length: 28 }, (_, i) => i + 1);

/**
 * Lista e formulário das despesas fixas (secção de /categorias). Apagar pede
 * um segundo toque (ConfirmDeleteButton) — e não apaga as despesas já
 * registadas a partir dela.
 */
export function RecurringManager({ recurring, categories }: { recurring: RecurringExpense[]; categories: Category[] }) {
  const [aEditar, setAEditar] = useState<string | "nova" | null>(null);
  const categoriaPorId = new Map(categories.map((category) => [category.id, category]));

  return (
    <section id="despesas-fixas" className="scroll-mt-24 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <Repeat size={14} aria-hidden /> Despesas fixas
          </h2>
          <p className="mt-0.5 text-xs text-foreground-muted">
            Renda, luz, ginásio… Aparecem no início todos os meses para registar com um toque — e o orçamento já
            conta com elas.
          </p>
        </div>
      </div>

      {recurring.length > 0 && (
        <ul className="mb-3 flex flex-col divide-y divide-border">
          {recurring.map((fixa) => {
            const category = categoriaPorId.get(fixa.categoryId);
            if (!category) return null;
            return aEditar === fixa.id ? (
              <li key={fixa.id} className="py-3">
                <RecurringForm categories={categories} fixa={fixa} onFechar={() => setAEditar(null)} />
              </li>
            ) : (
              <RecurringRow key={fixa.id} fixa={fixa} category={category} onEditar={() => setAEditar(fixa.id)} />
            );
          })}
        </ul>
      )}

      {aEditar === "nova" ? (
        <RecurringForm categories={categories} onFechar={() => setAEditar(null)} />
      ) : (
        <button
          type="button"
          onClick={() => setAEditar("nova")}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border p-3 text-sm font-medium text-foreground-muted transition-colors hover:border-accent hover:text-accent"
        >
          <Plus size={16} /> Nova despesa fixa
        </button>
      )}
    </section>
  );
}

function RecurringRow({ fixa, category, onEditar }: { fixa: RecurringExpense; category: Category; onEditar: () => void }) {
  const avisar = useToast();
  const nome = fixa.note ?? category.name;

  return (
    <li className="flex items-center gap-3 py-2.5">
      <CategoryIcon icon={category.icon} color={category.color} size={14} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{nome}</p>
        <p className="truncate text-xs text-foreground-muted">
          Dia {fixa.dayOfMonth} · {category.name}
        </p>
      </div>
      <span className="shrink-0 text-sm font-semibold tabular-nums">{formatCurrency(fixa.amount)}</span>
      <button
        type="button"
        onClick={onEditar}
        aria-label={`Editar despesa fixa: ${nome}`}
        className="rounded-lg p-2 text-foreground-muted transition-colors hover:bg-surface-muted hover:text-accent"
      >
        <Pencil size={14} />
      </button>
      <ConfirmDeleteButton
        label={`Apagar despesa fixa: ${nome}`}
        onConfirm={async () => {
          const resultado = await deleteRecurring(fixa.id);
          avisar(resultado.ok ? { message: "Despesa fixa apagada." } : { message: "Não foi possível apagar.", tone: "error" });
        }}
      />
    </li>
  );
}

function RecurringForm({
  categories,
  fixa,
  onFechar,
}: {
  categories: Category[];
  fixa?: RecurringExpense;
  onFechar: () => void;
}) {
  const [erro, setErro] = useState<string | null>(null);
  const [aGuardar, iniciar] = useTransition();
  const avisar = useToast();

  function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setErro(null);
    iniciar(async () => {
      const resultado = fixa ? await updateRecurring(fixa.id, formData) : await createRecurring(formData);
      if (resultado.status === "success") {
        onFechar();
        avisar({ message: resultado.message ?? "Guardado." });
      } else {
        setErro(resultado.message ?? "Não foi possível guardar.");
      }
    });
  }

  const campo =
    "rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-accent";

  return (
    <form onSubmit={guardar} className="animate-entrada flex flex-col gap-3 rounded-xl border border-accent/40 p-3 sm:p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{fixa ? "Editar despesa fixa" : "Nova despesa fixa"}</h3>
        <button
          type="button"
          onClick={onFechar}
          aria-label="Cancelar"
          className="rounded-full p-1 text-foreground-muted hover:bg-surface-muted"
        >
          <X size={16} />
        </button>
      </div>

      <label className="flex flex-col gap-1 text-xs font-medium text-foreground-muted">
        Nome
        <input
          name="note"
          maxLength={200}
          defaultValue={fixa?.note ?? ""}
          placeholder="ex: Renda, Ginásio"
          className={campo}
        />
      </label>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <label className="col-span-2 flex flex-col gap-1 text-xs font-medium text-foreground-muted sm:col-span-1">
          Categoria
          <select name="categoryId" required defaultValue={fixa?.categoryId ?? ""} className={campo}>
            <option value="" disabled>
              Escolhe…
            </option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-foreground-muted">
          Valor (€)
          <input
            name="amount"
            required
            type="text"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={fixa ? fixa.amount.toFixed(2).replace(".", ",") : ""}
            placeholder="0,00"
            className={clsx(campo, "tabular-nums")}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-foreground-muted">
          Dia do mês
          <select name="dayOfMonth" defaultValue={fixa?.dayOfMonth ?? 1} className={campo}>
            {DIAS.map((dia) => (
              <option key={dia} value={dia}>
                {dia}
              </option>
            ))}
          </select>
        </label>
      </div>

      {erro && (
        <p role="alert" className="text-sm text-danger">
          {erro}
        </p>
      )}

      <button
        type="submit"
        disabled={aGuardar}
        className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-all active:scale-[0.99] disabled:opacity-60"
      >
        {aGuardar ? "A guardar…" : fixa ? "Guardar" : "Criar despesa fixa"}
      </button>
    </form>
  );
}
