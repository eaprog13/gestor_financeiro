import { ViewTransition } from "react";

/**
 * Mostrado logo ao mudar de página, enquanto o servidor junta os dados
 * (todas as páginas leem dados frescos em cada pedido). Sem isto, a app
 * parecia "encravada" até a página nova chegar inteira. A forma imita um
 * ecrã típico (título, cartões, bloco grande) — não é nenhuma página em
 * particular, para servir todas. Ao chegar o conteúdo, o esqueleto
 * desvanece (".esqueleto-sai" em globals.css).
 */
export default function Loading() {
  return (
    <ViewTransition exit="esqueleto-sai" default="none">
      <div className="flex flex-col gap-5" aria-busy="true" aria-label="A carregar">
        <div className="flex flex-col gap-2">
          <div className="esqueleto h-6 w-40 rounded-lg" />
          <div className="esqueleto h-4 w-64 max-w-full rounded-lg" />
        </div>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="esqueleto h-20 rounded-2xl" />
          ))}
        </div>
        <div className="esqueleto h-48 rounded-2xl" />
        <div className="esqueleto h-32 rounded-2xl" />
      </div>
    </ViewTransition>
  );
}
