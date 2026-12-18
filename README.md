# Comanda Manager — MVP

Sistema web mobile-first para pedidos presenciais, produtos, status e pagamentos.

## Requisitos

Node.js 20+ e conta Supabase.

## Configuração

1. Crie um projeto em [Supabase](https://supabase.com/).
2. No SQL Editor, execute `supabase/migrations/001_initial_schema.sql` (inclui o recurso de pedidos por QR Code).
3. Copie `.env.example` para `.env` e preencha a URL e a chave publicável do Supabase.
4. No Supabase, abra Authentication > Users > Add user e crie o primeiro usuário.
5. Copie o UUID do usuário e execute no SQL Editor:

   `update public.perfis set papel='administrador', nome='NOME_DO_USUARIO' where id='UUID_DO_USUARIO';`

6. Instale as dependências no terminal:

   `npm install`

7. Execute a configuração automatizada do Supabase 
   **URL do sistema (APP_URL):**
   - **Desenvolvimento local:** execute `npm run dev` e utilize a URL exibida pelo Vite no terminal. Normalmente é `http://localhost:5173`.
   - **Sistema publicado:** utilize a URL fornecida pela hospedagem, por exemplo, `https://comanda-manager.pages.dev`.
   Essa URL é utilizada pela Edge Function `gerenciar-usuarios` para redirecionar os funcionários durante o primeiro acesso por convite. Não adicione uma barra (`/`) no final do endereço.
   Execute no terminal:

   `npm run configurar:supabase`

   O script verifica a autenticação, solicita o Project ID e a URL do sistema, vincula o projeto, configura o Secret `APP_URL` e publica a Edge Function `gerenciar-usuarios`.

   Caso ainda não esteja autenticado, execute uma única vez `npx supabase login` em um terminal normal e depois rode novamente o script.

8. Inicie o sistema:

   `npm run dev`

## Build

`npm run build` gera a pasta `dist`, que pode ser publicada no Cloudflare Pages. Configure as variáveis de ambiente também na hospedagem e habilite fallback SPA para `index.html`.

## Segurança

Nunca coloque a chave `service_role` no frontend. O sistema usa RLS e funções RPC para criação de pedido, alteração de status e pagamento. A Edge Function de gerenciamento de usuários utiliza permissões administrativas e permite operações apenas para administradores ativos. Crie funcionários pelo próprio sistema; o trigger cria perfil padrão de funcionário.

## Pedidos por QR Code

- O administrador cadastra e ativa/desativa mesas em **Mesas/QR**.
- Cada mesa possui um QR Code próprio, que abre `/mesa/TOKEN` sem exigir login do cliente.
- O cliente consulta os produtos ativos e disponíveis, monta o carrinho e envia uma solicitação.
- Os funcionários recebem a solicitação em tempo real pelo ícone de notificações no topo do sistema.
- Ao confirmar, o sistema cria o pedido normal e ele passa a aparecer na tela de Pedidos. Ao recusar, a solicitação não entra nos pedidos normais.
- O cliente vê apenas a mensagem de espera e o resultado da confirmação.

Para um banco já existente que ainda não recebeu as tabelas e funções de QR Code, execute uma única vez o arquivo `002_atualizacao_qr_code.sql` no SQL Editor. Em instalações novas, basta executar o `001_initial_schema.sql` completo.

## Escopo do MVP

Login, dashboard, produtos/categorias, pedidos presenciais, pedidos por QR Code, acompanhamento interno, pagamentos manuais, gerenciamento de usuários e relatórios básicos. Exige internet; não inclui WhatsApp automático, delivery, estoque de ingredientes, emissão fiscal ou integração com maquininhas.
