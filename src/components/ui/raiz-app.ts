/**
 * Id do contentor da app (layout de (app)), onde vivem data-theme/data-mode
 * — as folhas (drawer.tsx) desenham-se lá dentro para herdarem as cores.
 * Ficheiro sem "use client": o layout é de servidor e precisa do VALOR; uma
 * constante importada de um ficheiro "use client" chega ao servidor como uma
 * referência, não como o texto.
 */
export const ID_RAIZ_APP = "raiz-app";
