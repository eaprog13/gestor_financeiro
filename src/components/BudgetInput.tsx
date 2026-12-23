/** Campo "Orçamento mensal" dos formulários de categoria — vazio = sem orçamento. */
export function BudgetInput({ defaultValue }: { defaultValue?: number | null }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-foreground-muted">
      <span>
        Orçamento mensal <span className="font-normal">(opcional)</span>
      </span>
      <span className="flex items-center rounded-lg border border-border bg-surface pr-3 transition-colors focus-within:border-accent">
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          name="budget"
          placeholder="ex: 300"
          defaultValue={defaultValue ? String(defaultValue).replace(".", ",") : ""}
          className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-foreground tabular-nums outline-none"
        />
        <span aria-hidden className="text-sm text-foreground-muted">
          €/mês
        </span>
      </span>
      <span className="font-normal">Vê no início quanto ainda podes gastar por dia. Deixa vazio para não ter limite.</span>
    </label>
  );
}
