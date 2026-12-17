// Gera um token de ingestão para execução no computador do mantenedor e grava em .env
// (arquivo ignorado pelo git). O token nunca é mostrado: só o HASH, que vai para o banco.
// Uso: npm run ingestao:token-local
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const ARQUIVO = ".env";

function garantirIgnorado() {
  try {
    execFileSync("git", ["check-ignore", "-q", ARQUIVO]);
  } catch {
    throw new Error(`${ARQUIVO} não está no .gitignore; o token não será gravado`);
  }
}

export function substituirVariavel(conteudo: string, nome: string, valor: string): string {
  const linha = `${nome}=${valor}`;
  const padrao = new RegExp(`^${nome}=.*$`, "m");
  if (padrao.test(conteudo)) return conteudo.replace(padrao, linha);
  const separador = conteudo === "" || conteudo.endsWith("\n") ? "" : "\n";
  return `${conteudo}${separador}${linha}\n`;
}

function principal() {
  garantirIgnorado();
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token, "utf8").digest("hex");
  const atual = existsSync(ARQUIVO) ? readFileSync(ARQUIVO, "utf8") : "";
  const substituiu = /^INGESTAO_TOKEN=/m.test(atual);
  writeFileSync(ARQUIVO, substituirVariavel(atual, "INGESTAO_TOKEN", token));

  console.log(`Token gravado em ${ARQUIVO}${substituiu ? " (substituiu o anterior)" : ""}.`);
  console.log("Registre o hash no editor SQL do Lovable Cloud:\n");
  console.log("insert into interno.tokens_ingestao (descricao, hash_sha256)");
  console.log(`values ('Execução local', '${hash}');`);
  if (substituiu) {
    console.log("\nRevogue o token local anterior (o de descrição 'Execução local' mais antigo).");
  }
}

if (process.argv[1]?.endsWith("gerar-token-local.ts")) principal();
