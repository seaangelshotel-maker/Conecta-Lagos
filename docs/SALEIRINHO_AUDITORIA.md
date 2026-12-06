# Saleirinho — auditoria técnica e proposta (piloto no Lagos GO)

Base: leitura do código do repositório Conecta-Lagos (branch main, 05/12/2026). Nada foi programado. O que não pude ver está marcado como "não verificado".

## 1. Diagnóstico da arquitetura atual

**Stack:** Vite + React (PWA), Firebase Auth/Firestore, funções serverless da Vercel (`api/*.ts` chamando `server/*.ts`), FCM para push, Capacitor/Android.

**Limite crítico:** a Vercel Hobby aceita 12 funções e o projeto já tem 11 em `api/`. Por isso o código já roteia várias coisas por `/api/email?action=...` (chat, Studio, newsletter) e `/api/push-send`. O Saleirinho **não pode ser a 12ª função** sem folga: entra como novas `action` no roteador existente.

**Execute Studio (social media):** não está neste repositório. A única ponte visível é `server/studioImport.ts` (Studio → Lagos GO, protegida por `STUDIO_TOKEN`, só leva matérias e eventos). **Não verifiquei o código do Studio**; as perguntas 1, 2 e 15 sobre o dashboard do Execute só podem ser respondidas depois que eu abrir esse projeto. Não vou presumir que ele tem backend, banco ou usuários próprios.

**IA que já existe:** `server/translate.ts` usa Gemini (`GEMINI_API_KEY`, modelos flash-lite/flash) com cache e limite por IP, com fallback. Não há OpenRouter em lugar nenhum do código.

## 2. O que já temos (verificado)

| Peça | Onde | Serve ao Saleirinho como |
| --- | --- | --- |
| Eventos de interação sem dado pessoal | coleção `interactions`, tipos: `business_view`, `whatsapp_click`, `phone_click`, `website_click`, `map_click`, `social_click`, `menu_open`, `order_sent`, `delivery_click`, `booking_click`, `share`, `collection_view`, `coupon_redeem`, `opportunity_*`, `specialist_referral` | Fonte principal de desempenho. Cada evento tem `ownerId`, `entityId`, `source`, `ref`, `day`, sessão anônima |
| Regra de leitura por dono | `firestore.rules`: lê quem é admin ou `ownerId == uid` | Isolamento por empresa já existe |
| Resgate de cupons | `redemptions`, `coupons` | Resultado de cupom |
| Pedidos por WhatsApp | `order_sent` (só conta o envio, não o fechamento) | Interesse de compra, não venda |
| Chat cliente↔empresa | `server/chat.ts`, `chat_threads/{id}/messages`, `chat_consents`, `chat_quota`, `chatRules.ts` | Molde de histórico, consentimento, limites e controle de plano |
| Planos e permissões por plano | `pricingPlans`, `planOf()` | Liberar o Saleirinho por plano |
| Limite de abuso | coleção `rateLimits`, `server/pushLimit.ts` | Teto de uso e de custo |
| Mapeamento empresa↔dono | `ownerId` em `businesses` | Identificar o estabelecimento do usuário |
| Dados da Guida Trips | `tours`, `tourSlots`, `tourBookings`, `tourReviews` | Fonte futura (ver §5) |
| Atribuição por origem | `?ref=` e `refAttribution.ts` | Origem dos acessos |

## 3. O que falta (e o que o pedido assume que existe, mas não existe)

- **Vendas, faturamento, estoque, custos e margens: não existem.** Não há campo nem coleção para isso (busca no `types.ts`). Hoje só temos *interesse* (cliques e pedidos enviados), nunca venda fechada. Os itens "estoque", "custos e rentabilidade" e "como foram minhas vendas" **não podem ser respondidos com dado real** no piloto. O Saleirinho deve dizer isso. Para ter esses dados o empresário precisaria digitá-los ou integrar um sistema de caixa (futuro).
- **Série temporal pronta:** `interactions` guarda eventos soltos. Consultar "esta semana vs. a anterior" funciona, mas por empresa pode virar muita leitura. Falta uma **agregação diária por empresa** (um documento por empresa e dia). Isso é o que o Saleirinho deve consultar, não os eventos crus.
- **Visualização de página de empresa por origem/comportamento:** existe `source` e `ref`, mas a cobertura real dos eventos no app precisa ser conferida (não verifiquei se todos os tipos são de fato disparados nas telas).
- **Camada de IA/conversa com IA:** inexistente.
- **Memória do Saleirinho por empresa:** inexistente.
- **Registro de uso e custo da IA:** inexistente.
- **Favoritos:** o pedido cita favoritos como dado de interação. Não há tipo de evento "favorito" em `InteractionType`; precisa ser verificado onde favoritos são guardados.
- **Funcionário vs. dono:** o código identifica o dono (`ownerId`). Não vi conceito de equipe da empresa.

