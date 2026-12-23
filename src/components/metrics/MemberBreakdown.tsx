import { MemberAvatar } from "@/components/MemberAvatar";
import { formatCurrency } from "@/lib/format";

/** Total registado por cada membro este mês, em barras — "quem está a lançar o quê". */
export function MemberBreakdown({
  users,
  byMember,
}: {
  users: { id: string; name: string }[];
  byMember: { memberId: string | null; total: number; count: number }[];
}) {
  const total = byMember.reduce((sum, entry) => sum + entry.total, 0);
  if (total <= 0) {
    return <p className="py-4 text-center text-sm text-foreground-muted">Ainda sem despesas este mês.</p>;
  }

  const porId = new Map(byMember.map((entry) => [entry.memberId, entry]));
  const linhas = [
    ...users.map((user) => ({ key: user.id, user, ...(porId.get(user.id) ?? { total: 0, count: 0 }) })),
    // despesas de antes de a app guardar o autor
    ...(porId.has(null) ? [{ key: "sem-autor", user: null, ...porId.get(null)! }] : []),
  ].sort((a, b) => b.total - a.total);

  return (
    <ul className="flex flex-col gap-3">
      {linhas.map((linha, index) => {
        const percent = (linha.total / total) * 100;
        return (
          <li key={linha.key} className="flex items-center gap-3">
            {linha.user ? (
              <MemberAvatar id={linha.user.id} name={linha.user.name} size={28} />
            ) : (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs text-foreground-muted">
                ?
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-medium">{linha.user?.name ?? "Sem autor (registos antigos)"}</span>
                <span className="shrink-0 text-xs tabular-nums text-foreground-muted">
                  {formatCurrency(linha.total)} · {linha.count} {linha.count === 1 ? "registo" : "registos"}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="barra-cresce h-full rounded-full bg-accent"
                  style={{ width: `${Math.max(percent, linha.total > 0 ? 2 : 0)}%`, animationDelay: `${index * 60}ms` }}
                />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
