import { ViewTransition } from "react";
import Link from "next/link";
import Form from "next/form";
import { Download, SearchX } from "lucide-react";
import { getHistory, groupByDay } from "@/lib/data";
import { ExpenseRow } from "@/components/ExpenseRow";
import { formatCurrency, formatDayHeading, toMonthInputValue } from "@/lib/format";
import { historyFiltersSchema } from "@/lib/validation";
import { agora } from "@/lib/tempo";

export default async function HistoricoPage({
  searchParams,
}: PageProps<"/historico">) {
  const params = await searchParams;
  // Sem "month" no URL: o mês corrente. "month=" vazio: todos os meses.
  // Tudo validado — um categoryId que não seja UUID (link estragado) antes
  // ia direto à base de dados e rebentava a página; agora é ignorado.
  const filtros = historyFiltersSchema.parse({
    month: typeof params.month === "string" ? params.month : toMonthInputValue(agora()),
    categoryId: typeof params.categoryId === "string" && params.categoryId !== "" ? params.categoryId : undefined,
    member: typeof params.member === "string" && params.member !== "" ? params.member : undefined,
    search: typeof params.search === "string" && params.search !== "" ? params.search : undefined,
  });

  const { expenses, categories, users, total } = await getHistory(filtros);
  const groups = groupByDay(expenses);
  const categoriaFiltrada = categories.find((category) => category.id === filtros.categoryId);
  const membroFiltrado = users.find((user) => user.id === filtros.member);

  // A exportação leva exatamente os filtros que estão no ecrã ("month=" vazio = todos os meses).
  const exportar = new URLSearchParams({ month: filtros.month ?? "" });
  const chaveFiltros = [filtros.month, filtros.categoryId, filtros.member, filtros.search].join("|");
  if (filtros.categoryId) exportar.set("categoryId", filtros.categoryId);
  if (filtros.member) exportar.set("member", filtros.member);
  if (filtros.search) exportar.set("search", filtros.search);

  return (
    <div className="flex flex-col gap-5">
      <div className="animate-entrada flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold">Histórico</h1>
          <p className="text-sm text-foreground-muted">
            {expenses.length === 1 ? "1 despesa" : `${expenses.length} despesas`} · {formatCurrency(total)}
            {categoriaFiltrada ? ` em ${categoriaFiltrada.name}` : ""}
            {membroFiltrado ? ` · registadas por ${membroFiltrado.name}` : ""}
            {!filtros.month ? " · todos os meses" : ""}
          </p>
        </div>
        {expenses.length > 0 && (
          // <a> e não <Link>: é um ficheiro para descarregar, não uma página
          <a
            href={`/historico/exportar?${exportar.toString()}`}
            download
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground-muted transition-colors hover:border-accent/50 hover:text-foreground"
          >
            <Download size={14} aria-hidden />
            Exportar CSV
          </a>
        )}
      </div>

      {/* key: com navegação no cliente os campos guardavam o valor antigo
          ("Limpar" não os limpava) — assim voltam a ler os filtros do URL */}
      <Form
        key={`filtros-${chaveFiltros}`}
        action="/historico"
        className="flex flex-wrap items-end gap-2 rounded-2xl border border-border bg-surface p-3"
      >
        <label className="flex flex-col gap-1 text-xs font-medium text-foreground-muted">
          Mês
          <input
            type="month"
            name="month"
            defaultValue={filtros.month ?? ""}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-foreground-muted">
          Categoria
          <select
            name="categoryId"
            defaultValue={filtros.categoryId ?? ""}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          >
            <option value="">Todas</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        {users.length > 1 && (
          <label className="flex flex-col gap-1 text-xs font-medium text-foreground-muted">
            Quem
            <select
              name="member"
              defaultValue={filtros.member ?? ""}
              className="rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            >
              <option value="">Todos</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex min-w-32 flex-1 flex-col gap-1 text-xs font-medium text-foreground-muted">
          Pesquisar nota
          <input
            type="search"
            name="search"
            maxLength={100}
            defaultValue={filtros.search ?? ""}
            placeholder="ex: prenda"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />
        </label>
        <button
          type="submit"
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-transform active:scale-95"
        >
          Filtrar
        </button>
        <Link
          href="/historico"
          className="rounded-lg px-4 py-2 text-sm font-medium text-foreground-muted hover:bg-surface-muted"
        >
          Limpar
        </Link>
      </Form>

      {/* filtrar troca só a lista (crossfade no mesmo sítio); o formulário fica quieto */}
      <ViewTransition key={`lista-${chaveFiltros}`} enter="troca" exit="troca" default="none">
        {groups.length === 0 ? (
          <div className="animate-entrada flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface p-8 text-center text-sm text-foreground-muted">
            <SearchX size={22} aria-hidden className="text-foreground-muted/60" />
            Nenhuma despesa encontrada com estes filtros.
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {groups.map((group, index) => {
              const totalDia = group.items.reduce((sum, expense) => sum + expense.amount, 0);
              return (
                <section
                  key={group.day.toISOString()}
                  className="animate-entrada rounded-2xl border border-border bg-surface p-4 sm:p-5"
                  // só os primeiros dias entram em cascata; o resto aparece logo
                  style={{ animationDelay: `${Math.min(index, 6) * 40 + 100}ms` }}
                >
                  <h2 className="mb-1 flex items-baseline justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-foreground-muted">
                    <span>{formatDayHeading(group.day)}</span>
                    <span className="tabular-nums normal-case tracking-normal">{formatCurrency(totalDia)}</span>
                  </h2>
                  <div className="divide-y divide-border">
                    {group.items.map((expense) => (
                      <ExpenseRow key={expense.id} expense={expense} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </ViewTransition>
    </div>
  );
}
