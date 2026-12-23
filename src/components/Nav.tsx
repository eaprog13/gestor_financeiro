"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as m from "motion/react-m";
import { Gauge, LayoutGrid, ListTree, Palette, Plus, Tags } from "lucide-react";
import clsx from "clsx";
import { LogoutButton } from "@/components/LogoutButton";
import { Logo } from "@/components/Logo";
import { useAbrirRegisto } from "@/components/expenses/QuickAddDrawer";
import { MOLA, Pressable, PressableLink } from "@/components/ui/pressable";

// Ordem = ordem no ecrã: é o que decide a direção da transição entre páginas
// (separador à direita → a página nova vem da direita). Preferências só no
// menu largo — no telemóvel vive no ícone do topo.
const links = [
  { href: "/", label: "Início", icon: LayoutGrid },
  { href: "/historico", label: "Histórico", icon: ListTree },
  { href: "/metricas", label: "Métricas", icon: Gauge },
  { href: "/categorias", label: "Categorias", icon: Tags },
  // "Utilizadores" (raramente usado) vive dentro de Preferências — ver isActive
  { href: "/preferencias", label: "Preferências", icon: Palette },
];

const INDICE_PREFERENCIAS = links.length - 1;

/** Separador à direita do atual → "avança" (a página nova vem da direita); à esquerda → "recua". */
function direcao(indiceAtual: number, indice: number): string[] | undefined {
  if (indiceAtual < 0 || indice === indiceAtual) return undefined;
  return [indice > indiceAtual ? "nav-forward" : "nav-back"];
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/preferencias") return pathname.startsWith(href) || pathname.startsWith("/settings");
  return pathname.startsWith(href);
}

/**
 * Dois menus, um por tamanho de ecrã:
 * - a partir de "md": separadores no cabeçalho, com o fundo do ativo a
 *   deslizar de um para o outro;
 * - no telemóvel (onde a app é mais usada): barra fixa em baixo, ao alcance
 *   do polegar, com um "+" ao centro que abre o registo rápido em qualquer
 *   página (QuickAddDrawer). Substitui o antigo menu hambúrguer, que
 *   escondia a navegação atrás de um toque a mais.
 * Os indicadores usam layoutId do Motion: o layout não desmonta entre
 * páginas, por isso o Motion anima o mesmo indicador da posição antiga
 * para a nova, com mola.
 */
export function Nav({ userName }: { userName: string }) {
  const pathname = usePathname();
  const indiceAtual = links.findIndex(({ href }) => isActive(pathname, href));
  const abrirRegisto = useAbrirRegisto();

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-surface/90 backdrop-blur">
        {/* Grid "1fr auto 1fr": o menu fica realmente centrado, seja qual for
            a largura do logótipo e das ações dos lados. */}
        <div className="mx-auto grid max-w-4xl grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" transitionTypes={direcao(indiceAtual, 0)} aria-label="Início" className="justify-self-start">
            <Logo size={32} />
          </Link>

          <nav aria-label="Principal" className="hidden gap-1 md:flex">
            {links.map(({ href, label, icon: Icon }, indice) => {
              const active = isActive(pathname, href);
              return (
                <PressableLink
                  key={href}
                  href={href}
                  transitionTypes={direcao(indiceAtual, indice)}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200",
                    active ? "text-accent" : "text-foreground-muted hover:bg-surface-hover hover:text-foreground",
                  )}
                >
                  {active && (
                    <m.span
                      layoutId="nav-ativo-largo"
                      transition={MOLA}
                      aria-hidden
                      className="absolute inset-0 rounded-lg bg-accent/12 ring-1 ring-accent/25"
                    />
                  )}
                  <Icon size={16} className="relative" />
                  <span className="relative">{label}</span>
                </PressableLink>
              );
            })}
          </nav>

          {/* coluna do meio no telemóvel: vazia (a navegação está em baixo) */}
          <span className="md:hidden" />

          <div className="flex items-center justify-self-end gap-1.5">
            <span className="hidden text-sm text-foreground-muted md:inline">{userName}</span>
            <PressableLink
              href="/preferencias"
              transitionTypes={direcao(indiceAtual, INDICE_PREFERENCIAS)}
              aria-label="Preferências"
              aria-current={indiceAtual === INDICE_PREFERENCIAS ? "page" : undefined}
              className={clsx(
                "flex h-9 w-9 items-center justify-center rounded-lg transition-colors md:hidden",
                indiceAtual === INDICE_PREFERENCIAS ? "bg-accent/12 text-accent" : "text-foreground-muted hover:bg-surface-hover",
              )}
            >
              <Palette size={18} />
            </PressableLink>
            <LogoutButton />
          </div>
        </div>
      </header>

      {/* Barra de baixo (telemóvel): 2 separadores | + | 2 separadores */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2">
          {links.slice(0, 2).map((link, indice) => (
            <SeparadorMovel key={link.href} link={link} ativo={indiceAtual === indice} tipos={direcao(indiceAtual, indice)} />
          ))}
          <div className="flex justify-center">
            <Pressable
              type="button"
              onClick={abrirRegisto}
              aria-label="Registar despesa"
              className="-mt-5 mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg shadow-accent/35 ring-4 ring-surface"
            >
              <Plus size={26} strokeWidth={2.5} />
            </Pressable>
          </div>
          {links.slice(2, 4).map((link, i) => {
            const indice = i + 2;
            return (
              <SeparadorMovel key={link.href} link={link} ativo={indiceAtual === indice} tipos={direcao(indiceAtual, indice)} />
            );
          })}
        </div>
      </nav>
    </>
  );
}

function SeparadorMovel({
  link: { href, label, icon: Icon },
  ativo,
  tipos,
}: {
  link: (typeof links)[number];
  ativo: boolean;
  tipos: string[] | undefined;
}) {
  return (
    <PressableLink
      href={href}
      transitionTypes={tipos}
      aria-current={ativo ? "page" : undefined}
      className={clsx(
        "flex flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] font-medium transition-colors",
        ativo ? "text-accent" : "text-foreground-muted",
      )}
    >
      <span className="relative flex h-7 w-12 items-center justify-center">
        {ativo && (
          <m.span
            layoutId="nav-ativo-movel"
            transition={MOLA}
            aria-hidden
            className="absolute inset-0 rounded-full bg-accent/14"
          />
        )}
        <Icon size={19} className="relative" strokeWidth={ativo ? 2.4 : 2} />
      </span>
      {label}
    </PressableLink>
  );
}
