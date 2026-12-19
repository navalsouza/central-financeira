# Homologação da integração Central V16.26 / Personal SIA 17

O acompanhamento continua temporário (até duas horas, duas janelas abertas), com competência fixa autorizada na Central e leitura das fontes existentes. A atualização das fontes começa automaticamente ao iniciar. Cada consulta bem-sucedida envia um resumo com identificador temporal novo, mesmo sem mudança de valores. A Central só confirma após ACK da janela autorizada, com origem, nonce, competência, timestamp e prazo válidos. O Personal diferencia recebido sem alteração, pendente de revisão e rejeitado; receber não é salvar. Nenhuma alteração nas chaves de armazenamento ou esquema de dados.

## Testes locais
- Central: executar os quatro scripts de regressão existentes em tests/ e sh build-pages.sh.
- Personal: node tests/sia-actions.test.mjs.
- Com ambos os repositórios de homologação lado a lado, executar node tests/personal-follow-integration.mjs na Central. O teste usa os trechos reais de ambos e simula postMessage com dados fictícios.

## Antes da publicação
- Não mesclar enquanto o teste em navegador com duas janelas e fontes fictícias não estiver aprovado.
- A comunicação verifica origens exatas de produção. Para um teste em previews Cloudflare, configurar um par de origens de homologação verificadas e específicas, sem aceitar origens arbitrárias, e sem consultar dados reais. Não usar um preview de um lado e produção do outro.
- Conferir janela bloqueada/fechada, pausa, expiração, ACK atrasado ou inválido, consulta sem alteração, revisão aberta durante consultas iguais, mudança real e ausência de duplicidade.
- Verificar o cache atualizado do Personal. Preservar backups existentes; a revisão continua explícita e os lançamentos pessoais não são alterados.

## Teste automatizado das páginas completas
- Gere a Central com `sh build-pages.sh` e execute `node tests/personal-follow-full-pages.mjs` com Playwright/Chromium e o checkout do Personal (use `PERSONAL_REPO_PATH` se necessário). Opcionalmente, `CENTRAL_BUILD_PATH` pode apontar para uma cópia verificada dos arquivos publicados, e `PERSONAL_REPO_PATH` para a cópia equivalente do Personal.
- O Chromium usa um perfil descartável, abre o popup pela aba Rendas e serve os HTML/JS/CSS completos dos dois aplicativos. As origens oficiais existem só no roteamento do navegador do teste. O Google, Estoque e Planilha são respostas fictícias; nenhuma requisição segue para a rede, e o service worker fica desativado.
- Verifica autorização em duas janelas, consulta inicial e atualizações de 60 segundos, novo horário para resumo igual, atualização automática de mudança na sessão iniciada pelo Personal, preservação de gastos e de outras competências, ausência de duplicidade e pausa.
- O teste pode repetir o fluxo em um par exato de origens de preview (`CENTRAL_TEST_ORIGIN` e `PERSONAL_TEST_ORIGIN`, URLs imutáveis de implantação), usando as cópias verificadas. Nesse modo, troca apenas as duas origens nas respostas interceptadas, sem alterar a configuração dos previews nem os arquivos no Cloudflare. Não tente conectar um preview do Cloudflare aos aplicativos de produção para executar o fluxo manualmente.
