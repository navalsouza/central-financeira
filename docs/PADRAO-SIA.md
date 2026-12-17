# Padrão SIA — Simplicidade, Inteligência e Automação

Padrão aprovado pelo proprietário para todos os aplicativos pessoais e familiares: Central Financeira, Controle de Estoque, Controle da Barraca, Financeiro Pessoal e Musculação.

## Experiência de uso

- A tela inicial prioriza o resultado ou a atividade principal, não a configuração técnica.
- Uma ação principal ou menu + reúne tarefas relacionadas; opções avançadas ficam acessíveis, mas não dominam a tela.
- Reconhecer arquivos pela estrutura e versão internas, não apenas pela extensão ou nome. Validar antes de aplicar. Se houver ambiguidade, pedir somente a informação indispensável.
- Executar etapas dependentes automaticamente quando os dados e permissões já estiverem disponíveis. Informar resultados, falhas e o próximo passo útil em linguagem simples.
- Guardar preferências não sensíveis quando possível. Nunca guardar senhas ou tokens em armazenamento inseguro, nem contornar consentimento ou autenticação.
- Automatizar sincronização, atualização e backup quando a arquitetura e as permissões permitirem; indicar estado real, última atualização e falhas.
- Preservar dados, histórico, configurações, mídias, regras de negócio e compatibilidade. Operações destrutivas ou substituições exigem confirmação proporcional ao risco.
- Priorizar interface responsiva, teclado, legibilidade e acessibilidade.

## Entrega

Agrupar melhorias em versões úteis. Executar testes automatizados de regressão, validação e build antes de integrar ao ramo principal. Separar desenvolvimento, publicação e validação com dados reais. Não pedir ao usuário testes técnicos repetitivos: solicitar participação apenas quando for indispensável (por exemplo, autorização pessoal ou conferência de resultado real). Não declarar publicação, automação, recuperação ou sincronização concluída sem evidência.

## Critérios de aceite

1. A tarefa cotidiana começa diretamente na tela principal.
2. Não há escolhas manuais redundantes quando a intenção é determinável com segurança.
3. Erros são acionáveis, sem apagar informações válidas ou induzir novas tentativas desnecessárias.
4. Funções anteriores continuam acessíveis e os testes de regressão passam.
5. Configuração de segurança, consentimentos, integridade e capacidade de recuperação permanecem preservados.

Este documento registra o padrão comum. Cada repositório deve aplicá-lo conforme suas funções e restrições técnicas, sem presumir que uma melhoria da Central já foi implementada nos demais aplicativos.
