"""Painel: automação orgânica (Notificações) e Lagos GO Ads como módulos separados, com interruptores independentes. Firebase simulado."""
import asyncio, json
from playwright.async_api import async_playwright
from e2e import login, mock_docs, BASE

results, errors = [], []
def ok(name, cond, detail=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {detail}' if detail and not cond else ''))

SEED = """() => { const s = JSON.parse(sessionStorage.getItem('__mock_fs__'));
  const base = { status: 'aprovado', ref: 'n_x', link: '/eventos/abc', audience: { cities: [], topic: 'todos' }, createdBy: 'adm', createdAt: '2026-12-03T10:00:00Z' };
  s.docs['notif_queue/org1'] = { ...base, id: 'org1', kind: 'organica', title: 'Aviso orgânico de teste', body: 'Texto orgânico.' };
  s.docs['notif_queue/ads1'] = { ...base, id: 'ads1', kind: 'patrocinada', title: 'Campanha de teste', body: 'Texto Ads.', sponsor: { businessId: 'ana', businessName: 'Barco Azul', bonus: true } };
  sessionStorage.setItem('__mock_fs__', JSON.stringify(s)); }"""

async def open_tile(page, testid):
    await page.goto(BASE + '/admin-dashboard'); await page.wait_for_timeout(1500)
    tile = page.locator(f'[data-testid={testid}]')
    if await tile.count() == 0:
        await page.locator('button', has_text='ECOSSISTEMA').first.click(); await page.wait_for_timeout(800)
    await tile.click(); await page.wait_for_timeout(700)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1100, 'height': 1000}, locale='pt-BR')
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errors.append(f'PAGEERROR: {e}'))
        page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await login(page, 'admin@teste.com')
        await page.goto(BASE + '/admin-dashboard'); await page.wait_for_timeout(1200)
        await page.evaluate(SEED)

        # ---- módulo orgânico ----
        await open_tile(page, 'admin-notifications-tile')
        await page.get_by_role('button', name='Estado e regras').click(); await page.wait_for_timeout(600)
        est = await page.locator('[data-testid=notif-estado]').inner_text()
        ok('Estado: modo revisar e nenhum envio automático novo', 'revisar' in await page.locator('[data-testid=notif-mode]').inner_text() and 'nenhum envio automático novo' in est)
        ok('Estado: regras de frequência (teto 2 por dia, essencial incluso)', '2 avisos por dia' in await page.locator('[data-testid=notif-rules]').inner_text() and 'essenciais' in est)
        ok('Estado: interruptor geral aparece ligado', 'Ligado' in await page.locator('[data-testid=switch-geral]').inner_text())
        ok('Estado: não mostra interruptor do Ads (módulos separados)', await page.locator('[data-testid=switch-ads]').count() == 0)
        await page.locator('[data-testid=switch-geral-btn]').click(); await page.wait_for_timeout(700)
        st = await mock_docs(page, 'settings/notif')
        ok('desligar o geral grava enabled=false e quem mexeu', len(st) == 1 and st[0]['enabled'] is False and st[0]['updatedBy'] == 'adm', str(st))
        ok('painel avisa que nada sai', 'Desligado' in await page.locator('[data-testid=switch-geral]').inner_text())
        await page.locator('[data-testid=switch-geral-btn]').click(); await page.wait_for_timeout(700)
        st = await mock_docs(page, 'settings/notif')
        ok('religar volta enabled=true', st[0]['enabled'] is True, str(st))

        await page.get_by_role('button', name='Fila', exact=True).click(); await page.wait_for_timeout(800)
        fila = await page.locator('[data-testid=org-list]').inner_text()
        ok('Fila orgânica mostra o item orgânico', 'Aviso orgânico de teste' in fila)
        ok('Fila orgânica NÃO mostra campanha do Ads', 'Campanha de teste' not in fila and 'Barco Azul' not in fila)
        ok('item aprovado tem botão Enviar agora', await page.locator('[data-testid=org-send]').count() == 1)
        await page.screenshot(path='shots/notif_fila.png')

        # ---- módulo Ads ----
        await open_tile(page, 'admin-ads-tile')
        lista = await page.locator('[data-testid=ads-list]').inner_text()
        ok('Ads mostra só a campanha patrocinada', 'Campanha de teste' in lista and 'Aviso orgânico de teste' not in lista)
        ok('Ads tem números do módulo', await page.locator('[data-testid=ads-summary]').count() == 1)
        ok('Ads tem o próprio interruptor e não o geral', await page.locator('[data-testid=switch-ads]').count() == 1 and await page.locator('[data-testid=switch-geral]').count() == 0)
        await page.locator('[data-testid=switch-ads-btn]').click(); await page.wait_for_timeout(700)
        st = await mock_docs(page, 'settings/notif')
        ok('desligar o Ads grava adsEnabled=false e NÃO mexe no geral', st[0]['adsEnabled'] is False and st[0]['enabled'] is True, str(st))
        await page.screenshot(path='shots/ads_switch.png')

        # ---- dashboard: dois módulos distintos ----
        await page.goto(BASE + '/admin-dashboard'); await page.wait_for_timeout(1500)
        if await page.locator('[data-testid=admin-ads-tile]').count() == 0:
            await page.locator('button', has_text='ECOSSISTEMA').first.click(); await page.wait_for_timeout(800)
        ok('tiles rotulados Orgânico e Comercial', 'ORGÂNICO' in (await page.locator('[data-testid=admin-notifications-tile]').inner_text()).upper() and 'COMERCIAL' in (await page.locator('[data-testid=admin-ads-tile]').inner_text()).upper())
        ok('nenhum erro de JavaScript', not errors, '; '.join(errors)[:300])
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(bad)}/{len(results)} passaram')

asyncio.run(main())
