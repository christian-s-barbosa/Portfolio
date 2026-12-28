---
fase: 7
titulo: Implementação e Deploy
data: 2026-12-27
status: em-andamento
---

# Fase 7 — Implementação e Deploy (IaC, CD e Runbook do Zero)

> **Status:** em-andamento *(IaC, empacotamento Lambda ZIP, bootstrap CLI, CD GitHub Actions e runbook prontos no repositório; ativação em produção aguarda escolha/registro do domínio `PQ-04` e criação das contas AWS/Cloudflare/Resend pelo proprietário)*
> **Fase:** 7 de 8
> **Contratos de entrada:** [[06-testes-qualidade]] · [[04-design-modulos]] · [[03-arquitetura]] · [[00-perguntas-em-aberto#^pq-04|PQ-04]]

---

## Objetivo
Entregar toda a automação reproduzível de infraestrutura (**OpenTofu**), empacotamento (**AWS Lambda ZIP < 50 MB**), inicialização segura do proprietário (`bootstrap-owner.ts`), pipeline de entrega contínua manual (`.github/workflows/deploy.yml` via AWS OIDC) e um **guia passo a passo completo para iniciante** subir o `Portfolio` em produção mantendo custo operacional permanente de **US$ 0,00/mês** (exceto a anuidade do domínio próprio).

---

## Artefatos de Deploy Entregues no Repositório

| Artefato | Papel | Validação executada |
|----------|-------|---------------------|
| `scripts/build-lambda-zip.ts` (`npm run build:lambda`) | Empacota `server.mjs` + `entry.mjs` com `esbuild --bundle --minify` + `csp-hashes.json` + `dist/client/` + `run.sh` em `dist/lambda-package.zip`, barrando qualquer build `>= 50 MB` | **PASS** — ZIP medido em **`1,73 MB`** (limite `50,00 MB`) + smoke test isolado sem `node_modules/` retornando `200` + CSP real em `/healthz`, `/`, `/projetos`, `/projetos/:slug`, `/admin/login`, `/sitemap.xml` e `/robots.txt` |
| `scripts/bootstrap-owner.ts` (`npm run bootstrap:owner`) | CLI único fora do Git/IaC que gera hash `scrypt` e grava `AUTH#OWNER/CREDENTIAL` no DynamoDB (protegido contra sobrescrita acidental sem `--force`) | **PASS** — coberto por `tests/unit/phase7Deploy.test.ts` |
| `infra/opentofu/` | IaC completo: `dynamodb.tf` (`20/20 RCU/WCU` + `GSI1 INCLUDE` + TTL), `ssm.tf` (1 `SecureString`), `iam.tf` (menor privilégio + OIDC GitHub), `lambda.tf` (`arm64` + Lambda Web Adapter), `acm.tf` (`us-east-1`), `cloudfront.tf` + `cloudfront-function.js` (3 behaviors + `X-Origin-Verify`), `budgets.tf` (`US$ 0,01/mês`), `cloudflare.tf` (DNS-only + 2 buckets R2) | `cloudfront-function.js` testada em `tests/unit/phase7Deploy.test.ts`; `tofu init/plan/apply` pronto para execução após criação das contas |
| `.github/workflows/deploy.yml` | Deploy CD exclusivamente manual (`workflow_dispatch` na `main`) via **AWS OIDC** (zero chaves estáticas `AKIA`), roda gates completos → gera ZIP `< 50 MB` → `aws lambda update-function-code` → invalida CloudFront → smoke test HTTPS | Revisado sem segredos hardcoded |

---

## Guia Passo a Passo (Do Zero até o Site no Ar)

> **Importante:** nada foi publicado ainda. Siga estes passos na ordem abaixo quando decidir colocar o portfólio no ar.

### Passo 1 — Escolher e registrar o domínio (`PQ-04`) + Conta Cloudflare gratuita
1. **Escolha e registre seu domínio:**
   - Opções econômicas: **Registro.br** (`.com.br`, ~R$ 40/ano) ou **Cloudflare Registrar** (`.dev` / `.com`, preço de custo sem margem).
2. **Crie uma conta gratuita na Cloudflare** (`https://dash.cloudflare.com`, plano **Free** — US$ 0,00/mês).
3. Se registrou fora da Cloudflare (ex.: Registro.br), adicione o domínio na Cloudflare (plano Free) e troque os **Nameservers** no registrador pelos dois nameservers indicados pela Cloudflare.
4. Anote no seu bloco de notas seguro (nunca no Git):
   - **`CLOUDFLARE_ACCOUNT_ID`** (aparece na barra lateral do painel da Cloudflare)
   - **`CLOUDFLARE_ZONE_ID`** (aparece na aba Overview do seu domínio)
5. Crie um **Cloudflare API Token** (*My Profile → API Tokens → Create Token*) com permissões restritas apenas para este projeto:
   - `Zone → DNS → Edit` (somente na sua zona)
   - `Account → Workers R2 Storage → Edit`
6. Crie o widget **Cloudflare Turnstile** (*Turnstile → Add widget*, plano Free):
   - Domínio: `<seu-dominio>` (e `localhost` se quiser testar local).
   - Modo: *Managed*.
   - Anote **`TURNSTILE_SITE_KEY`** (pública) e **`turnstileSecretKey`** (secreta, vai no SSM no Passo 5).
7. Ative o **Cloudflare R2** (plano Free: 10 GB gratuitos, sem cobrança de egress):
   - Crie manualmente apenas o bucket privado **`portfolio-iac-state`** (para guardar o state do OpenTofu).
   - Crie **2 pares de R2 API Tokens** (*R2 → Manage R2 API Tokens*):
     - Par 1 (IaC): permissão *Object Read & Write* **somente** em `portfolio-iac-state` (para o `backend.hcl`).
     - Par 2 (App): permissão *Object Read & Write* em `portfolio-media` e `portfolio-staging` (vai no SSM no Passo 5).

---

### Passo 2 — Conta AWS (Always Free) + Ferramentas locais no Windows
1. Crie sua conta AWS (`https://aws.amazon.com/free/`).
2. **Segurança imediata:** ative **MFA** no usuário root, crie um usuário administrativo no IAM (ex.: `christian-admin`) com MFA e gere credenciais CLI apenas para rodar o OpenTofu/bootstrap localmente (o GitHub Actions usará **OIDC** sem chave estática).
3. Instale **OpenTofu** e **AWS CLI** no Windows via PowerShell:
   ```powershell
   winget install OpenTofu.Tofu
   winget install Amazon.AWSCLI
   aws configure   # informe Access Key, Secret Key e região us-east-1
   ```

---

### Passo 3 — Conta Resend gratuita (E-mail transacional)
1. Crie uma conta gratuita em `https://resend.com` (3.000 e-mails/mês, 100/dia grátis).
2. Em **Domains → Add Domain**, cadastre `<seu-dominio>` e adicione na Cloudflare DNS os registros **DKIM/SPF** solicitados pelo Resend até o status ficar **Verified**.
3. Em **API Keys → Create API Key**, crie uma chave com permissão *Sending access* e guarde-a para o Passo 5 (`resendApiKey`).

---

### Passo 4 — Provisionar a Infraestrutura com OpenTofu (`infra/opentofu/`)
1. Gere primeiro o pacote ZIP local (necessário para o 1º `tofu apply` criar a Lambda):
   ```powershell
   npm.cmd run build
   npm.cmd run build:lambda
   ```
2. Copie os dois moldes locais (ambos já estão no `.gitignore` e **nunca** vão para o Git):
   ```powershell
   Copy-Item infra/opentofu/backend.hcl.example infra/opentofu/backend.hcl
   Copy-Item infra/opentofu/terraform.tfvars.example infra/opentofu/terraform.tfvars
   ```
3. Preencha `infra/opentofu/backend.hcl` (com o Token R2 do bucket `portfolio-iac-state`) e `infra/opentofu/terraform.tfvars` (com seu `domain_name`, `alert_email`, `resend_from_email`, `turnstile_site_key`, `cloudflare_account_id`, `cloudflare_zone_id`).
4. Gere um segredo forte aleatório para o `X-Origin-Verify` (guarde-o para usar também no Passo 5!) e passe os segredos por variável de ambiente:
   ```powershell
   $originSecret = node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   Write-Output "GUARDE ESTE ORIGIN_VERIFY: $originSecret"

   $env:TF_VAR_cloudflare_api_token = "<SEU_CLOUDFLARE_API_TOKEN>"
   $env:TF_VAR_origin_verify_header_value = $originSecret
   ```
5. Execute o provisionamento em 2 passos (o 2º passo apenas grava o `cloudfront_distribution_id` gerado no 1º apply, evitando ciclo de dependência):
   ```powershell
   cd infra/opentofu
   tofu init -backend-config=backend.hcl
   tofu plan
   tofu apply
   ```
   - Copie o output `cloudfront_distribution_id` e adicione `cloudfront_distribution_id = "<ID>"` em `infra/opentofu/terraform.tfvars`.
   - Rode `tofu apply` mais uma vez (só atualiza a env var da Lambda).
6. **Configurações finais rápidas nos 2 buckets R2 no painel da Cloudflare:**
   - **`portfolio-media`:** em *Settings → Custom Domains*, conecte `media.<seu-dominio>` (a Cloudflare cria o DNS automaticamente).
   - **`portfolio-staging`:**
     - Em *Settings → Object Lifecycle Rules*, adicione regra de expiração após **1 dia (24h)** para os prefixos `tmp/` e `verified/`.
     - Em *Settings → CORS Policy*, adicione:
       ```json
       [
         {
           "AllowedOrigins": ["https://<seu-dominio>"],
           "AllowedMethods": ["PUT", "GET", "HEAD"],
           "AllowedHeaders": ["content-type"],
           "MaxAgeSeconds": 3600
         }
       ]
       ```

---

### Passo 5 — Gravar os Segredos no AWS SSM Parameter Store (fora do Git)
Gere o segredo `ipHmacSecret` (32 bytes hex) e grave o JSON consolidado (`<= 4 KB`) no parâmetro `/portfolio/prod/secrets`:

```powershell
$ipHmac = node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

$secretsJson = @{
  originVerifyCurrent    = $originSecret
  ipHmacSecret           = $ipHmac
  turnstileSecretKey     = "<SUA_TURNSTILE_SECRET_KEY>"
  resendApiKey           = "<SUA_RESEND_API_KEY>"
  ownerNotificationEmail = "<SEU_EMAIL_PESSOAL>"
  r2AccessKeyId          = "<R2_APP_ACCESS_KEY_ID>"
  r2SecretAccessKey      = "<R2_APP_SECRET_ACCESS_KEY>"
} | ConvertTo-Json -Compress

# Grava em arquivo temporário UTF-8 sem BOM para evitar que o PowerShell 5.1 remova aspas do JSON ao chamar aws.exe
$tmpSecrets = Join-Path $env:TEMP "portfolio-ssm-secrets.json"
[System.IO.File]::WriteAllText($tmpSecrets, $secretsJson, [System.Text.UTF8Encoding]::new($false))
try {
  aws ssm put-parameter `
    --region us-east-1 `
    --name "/portfolio/prod/secrets" `
    --type "SecureString" `
    --overwrite `
    --value "file://$tmpSecrets"
} finally {
  Remove-Item -LiteralPath $tmpSecrets -Force -ErrorAction SilentlyContinue
}
```

*(**Rotação sem downtime do `X-Origin-Verify`:** adicione `originVerifyPrevious` com o valor antigo e `originVerifyCurrent` com o novo no JSON do SSM, aguarde a renovação da Lambda ou faça redeploy, atualize `TF_VAR_origin_verify_header_value` no CloudFront via `tofu apply` e depois remova `originVerifyPrevious`.)*

---

### Passo 6 — Criar a Credencial do Proprietário (`/admin`)
Com o AWS CLI autenticado, rode o bootstrap único a partir da raiz do projeto (a senha nunca vai para o Git nem para o state do OpenTofu):

```powershell
$env:AWS_REGION = "us-east-1"
$env:DYNAMODB_TABLE_NAME = "portfolio_main"
$env:OWNER_EMAIL = "<SEU_EMAIL_ADMIN>"
$env:OWNER_PASSWORD = "<SENHA_FORTE_MIN_12_CHARS>"
npm.cmd run bootstrap:owner
Remove-Item Env:OWNER_PASSWORD
```

---

### Passo 7 — Configurar GitHub Actions CD + Monitor de Uptime Gratuito
1. No GitHub (*Settings → Secrets and variables → Actions*):
   - **Secret:** `AWS_DEPLOY_ROLE_ARN` = valor do output `github_deploy_role_arn` do OpenTofu.
   - **Variables:**
     - `AWS_REGION` = `us-east-1`
     - `LAMBDA_FUNCTION_NAME` = `portfolio-ssr`
     - `CLOUDFRONT_DISTRIBUTION_ID` = output `cloudfront_distribution_id`
     - `PUBLIC_SITE_URL` = `https://<seu-dominio>`
2. Para publicar futuras alterações da `main`, vá em **Actions → Deploy Production (AWS Lambda) → Run workflow**.
3. Crie um monitor gratuito em **UptimeRobot Free** ou **Better Stack Free** (`RNF-07`) monitorando `https://<seu-dominio>/` e `https://<seu-dominio>/projetos` a cada 5 minutos.

---

## Checklist Pós-Deploy (Executar após o 1º Deploy em Produção)
- [ ] `https://<seu-dominio>/` responde `200` com HTTPS válido, `Content-Security-Policy` e 0 erros no console do navegador.
- [ ] `https://www.<seu-dominio>/` redireciona `301` para `https://<seu-dominio>/`.
- [ ] Acesso direto à `lambda_function_url` sem `X-Origin-Verify` retorna `403 Forbidden`.
- [ ] `/admin/login` autentica com a credencial do Passo 6, cria/publica um projeto com imagem e invalida o cache em `< 5 min`.
- [ ] Formulário de contato em `/` persiste mensagem no `/admin` e dispara notificação no Resend.
- [ ] E-mail de confirmação do **AWS Budgets (`US$ 0,01`)** recebido e confirmado.
- [ ] Monitor externo gratuito de disponibilidade (`RNF-07`) ativo.

---

## Definição de pronto (Fase 7 — Preparação no Repositório)
- [x] Empacotamento Lambda ZIP (`build:lambda`) validado localmente (`1,73 MB < 50 MB`) + smoke test isolado sem `node_modules/`
- [x] CLI `bootstrap-owner.ts` implementado e testado (sem credenciais no Git/IaC)
- [x] IaC OpenTofu completo (`infra/opentofu/`) alinhado 100% à topologia Always Free (`20/20 RCU/WCU`, `US$ 0,01` Budget, `CloudFront Function` testada, `X-Origin-Verify`, `OIDC`)
- [x] Workflow CD manual (`.github/workflows/deploy.yml`) sem chaves estáticas `AKIA`
- [x] Runbook passo a passo documentado para execução a partir do zero
- [x] Aprovado pelo gate semântico `revisor` (2 revisores independentes — Rodada 2: `PASS` / `PASS`, `0` issues críticas)

## Navegação
← Anterior: [[06-testes-qualidade]] · → Próxima: [[08-manutencao]]
