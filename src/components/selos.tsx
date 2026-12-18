import type { ReactNode } from "react";
import { AlertTriangle, CalendarCheck, EyeOff, FileText, FlaskConical, Minus } from "lucide-react";

import { formatarData } from "@/lib/indicadores";

/**
 * Selos curtos que acompanham um número: de onde vem, quando foi atualizado, que limitação tem
 * e, quando não há valor, por quê. Cada selo traz texto e ícone; a cor nunca é o único sinal.
 */

export function Selos({ children, rotulo }: { children: ReactNode; rotulo: string }) {
  return (
    <ul className="selos" aria-label={rotulo}>
      {children}
    </ul>
  );
}

/** Fonte com link para o conjunto de dados e o órgão produtor. */
export function SeloFonte({
  nome,
  url,
  orgao,
}: {
  nome: string;
  url: string;
  orgao?: string | null;
}) {
  return (
    <li className="selo">
      <FileText size={14} aria-hidden="true" />
      <span>
        Fonte:{" "}
        <a href={url} target="_blank" rel="noreferrer">
          {nome}
          <span className="sr-only"> (abre em nova aba)</span>
        </a>
        {orgao && !nome.includes(orgao) && <> · {orgao}</>}
      </span>
    </li>
  );
}

/** Data da última atualização no painel. */
export function SeloAtualizacao({ data }: { data: string }) {
  return (
    <li className="selo">
      <CalendarCheck size={14} aria-hidden="true" />
      <span>
        Atualizado em <time dateTime={data}>{formatarData(data)}</time>
      </span>
    </li>
  );
}

/** Limitação do dado, escrita de forma concreta (nada de "use com cautela"). */
export function SeloLimitacao({ children }: { children: ReactNode }) {
  return (
    <li className="selo selo-limitacao">
      <AlertTriangle size={14} aria-hidden="true" />
      <span>Limitação: {children}</span>
    </li>
  );
}

/** Valor que a fonte não divulga por sigilo: escrito por extenso, nunca como zero. */
export function SeloSuprimido() {
  return (
    <li className="selo selo-suprimido">
      <EyeOff size={14} aria-hidden="true" />
      <span>Suprimido pela fonte para proteger o sigilo</span>
    </li>
  );
}

/** Período sem dado publicado pela fonte. */
export function SeloSemDado() {
  return (
    <li className="selo selo-sem-dado">
      <Minus size={14} aria-hidden="true" />
      <span>Sem dado publicado pela fonte</span>
    </li>
  );
}

/** Dado de exemplo (fictício), nunca confundido com dado oficial. */
export function SeloExemplo() {
  return (
    <li className="selo selo-exemplo">
      <FlaskConical size={14} aria-hidden="true" />
      <span>Dado de exemplo (fictício)</span>
    </li>
  );
}
