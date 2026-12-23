import { format } from "date-fns";
import { getSession } from "@/lib/auth/session";
import { getHistory } from "@/lib/data";
import { ficheiroCsv, valorCsv } from "@/lib/csv";
import { historyFiltersSchema } from "@/lib/validation";

/**
 * GET /historico/exportar — as despesas do histórico, com os MESMOS filtros
 * da página (mês, categoria, membro, pesquisa), em CSV para abrir no Excel
 * ou no Google Sheets. Cópia de segurança e apoio ao IRS. Formato em
 * src/lib/csv.ts.
 */

const CABECALHO = ["Data", "Categoria", "Valor", "Nota", "Registado por", "Fixa"];

export async function GET(pedido: Request) {
  // O proxy já protege a rota; isto é a segunda linha (e cobre o timeout de sessão).
  const session = await getSession();
  if (!session) return new Response("Não autenticado.", { status: 401 });

  const params = new URL(pedido.url).searchParams;
  const vazioParaUndefined = (chave: string) => params.get(chave) || undefined;
  const filtros = historyFiltersSchema.parse({
    month: vazioParaUndefined("month"),
    categoryId: vazioParaUndefined("categoryId"),
    member: vazioParaUndefined("member"),
    search: vazioParaUndefined("search"),
  });

  const { expenses } = await getHistory(filtros);
  const corpo = ficheiroCsv([
    CABECALHO,
    ...expenses.map((expense) => [
      format(expense.date, "dd/MM/yyyy"),
      expense.category.name,
      valorCsv(expense.amount),
      expense.note ?? "",
      expense.author?.name ?? "",
      expense.recurringId ? "sim" : "",
    ]),
  ]);

  // o mês já foi validado (yyyy-MM): seguro no nome do ficheiro
  const nome = `gastos-${filtros.month ?? "todos"}.csv`;
  return new Response(corpo, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nome}"`,
      // dados financeiros: nunca guardados em caches intermédias
      "Cache-Control": "private, no-store",
    },
  });
}
