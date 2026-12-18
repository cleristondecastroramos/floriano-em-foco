import { URL_IPS_BRASIL, citacaoIps } from "@/lib/ips";

/**
 * Citação exigida pela licença dos dados do IPS Brasil: fonte, edição e link para o IPS Brasil.
 * Vai em toda tela com valores do IPS.
 */
export function CitacaoIps({ edicoes }: { edicoes: string }) {
  return (
    <>
      {citacaoIps(edicoes)} Mais informações em{" "}
      <a href={URL_IPS_BRASIL} target="_blank" rel="noreferrer">
        ipsbrasil.org.br
        <span className="sr-only"> (abre em nova aba)</span>
      </a>
      .
    </>
  );
}
