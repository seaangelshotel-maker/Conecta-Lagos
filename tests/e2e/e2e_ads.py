"""Lagos GO Ads (admin): criar campanha em nome de uma empresa, enviar para aprovação, aprovar. Firebase simulado (sem rede)."""
import asyncio
from playwright.async_api import async_playwright
from e2e import login, mock_docs, BASE

results, errors = [], []
def ok(name, cond, detail=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {detail}' if detail and not cond else ''))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1100, 'height': 1000}, locale='pt-BR')
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errors.append(f'PAGEERROR: {e}'))
        await login(page, 'admin@teste.com')
        await page.goto(BASE + '/admin-dashboard'); await page.wait_for_timeout(1500)
        tile = page.locator('[data-testid=admin-ads-tile]')
        if await tile.count() == 0:
            await page.locator('button', has_text='ECOSSISTEMA').first.click(); await page.wait_for_timeout(800)
        ok('tile Lagos GO Ads no admin', await tile.count() == 1)
        await tile.click(); await page.wait_for_timeout(600)
        ok('abre a tela e avisa que é fase de teste sem cobrança', 'sem cobrança' in (await page.locator('[data-testid=lagos-go-ads]').inner_text()).lower())
        ok('lista vazia no começo', 'Nenhuma campanha' in await page.locator('[data-testid=ads-list]').inner_text())

        await page.locator('[data-testid=ads-tab-nova]').click(); await page.wait_for_timeout(800)
        ok('sem preencher, mostra o que falta', await page.locator('[data-testid=ads-errors] li').count() >= 1)
        await page.locator('[data-testid=ads-business]').select_option('ana')
        await page.locator('[data-testid=ads-title]').fill('Passeio de barco com 10% off')
        await page.locator('[data-testid=ads-body]').fill('Saídas todos os dias da Praia dos Anjos.')
        ok('prévia mostra o rótulo Patrocinado com o nome da empresa', 'Patrocinado por Barco Azul Passeios' in await page.locator('[data-testid=ads-preview-body]').inner_text())
        ok('estimativa real (sem aparelhos = 0)', '0' in await page.locator('[data-testid=ads-estimate]').inner_text() and 'Ainda não há aparelhos' in await page.locator('[data-testid=ads-estimate]').inner_text())
        ok('sem erros de validação quando completo', await page.locator('[data-testid=ads-errors]').count() == 0)
        await page.locator('[data-testid=ads-submit]').click(); await page.wait_for_timeout(1200)
        q = await mock_docs(page, 'notif_queue/')
        ok('grava na fila como aguardando, bonificação, com ref', len(q) == 1 and q[0]['status'] == 'aguardando' and q[0]['kind'] == 'patrocinada' and q[0]['sponsor']['bonus'] is True and q[0]['ref'] == 'n_' + q[0]['id'], str(q))
        ok('volta para a lista com a campanha aguardando aprovação', 'Aguardando aprovação' in await page.locator('[data-testid=ads-list]').inner_text())
        await page.locator('[data-testid=ads-approve]').click(); await page.wait_for_timeout(1000)
        q = await mock_docs(page, 'notif_queue/')
        ok('aprovar muda o status e registra quem aprovou', q[0]['status'] == 'aprovado' and q[0]['approval']['by'] == 'adm', str(q))
        ok('aparece o botão Enviar agora', await page.locator('[data-testid=ads-send]').count() == 1)
        await page.screenshot(path='shots/ads.png')

        # ---- matéria patrocinada: nasce como rascunho com o selo ----
        await page.locator('[data-testid=ads-tab-nova]').click(); await page.wait_for_timeout(500)
        await page.locator('[data-testid=ads-type-materia]').click(); await page.wait_for_timeout(300)
        ok('matéria curta demais é barrada com motivo', await page.locator('[data-testid=ads-article-errors] li').count() >= 1)
        await page.locator('[data-testid=ads-article-business]').select_option('ana')
        await page.locator('[data-testid=ads-article-title]').fill('Passeio de barco em Arraial do Cabo')
        await page.locator('[data-testid=ads-article-excerpt]').fill('Saídas diárias da Praia dos Anjos com parada para mergulho.')
        await page.locator('[data-testid=ads-article-content]').fill('## Como é o passeio\n' + 'Saímos da Praia dos Anjos e seguimos pelas águas claras de Arraial. ' * 6)
        ok('sem erros quando completa', await page.locator('[data-testid=ads-article-errors]').count() == 0)
        await page.locator('[data-testid=ads-article-save]').click(); await page.wait_for_timeout(6000)
        bp = [d for d in await mock_docs(page, 'blog_posts/') if d.get('sponsored')]
        ok('grava rascunho com selo de patrocínio e bonificação', len(bp) == 1 and bp[0]['status'] == 'draft' and bp[0]['sponsored']['businessId'] == 'ana' and bp[0]['sponsored']['bonus'] is True, str(bp)[:300])
        ok('nenhum erro de JavaScript', not errors, '; '.join(errors)[:300])
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(bad)}/{len(results)} passaram')
    raise SystemExit(1 if bad else 0)

asyncio.run(main())
