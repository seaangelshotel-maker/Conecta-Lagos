# Revisão de arquitetura: admin, jornalistas e matérias (29/11/2026)

Regra desta revisão: nada de função mudou. Só organização, visual e padronização.

## Já feito nesta rodada
- **Matéria única:** o guia (`/guia/...`) e a matéria do Feed (`/blog/...`) agora têm o mesmo topo (foto limpa, voltar, Compartilhar, coração) e o mesmo card de jornalista (`components/AuthorCard.tsx`). O guia sem autor gravado assina com o perfil do Yuri Guida.
- **Prévia de link:** sempre a foto principal do item (capa, depois a primeira da galeria). Guia sem foto usa a imagem do texto, a capa do lugar de mesmo nome ou a foto de um guia relacionado.
- **Painel do jornalista:** "Configurações" misturava perfil e categorias. Agora são duas abas: "Perfil e conta" e "Categorias".
- **Menu do admin:** matérias estavam espalhadas em três grupos. Agora há o grupo "Matérias" (Feed, guias e importações, destaque na home, patrocínios), "Agenda e passeios" e "Home do app".
- **Texto das matérias:** removidos "Destaques da dica" e "Tempo ideal / Dificuldade", que eram iguais em toda matéria e inventados.

## O que achei de estrutural (com a solução, em ordem de valor)

1. **`pages/AdminDashboard.tsx` tem 4.273 linhas e 32 telas dentro do mesmo arquivo.**
   Risco: qualquer mudança pode quebrar outra tela e o carregamento é pesado.
   Solução: extrair uma tela por vez para `components/admin/` (já existem 25 lá), começando pelas maiores (Usuários, Empresas, Cupons). Cada extração é mecânica e testável.

2. **Dois editores para a mesma coisa.** Matéria do Feed edita no painel do jornalista; guia edita em "Guias e importações". Os dados são os mesmos (`blog_posts`).
   Solução: um editor só, com o campo "tipo" (feed ou guia). Fica para a próxima etapa por mexer em função.

3. **Autoria forçada.** `getBlogPosts` troca o autor de todas as matérias por Yuri Guida.
   Solução: respeitar `authorId` quando for de um jornalista real e usar Yuri só quando faltar. Assim cada jornalista terá o seu card, como você quer. Só ligar quando houver jornalistas cadastrados.

4. **Matérias padrão no código (`DEFAULT_POSTS`) misturadas com as do banco.** Isso causou o "remover e volta" e os textos inventados.
   Solução: depois da auditoria, migrar as matérias padrão para o banco de vez e apagar a lista do código. A lista `postRevisions.ts` serve de ponte.

5. **`services/dataService.ts` com 3.168 linhas.** Mistura empresas, eventos, matérias, usuários e cupons.
   Solução: dividir por assunto (`blogService`, `businessService`...), mantendo `dataService` reexportando para nada quebrar.

6. **Fotos em base64 dentro do Firestore** (documentos pesados). Já está no seu plano de mover para o Firebase Storage; a prévia de link já funciona com as duas formas.

7. **Jornalista sem menu próprio no admin.** A conta de jornalista que abre o painel de admin vê o menu de empresa. O painel dele é a tela `journalist-dashboard`.
   Solução: dar a esse papel o menu "Minhas matérias / Categorias / Perfil" também dentro do admin.

## Visual (padrão a seguir)
- Cartões brancos, cantos arredondados, cor de ação laranja, textos em azul-escuro (sem fundo azul pesado).
- Todo botão de baixa/liberar em pendências, como regra do Studio.
- Mesmo topo de matéria em todo lugar.
