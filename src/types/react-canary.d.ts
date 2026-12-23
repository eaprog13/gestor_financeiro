// O App Router do Next corre com o React "canary" que traz no próprio pacote
// (next/dist/compiled/react, 19.3) — é daí que vem <ViewTransition>. Os
// tipos desses componentes ainda não estão no @types/react estável: vêm do
// ficheiro "canary". Ver node_modules/next/dist/docs/01-app/02-guides/view-transitions.md
/// <reference types="react/canary" />
