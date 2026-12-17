# Certificados intermediários

Alguns servidores públicos não enviam o certificado intermediário da cadeia TLS. O Windows
completa a cadeia sozinho, mas o Linux do GitHub Actions não, e a conexão falha com
`UNABLE_TO_VERIFY_LEAF_SIGNATURE`. Em vez de desligar a verificação, o workflow aponta
`NODE_EXTRA_CA_CERTS` para os arquivos desta pasta.

| Arquivo                              | Usado por              | Emissor             | Validade   | SHA-256                                                                                         |
| ------------------------------------ | ---------------------- | ------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| `rnp-icpedu-gr46-ov-tls-ca-2025.pem` | `download.inep.gov.br` | GlobalSign Root R46 | 19/11/2030 | E1:07:47:D4:DA:7B:AB:09:CB:A9:95:2F:01:9D:35:34:CB:9F:BA:07:0B:F1:3D:87:91:B1:69:9C:D2:FF:59:DD |

Origem: `http://secure.globalsign.com/cacert/rnpicpedugr46ovtlsca2025.crt` (endereço indicado no
próprio certificado do servidor). Conferido em 17/12/2026 com `openssl verify`: a intermediária é
assinada pela raiz GlobalSign Root R46, presente no repositório de raízes do sistema.

Para conferir de novo:

```bash
openssl x509 -in pipeline/certificados/rnp-icpedu-gr46-ov-tls-ca-2025.pem -noout -subject -issuer -enddate -fingerprint -sha256
openssl verify pipeline/certificados/rnp-icpedu-gr46-ov-tls-ca-2025.pem
```
