import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // The repo has other unrelated projects (and lockfiles) above this folder;
  // pin the workspace root so Turbopack doesn't try to infer it.
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Sem isto, o Next manda "X-Powered-By: Next.js" em toda a resposta — não
  // há razão para anunciar a framework a quem estiver a sondar o site.
  poweredByHeader: false,
  experimental: {
    // Voltar a uma página visitada há menos de 30 s (Início → Histórico →
    // Início) reaproveita-a no browser em vez de a pedir outra vez ao
    // servidor: a navegação entre separadores fica instantânea. Qualquer
    // gravação (Server Actions com revalidatePath) invalida esta cache, por
    // isso o que cada pessoa regista aparece logo; só o que OUTRO membro
    // registar pode demorar até 30 s a aparecer sem recarregar. Ver
    // node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/staleTimes.md
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;
