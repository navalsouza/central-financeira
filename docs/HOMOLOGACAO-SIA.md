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