## 4. Arquitetura recomendada

**Princípio:** a IA nunca toca o banco. Ela só chama **ferramentas** (funções do servidor) que já filtram pela empresa do usuário logado.

```
App (botão flutuante do Saleirinho)
  → /api/email?action=saleirinho-chat   (nova action, mesma função)
      1. confere o login (Firebase ID token) e acha a(s) empresa(s) do usuário (ownerId)
      2. confere plano liberado, consentimento e limite diário
      3. monta o contexto: resumo da empresa + últimas mensagens da conversa
      4. chama o modelo (via camada "provedor") com a lista de FERRAMENTAS
      5. modelo pede ferramentas → servidor executa → devolve resultado
      6. resposta final salva no histórico e devolvida ao app
```

**Ferramentas da Etapa 1 (somente leitura, sempre com `ownerId` vindo do login, nunca do que o modelo escreve):**
`resumo_empresa`, `metricas_periodo(dias)`, `comparar_periodos`, `top_itens_cardapio` (via `menu_open` e `order_sent`, quando houver detalhe), `desempenho_cupons`, `origem_dos_acessos`, `estado_do_cadastro` (o que falta no perfil: fotos, horário, cardápio). Tudo que o modelo receber é número já calculado.

**Coleções novas (no mesmo Firestore, sem banco novo):**
- `sal_threads/{id}`: `ownerUid`, `businessId`, `channel` ('app' agora; 'whatsapp' depois), `createdAt`.
- `sal_threads/{id}/messages/{id}`: `role`, `text`, `toolCalls` resumido, `tokens`, `at`.
- `sal_memory/{businessId}`: resumo curto e editável pelo empresário (objetivos, horário de pico dito por ele). Pequeno, não histórico inteiro.
- `sal_usage/{uid_dia}`: tokens, custo estimado, número de mensagens (controle de custo e limite).
- `business_daily/{businessId_dia}`: agregação por dia dos eventos (alimentada por rotina diária; é o que torna a análise barata).
- Regras: só o servidor grava; o dono só lê o próprio histórico.

**Camada de provedor (para OpenRouter e troca futura):** um único arquivo `server/llm.ts` com `complete({messages, tools, model})`. OpenRouter fica atrás dele (chave em variável de ambiente da Vercel). Trocar de modelo ou de provedor = mudar configuração, não código de negócio.

**Reuso do que existe:** `chatRules.ts`/`chat.ts` (limites, consentimento e plano), `rateLimits`, `planOf`, a rotina diária já agendada (`/api/push-reminders` e `expire-plans`) para gerar `business_daily`.

## 5. Lagos GO × Guida Trips sem misturar

- Cada fonte vira um **conjunto de ferramentas separado** (`lagosgo.*` e `guida.*`), e cada ferramenta recebe a **identidade e o escopo** do usuário: empresário do Lagos GO só chama `lagosgo.*` da própria empresa; a equipe da Guida Trips só chama `guida.*`.
- Nenhuma ferramenta junta empresas diferentes. Relatório que cruze Lagos GO e Guida Trips só roda para o admin do grupo e é uma ferramenta própria, auditada.
- `tourBookings` e `tours` já estão no mesmo Firestore. Se a Guida Trips for hospedada à parte no futuro, a ferramenta vira uma chamada a outra API, sem mudar o Saleirinho.
- Decisão pendente: hoje o `GUIDA_TRIPS.md` diz que a Guida Trips não tem privilégio no guia. O piloto deve manter isso: o Saleirinho não promove a Guida Trips nas respostas a empresários.

## 6. O personagem flutuante e a janela de conversa

