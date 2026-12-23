/**
 * Células de CSV no formato que o Excel em pt-PT abre direto em colunas
 * (separador ";", vírgula decimal) — usado em /historico/exportar.
 */

/**
 * Uma célula: entre aspas se precisar. Texto começado por = + - @ (ou tab)
 * leva um apóstrofo à frente — sem isto, uma nota "=HYPERLINK(...)" virava
 * uma fórmula ao abrir o ficheiro ("CSV injection").
 */
export function celulaCsv(valor: string) {
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return /[";\r\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

/** 12.5 → "12,50" */
export function valorCsv(valor: number) {
  return valor.toFixed(2).replace(".", ",");
}

/** Linhas → ficheiro: UTF-8 com BOM (sem ele, o Excel estraga os acentos) e fins de linha CRLF. */
export function ficheiroCsv(linhas: string[][]) {
  return `\uFEFF${linhas.map((linha) => linha.map(celulaCsv).join(";")).join("\r\n")}\r\n`;
}
