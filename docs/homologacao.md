# Homologação de felipe.solutions

Executar com Node 24, bun install --frozen-lockfile, node --test tests/*.mjs, node_modules/.bin/tsc --noEmit e npm run build. Usar uma branch separada. Conferir o domínio www antes de reaproveitar em outro projeto. Prévia bloqueia envio de leads e medição. Usar dados simulados nos testes.

## Antes de publicar

- Revisar privacidade, termos, contato e links do Manager. Confirmar o WhatsApp padrão quando a leitura do Supabase exceder três segundos.
- Conferir domínio, redirects, sitemap e exclusão do Manager e agradecimento. Testar formulário e preferências em celular e desktop. Medir Lighthouse.
- Conferir contêiner GTM-WV8R8B68. Usar fm_analytics para GA4 e Clarity, fm_marketing para Meta e LinkedIn. Exigir permissão afirmativa por categoria em cada disparo. Mascarar campos e excluir rotas administrativas. Os campos antigos de GA e Meta do Manager deixam de injetar scripts. Verificar ausência de duplicações e testar recusa, aceitação e revogação antes de definir VITE_ENABLE_GTM=true.
- Configurar VITE_TURNSTILE_SITE_KEY e TURNSTILE_SECRET_KEY em conjunto. Limite local por instância é complementar. Antes de restringir INSERT anônimo em leads, migrar a gravação para credenciais exclusivas do servidor e testar integrações existentes. Não aplicar mudanças no banco compartilhado durante a prévia.
- Validar o destino do CRM e mapear campos antes de configurar LEAD_WEBHOOK_URL em ambiente seguro. Falhas de entrega geram aviso sem reenvio automático. Conferir um único cadastro por teste e conversão somente após sucesso.
- Revisar os dois destinos de publicação automática antes do merge. Após aprovação, validar produção e enviar sitemap ao Search Console. Para reverter, restaurar a versão anterior nos destinos ativos.

## Central de integrações

A prévia oferece /demonstracao-admin sem autenticação do Manager, sem persistência e sem acesso ao histórico real. A rota é bloqueada no endereço oficial. A conta da Vercel pode ser exigida para ver a prévia.

1. Aplicar 202612160001_integrations.sql em banco isolado com as políticas de site_settings e site_admins já presentes. Validar a edição com uma conta administradora. A coluna integrations recebe apenas dados públicos. Aplicar em produção antes da troca de versão, mediante aprovação.
2. Os IDs sugeridos ficam desativados até a primeira configuração. Conferir o modo, os IDs e as categorias. Salvar e reabrir. Trocar de modo desliga as ativações anteriores. A variável VITE_ENABLE_GTM controla os dois modos em tempo de build. O carregamento também exige domínio oficial e consentimento compatível. Manter a variável desligada até revisar o contêiner e testar em ambiente isolado.
3. No GTM, configurar os gatilhos por evento e os requisitos de consentimento por fornecedor. No modo direto, diagnostic_form_success corresponde a generate_lead no GA4 e Lead na Meta. LinkedIn e Google Ads recebem a integração base. Conversões de campanhas exigem configuração nas respectivas contas. Desativar duplicidades de medição automática, revisar mascaramento de dados e testar revogação. As opções de eventos controlam os eventos do site, sem alterar as regras internas dos fornecedores.
4. Usar DATACRAZY_WEBHOOK_URL para um endpoint HTTPS de entrada compatível com o formulário e LEAD_WEBHOOK_URL para um segundo destino opcional. Confirmar mapeamento e permissões antes de ativar. Endereços idênticos recebem uma única chamada. O histórico depende de SUPABASE_SERVICE_ROLE_KEY exclusivamente no servidor, registra até um resultado por destino e tentativa, sem corpo da requisição. A interface mostra as 50 últimas tentativas. Não há retentativa automática ou confirmação da criação do negócio.
5. Se precisar reverter, retornar ao build anterior e manter as estruturas aditivas no banco. Antes de trocar de projeto, revisar os IDs sugeridos, domínio, links e contatos.