- Componente `SaleirinhoFab` montado uma vez no layout principal: GIF (arquivo estático otimizado, com `prefers-reduced-motion` desligando a animação), fixo no canto, longe do botão de instalar e da barra de navegação.
- Ao clicar: painel por cima (folha inferior no celular), avatar redondo, histórico, campo de texto, aviso fixo de "assistente de IA, pode errar".
- **Quem vê:** no piloto, só empresário logado com empresa e plano liberado. Visitante e turista não veem (decisão a confirmar: sua primeira ideia era o bot responder tudo do banco para qualquer pessoa; este pedido é para o empresário, e esta auditoria segue o pedido).
- Aviso de acessibilidade e de privacidade antes da primeira mensagem (consentimento versionado, como o `chat_consents`).
- Iphone/Apple: o chat conta como "função nativa" a mais no app (ver conversa sobre App Store), mas é ainda conteúdo da web; ajuda, não resolve sozinho.

## 7. Dados de interação: existem × faltam

Existem (eventos): visualização de perfil, cliques em WhatsApp/telefone/site/mapa/Instagram, cardápio aberto, pedidos enviados, delivery, agendamento, compartilhamento, coleção, resgate de cupom, interesse em oportunidade, origem (`source`/`ref`).
Faltam: favoritos como evento, visualização de cupom (só o resgate é registrado, a "visualização" não está no tipo), visualização de passeio por empresa (passeios são da Guida Trips, outro `entityType`), vendas/estoque/custos, e a agregação diária.

## 8. Memória, histórico e contexto

- Histórico completo em `sal_threads/.../messages`.
- Ao chamar o modelo: só as últimas ~10 mensagens + a `sal_memory` da empresa + um resumo gerado automaticamente a cada N mensagens (para custo baixo).
- Memória editável pelo empresário ("o que o Saleirinho sabe sobre meu negócio") e apagável (LGPD).
- Nada de dados pessoais de clientes finais entra no contexto (as interações já são anônimas).

## 9. Preparação para o WhatsApp

- O núcleo (`saleirinhoAnswer(threadId, text, identity)`) não sabe qual é o canal. O app chama por `channel: 'app'`; o WhatsApp depois chama o mesmo núcleo por um webhook com `channel: 'whatsapp'`.
- Identificação no WhatsApp: vincular o número do empresário à conta dele (código de confirmação enviado pelo app) e gravar o vínculo em `sal_identities`.
- Canal oficial: **WhatsApp Business Platform (Cloud API da Meta)**. Exige conta Meta Business verificada, número dedicado, modelos de mensagem aprovados para conversa iniciada pela empresa e custo por conversa. Não usar bibliotecas não oficiais (risco de bloqueio do número).
- Caixa de entrada no Execute: depois, lendo `sal_threads` filtrado por canal. Não precisa de banco novo.
- Antes disso há um webhook a mais: precisa de rota; com 11/12 funções, usar `action` no roteador existente.

## 10. OpenRouter de forma econômica e escalável

- Um modelo barato (da família flash/mini) como padrão; um modelo mais forte só para pedidos explícitos de análise longa ("gere meu relatório"). Roteamento por tipo de tarefa no `llm.ts`.
- O modelo recebe números já calculados (`business_daily`), nunca eventos crus.
- Limites: mensagens por dia por empresa, tamanho máximo de entrada e de saída, teto mensal de gasto com corte automático.
- Cache de respostas para perguntas idênticas no mesmo dia (resumo semanal).
- Registrar tokens e custo estimado em `sal_usage`; alerta quando passar de um limite configurado no admin.
- Fallback para outro modelo/provedor se o principal falhar (como já é feito no `translate.ts` com Gemini).
- Limite que existe na Vercel Hobby: tempo de execução da função. Respostas longas ou várias ferramentas em sequência podem estourar; usar resposta curta e, se preciso, streaming.

## 11. Serviços e APIs externas

- **OpenRouter** (modelos). Chave só no servidor.
- Firebase Auth (já existe) para identificar o usuário; Firestore (já existe).
- WhatsApp Cloud API (futuro).
- Nada de novo banco, vector DB nem fila na Etapa 1.

## 12. Riscos e limitações

