# Homologação de felipe.solutions

Executar com Node 24, bun install --frozen-lockfile, node --test tests/*.mjs, node_modules/.bin/tsc --noEmit e npm run build. Usar uma branch separada. Conferir o domínio www antes de reaproveitar em outro projeto. Prévia bloqueia envio de leads e medição. Usar dados simulados nos testes.

## Antes de publicar

- Revisar privacidade, termos, contato e links do Manager. Confirmar o WhatsApp padrão quando a leitura do Supabase exceder três segundos.
- Conferir domínio, redirects, sitemap e exclusão do Manager e agradecimento. Testar formulário e preferências em celular e desktop. Medir Lighthouse.
- Conferir contêiner GTM-WV8R8B68. Usar fm_analytics para GA4 e Clarity, fm_marketing para Meta e LinkedIn. Exigir permissão afirmativa por categoria em cada disparo. Mascarar campos e excluir rotas administrativas. Os campos antigos de GA e Meta do Manager deixam de injetar scripts. Verificar ausência de duplicações e testar recusa, aceitação e revogação antes de definir VITE_ENABLE_GTM=true.
- Configurar VITE_TURNSTILE_SITE_KEY e TURNSTILE_SECRET_KEY em conjunto. Limite local por instância é complementar. Antes de restringir INSERT anônimo em leads, migrar a gravação para credenciais exclusivas do servidor e testar integrações existentes. Não aplicar mudanças no banco compartilhado durante a prévia.
- Validar o destino do CRM e mapear campos antes de configurar LEAD_WEBHOOK_URL em ambiente seguro. Falhas de entrega geram aviso sem reenvio automático. Conferir um único cadastro por teste e conversão somente após sucesso.
- Revisar os dois destinos de publicação automática antes do merge. Após aprovação, validar produção e enviar sitemap ao Search Console. Para reverter, restaurar a versão anterior nos destinos ativos.
