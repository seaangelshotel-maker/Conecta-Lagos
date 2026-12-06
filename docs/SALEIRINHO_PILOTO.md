# Saleirinho: piloto (assistente do usuário final)

Estado em 05/12/2026. Código pronto e testado com OpenRouter simulado. **Ainda não testado com a chave real** (ela não foi inserida) e **não está em produção**.

## O que foi feito
- Personagem (GIF) no canto do app, só aparece se o admin ligar. Clique abre o chat (celular: quase tela cheia; computador: janela no canto).
- Chat: foto de perfil redonda, mensagem inicial, 6 perguntas sugeridas, histórico na tela, indicador "Procurando…", erros claros, cartões de lugares/passeios/cupons/eventos (abrem a ficha dentro do app), botão "Usar minha localização" (só se a pessoa tocar).
- Servidor (rotas dentro do `/api/email`, sem criar função nova na Vercel): `saleirinho-status`, `saleirinho-chat` (públicas) e `saleirinho-admin` (só super admin).
- A IA nunca toca no Firestore. Ela só chama 7 ferramentas do servidor: categorias e cidades, buscar lugares, detalhes do lugar, passeios, cupons, eventos, lugares próximos. Cada ferramenta devolve só campos públicos e só itens visíveis no app (aprovados, não bloqueados; passeio publicado; cupom ativo, aprovado e no prazo; evento publicado e futuro).
- Não expõe: e-mail, dono, plano, pagamento, dados de usuário.
- Chave do OpenRouter guardada no servidor (coleção sem regra de leitura, só Admin SDK); a tela mostra só os 4 últimos caracteres. Alternativa: variável `OPENROUTER_API_KEY` na Vercel.
- Painel em Admin → Ecossistema → Saleirinho: interruptor, chave, modelo, instruções extras (até 2000 caracteres; as regras de segurança são fixas e vêm antes), limites, teste de conexão, chat de teste (funciona com o público desligado e mostra quais consultas ao banco foram feitas), uso por dia, tokens, custo, erros e logs.
- Proteções: limite diário global (padrão 300), limite por pessoa/hora (padrão 20), pergunta limitada a 400 caracteres, dados do banco tratados como dado (não como instrução).
- Logs: pergunta cortada em 160 caracteres, modelo, tokens, custo, ferramentas, erro. Sem IP e sem identificação.

## Testes
- `npm test`: 449 passando (12 novos do Saleirinho: visibilidade, campos públicos, chave protegida, configuração, desligado/sem chave, conversa com ferramenta, limites, erro do OpenRouter, teste de conexão, injeção de prompt).
- Navegador, celular e computador, servidor simulado: 12/12 (personagem, chat, cartões, histórico, erro, desligado, posição). Painel admin: 8/8.
- Os 10 testes obrigatórios: 1, 2, 3, 8 (parcial), 9, 10 passam com simulação. **4, 5, 6, 7 só se confirmam com a chave real** (comunicação real, respostas batendo com os dados reais).

## O que você precisa fazer
1. Autorizar o merge e o deploy na Vercel (branch `saleirinho-piloto`).
2. Em Admin → Saleirinho, colar a chave `sk-or-...` do OpenRouter e Salvar chave.
3. Clicar em "Testar agora". Se falhar, a mensagem diz a etapa (chave, saldo, modelo).
4. Na aba "Testar chat", fazer as perguntas dos exemplos e conferir a linha de consultas.
5. Só depois ligar o interruptor para o público.
Modelo inicial: `openai/gpt-4o-mini` (precisa aceitar ferramentas). Pode trocar no painel.

## Limitações
- Só responde com o que está cadastrado. Praias e atrações sem coordenadas não entram em "perto de mim" (só itens com lat/lng).
- Conversa sem memória no servidor: o app reenvia as últimas 8 mensagens.
- Dados carregados inteiros a cada 5 minutos por instância: custo de leitura do Firestore cresce com o catálogo.
- Limite por IP pode agrupar quem compartilha rede.
- Tempo máximo da função na Vercel Hobby pode cortar respostas lentas.
- Regras do Firestore não testadas em emulador. As coleções novas ficam sem regra, o que as deixa negadas ao cliente por padrão.

## Melhorias recomendadas
Aviso de privacidade no chat (LGPD), botão de "resposta ruim" para alimentar ajustes, cache por pergunta repetida, coordenadas nas praias e atrações, horário "aberto agora", rota até o lugar, respostas em inglês e espanhol, painel com as perguntas sem resposta.

## Possíveis funções futuras
Roteiro de 1 dia, recomendação por perfil (família, casal, chuva), reserva de passeio pelo chat, alerta de evento, ligação com a Guida Trips.

## Custos e serviços
OpenRouter por token (o painel mostra o custo real por dia), leituras extras no Firestore, e possível upgrade de plano da Vercel se o tempo da função não bastar.

## Personalização por comodidades (06/12/2026)
- `buscar_lugares` e `lugares_proximos` aceitam `tipo_de_lugar` (praia, trilha, mirante, praca, historico, religioso, natureza) e `comodidades` (criança, pet, acessível, ar livre, salva-vidas, banheiro, sombra, entrada gratuita, mar calmo, trilha fácil, guia...). As palavras viram ids do catálogo (`amenityIdsFrom`).
- O resultado traz as comodidades com o NOME (não o id), `atende_ao_pedido` e `aviso_comodidades` quando o cadastro tem poucas informações: o Saleirinho diz "o cadastro não informa", nunca "não tem".
- Regras novas no prompt: descobrir o perfil, guardar durante a conversa, no máximo UMA pergunta curta, explicar em uma frase por que cada sugestão combina.
- Quanto mais comodidades confirmadas no cadastro (pontuação do admin), melhor a personalização.
