import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { autenticacaoDoPedido } from "@/composition/autenticacaoPedido";
import { COOKIE_ATIVIDADE, verificarAtividade } from "@/lib/security/sessionActivity";
import { sessaoDoToken } from "@/core/services/authService";
import { limparCookiesSessao } from "@/lib/security/sessionCookies";

/**
 * Camada web: quem está autenticado no pedido atual. A sessão vem do
 * fornecedor de autenticação (src/composition/autenticacao.ts) e só conta
 * se for de um membro da família (sessaoDoToken, em core/services/authService.ts)
 * — segunda linha de defesa, o proxy (src/proxy.ts) já fecha as outras.
 */

export type SessionPayload = {
  sub: string;
  email: string;
  name: string;
};

// cache(): o layout, a página e o perfil (getCurrentProfile em lib/data.ts)
// pedem a sessão no mesmo pedido — sem isto, cada um voltava a validar o
// token no Supabase Auth (uma ida à rede de cada vez).
export const getSession = cache(async (): Promise<SessionPayload | null> => {
  // Só a assinatura do token (local, sem ida ao Supabase): o proxy já
  // validou esta sessão no Supabase neste mesmo pedido — repetir era uma
  // segunda ida à rede (~85 ms) em cada página.
  const utilizador = await sessaoDoToken(await autenticacaoDoPedido());
  if (!utilizador) return null;

  // O timeout de inatividade (30 min) e a duração máxima (12 h) eram
  // verificados SÓ no proxy — e o proxy ignora, por desenho, os pedidos
  // marcados como prefetch (cabeçalhos "next-router-prefetch"/"purpose",
  // ver o matcher em src/proxy.ts). Esses cabeçalhos são escritos por
  // quem faz o pedido: com os cookies do Supabase de uma sessão já
  // expirada por inatividade, bastava acrescentá-los para ler páginas e
  // chamar Server Actions sem passar pelo timeout. Verificado aqui também,
  // o timeout vale em todo o lado onde se pede a sessão. (Só leitura: num
  // Server Component não se podem apagar cookies — é o proxy que termina
  // a sessão no Supabase no próximo pedido normal.)
  const atividade = verificarAtividade((await cookies()).get(COOKIE_ATIVIDADE)?.value, utilizador.id, Date.now());
  if (!atividade.valida) return null;

  return { sub: utilizador.id, email: utilizador.email, name: utilizador.name };
});

/** Usado nas Server Actions: lança se não houver sessão válida. */
export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new Error("Não autenticado.");
  return session;
}

export async function destroySession() {
  await (await autenticacaoDoPedido()).sair();
  await limparCookiesSessao();
}
