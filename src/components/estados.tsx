import type { ReactNode } from "react";
import { AlertTriangle, Inbox } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/** Estados padrão de carregamento, vazio e erro, com texto acessível a leitores de tela. */

export function EstadoCarregando({ mensagem = "Carregando…" }: { mensagem?: string }) {
  return (
    <div role="status" aria-live="polite" className="mx-auto w-full max-w-5xl px-5 py-16">
      <p className="mb-6 text-sm text-muted-foreground">{mensagem}</p>
      <div className="grid gap-5 sm:grid-cols-2" aria-hidden="true">
        <Skeleton className="h-44" />
        <Skeleton className="h-44" />
      </div>
    </div>
  );
}

export function EstadoVazio({
  titulo = "Nenhum dado disponível",
  children,
}: {
  titulo?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-6 py-10 text-center">
      <Inbox className="size-6 text-muted-foreground" aria-hidden="true" />
      <p className="font-medium text-foreground">{titulo}</p>
      {children && <div className="text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function EstadoErro({
  titulo = "Não foi possível carregar os dados",
  descricao = "Ocorreu um erro. Verifique sua conexão e tente novamente.",
  aoTentarNovamente,
}: {
  titulo?: string;
  descricao?: string;
  aoTentarNovamente?: () => void;
}) {
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-md flex-col items-center px-5 py-16 text-center"
    >
      <AlertTriangle className="size-8 text-destructive" aria-hidden="true" />
      <h1 className="mt-4 text-xl font-semibold text-foreground">{titulo}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{descricao}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {aoTentarNovamente && <Button onClick={aoTentarNovamente}>Tentar novamente</Button>}
        <Button asChild variant="outline">
          <a href="/">Voltar ao início</a>
        </Button>
      </div>
    </div>
  );
}
