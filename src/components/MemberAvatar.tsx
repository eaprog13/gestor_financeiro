import clsx from "clsx";

// Paleta fixa e discreta: a mesma pessoa tem sempre a mesma cor, em qualquer ecrã.
const CORES = ["#6366f1", "#0ea5e9", "#f59e0b", "#ec4899", "#14b8a6", "#8b5cf6"];

function corDe(id: string) {
  let soma = 0;
  for (const letra of id) soma = (soma * 31 + letra.charCodeAt(0)) >>> 0;
  return CORES[soma % CORES.length]!;
}

/** Inicial do membro num círculo — "quem registou" sem ocupar espaço na linha. */
export function MemberAvatar({ id, name, size = 18, className }: { id: string; name: string; size?: number; className?: string }) {
  const cor = corDe(id);
  return (
    <span
      title={name}
      aria-hidden
      className={clsx("inline-flex shrink-0 items-center justify-center rounded-full font-semibold uppercase", className)}
      style={{ width: size, height: size, fontSize: size * 0.5, backgroundColor: `${cor}26`, color: cor }}
    >
      {name.trim().charAt(0) || "?"}
    </span>
  );
}
