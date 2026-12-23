/**
 * Fuso horário da família. O servidor (Vercel) corre em UTC: no verão, entre
 * a meia-noite e a uma da manhã em Portugal, o "hoje" do servidor ainda era
 * ontem — as despesas do dia não contavam em "Hoje" e, no dia 1, o mês novo
 * ainda não tinha começado.
 */
export const FUSO = "Europe/Lisbon";

const partesFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/**
 * O instante atual com a hora de Portugal nos campos "locais" do Date
 * (getFullYear, getDate, getHours...) — que é o que o date-fns usa para
 * startOfDay/startOfMonth. Num computador já em Portugal devolve o mesmo
 * instante; num servidor em UTC, desloca-o pela diferença do fuso.
 *
 * Serve só para decidir FRONTEIRAS de calendário (que dia é hoje, quando
 * começa o mês). As despesas estão guardadas ao meio-dia, por isso uma
 * diferença de uma hora nunca as muda de dia.
 */
export function agora(instante: Date = new Date()): Date {
  const partes = partesFormatter.formatToParts(instante);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => Number(partes.find((parte) => parte.type === tipo)?.value);
  return new Date(valor("year"), valor("month") - 1, valor("day"), valor("hour"), valor("minute"), valor("second"));
}