1. **Alucinação de números:** mitigado por ferramentas que devolvem números prontos e por instrução de dizer "não tenho esse dado".
2. **Vazamento entre empresas:** mitigado por `ownerId` vindo do login, nunca do modelo, e por testes automáticos de isolamento.
3. **Expectativa de vendas/estoque/margem sem dados:** o maior risco de produto. O Saleirinho vai responder "não tenho essa informação" a boa parte do exemplo do briefing no piloto.
4. **Custo:** controlável com limites e modelo barato, mas precisa de teto no código desde o início.
5. **Tempo limite da função na Vercel Hobby** e **limite de 12 funções**.
6. **LGPD:** conversa pode conter dado pessoal digitado pelo empresário; precisa de aviso, retenção definida e exclusão (já existe `privacyRequests`, a ser estendido para `sal_*`).
7. **Prompt injection:** texto de clientes (avaliações, nomes de cupom) pode chegar ao modelo; tratar como dado, nunca como instrução, e não dar ferramentas de escrita no piloto.
8. **Dependência do OpenRouter:** mitigado pela camada `llm.ts`.
9. **Apple:** não é um risco do Saleirinho em si, mas só o chat web não resolve a rejeição por "site embrulhado".
10. **Execute Studio não auditado** (ver §1).

## 13. Reaproveitar × construir

Reaproveitar: autenticação, Firestore e regras, `interactions`, planos, limites e consentimento do chat, rotina diária, roteador `/api/email?action`.
Construir: `llm.ts`, ferramentas de leitura, `business_daily`, coleções `sal_*`, regras novas, componente flutuante, tela de conversa, painel admin de uso/custo, testes de isolamento.

## 14. Estimativa de custo de operação

Não verifiquei os preços atuais dos modelos no OpenRouter. Faço só a conta de ordem de grandeza, a confirmar:
- Cada pergunta típica: poucos milhares de tokens de entrada (contexto + números) e algumas centenas de saída.
- Com modelo de baixo custo, isso tende a ficar em **frações de centavo a poucos centavos por pergunta**; com modelo forte, bem mais. Com 100 empresários fazendo 5 perguntas por dia, o gasto mensal com modelo barato deve ficar na casa de **dezenas de reais**, e muito mais se o modelo forte for o padrão.
- Firestore: o custo relevante é leitura. `business_daily` mantém isso baixo. Hoje o projeto está no plano Spark; com Saleirinho vale migrar para Blaze com alerta de orçamento (já era plano seu).
- Vercel: gratuito no Hobby se respeitar os limites; uso intenso pode exigir o plano pago.

## 15. Evolução para outros agentes

- O núcleo é `agente = {instruções, ferramentas permitidas, modelo, escopo de dados}`. O Saleirinho é o primeiro registro; novos agentes (conteúdo, atendimento ao turista, Guida Trips) são novos registros com outras ferramentas.
- `sal_*` deve ser nomeado como `agent_*` genérico com campo `agentId` antes de criar, para não renomear depois.
- Permissões por agente e por ferramenta ficam em uma tabela de configuração (admin do Execute).
- Auditoria: toda chamada de ferramenta e todo uso de modelo gravados (quem, qual agente, qual escopo).

## Etapas de desenvolvimento

**Etapa 1 (piloto, complexidade média):** `llm.ts` + OpenRouter, ferramentas somente leitura, `business_daily`, `sal_*`, regras, botão flutuante, painel de conversa, limite de uso, testes de isolamento. Sem escrita, sem WhatsApp.
**Etapa 2 (média):** relatórios semanais, recomendações, aviso proativo (via push já existente), melhoria de agregações; começar a coletar vendas/custos só se o empresário optar por informar.
**Etapa 3 (alta):** caixa de entrada no Execute, WhatsApp Cloud API, identidade por número.
**Etapa 4 (alta):** outros agentes e ferramentas da Guida Trips, auditoria central.

## Decisões que você precisa tomar antes de começar

1. O Saleirinho do piloto é **para o empresário** (este briefing) ou também para o turista (sua ideia anterior)? Recomendo só empresário no piloto.
2. Em quais planos ele entra e se há limite de mensagens por empresa.
3. Aceita que, no piloto, ele **não responda sobre vendas, estoque e margem** (não existem dados) e diga isso claramente?
4. Teto mensal de gasto com IA e se migra para o Blaze antes.
5. Qual modelo padrão no OpenRouter (peço para comparar preço antes de decidir).
6. Texto de consentimento e retenção do histórico (30, 90 dias ou até o usuário apagar).
7. Abrir o projeto do Execute Studio para eu auditar antes da Etapa 3.
