"""Etapa 6: abertura confiável dos avisos — 1 por aparelho e por aviso; só com ref de aviso, aparelho registrado e tela visível. Admin vê a contagem."""
import asyncio, hashlib, json
from playwright.async_api import async_playwright
from e2e import login, mock_docs, BASE

results, errors = [], []
def ok(name, cond, detail=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {detail}' if detail and not cond else ''))

TOKEN = 'mock-push-token-123'
KEY = hashlib.sha256(TOKEN.encode()).hexdigest()[:16]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 420, 'height': 900}, locale='pt-BR')
        await ctx.grant_permissions(['notifications'], origin=BASE)
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errors.append(f'PAGEERROR: {e}'))
        await page.goto(BASE + '/'); await page.wait_for_timeout(600)
        await login(page, 'bruno@teste.com')

        # aparelho sem registro de push: abrir pelo link do aviso NÃO conta
        await page.goto(BASE + '/eventos?ref=n_campA'); await page.wait_for_timeout(1500)
        ok('sem aparelho registrado, nada é contado', len(await mock_docs(page, 'notif_opens/')) == 0)

        # registra o aparelho (ativa avisos)
        await page.goto(BASE + '/user-dashboard'); await page.wait_for_timeout(1500)
        await page.locator('[data-testid=push-enable]').click(); await page.wait_for_timeout(2000)
        d = await mock_docs(page, 'push_tokens/')
        ok('registro do aparelho guarda desde quando a abertura é medida', len(d) == 1 and d[0].get('opensFrom', '').startswith('2026'), str(d))

        # ref que não é de aviso: ignorado
        await page.goto(BASE + '/eventos?ref=instagram'); await page.wait_for_timeout(1500)
        ok('ref que não é de aviso é ignorado', len(await mock_docs(page, 'notif_opens/')) == 0)

        # abrir pelo aviso: conta uma vez, com o código do aparelho (não o token)
        await page.goto(BASE + '/eventos?ref=n_campA'); await page.wait_for_timeout(1800)
        o = await mock_docs(page, 'notif_opens/')
        ok('abrir pelo aviso registra 1 abertura', len(o) == 1 and o[0]['ref'] == 'n_campA' and o[0]['path'] == f'notif_opens/n_campA_{KEY}', str(o))
        ok('guarda o código do aparelho, nunca o token', o[0]['deviceKey'] == KEY and TOKEN not in json.dumps(o), str(o))
        ok('guarda a conta de quem abriu', o[0].get('uid') == 'bruno', str(o))

        # recarregar / abrir de novo: não duplica
        await page.goto(BASE + '/eventos?ref=n_campA'); await page.wait_for_timeout(1500)
        await page.reload(); await page.wait_for_timeout(1500)
        ok('abrir de novo o mesmo aviso não duplica', len(await mock_docs(page, 'notif_opens/')) == 1)
        # mesmo sem o guarda local (outro armazenamento limpo), o id impede duplicar
        await page.evaluate("localStorage.removeItem('lagosgo_notif_opens_v1')")
        await page.goto(BASE + '/eventos?ref=n_campA'); await page.wait_for_timeout(1500)
        ok('mesmo limpando o guarda local, o documento não duplica', len(await mock_docs(page, 'notif_opens/')) == 1)

        # outro aviso: conta separado
        await page.goto(BASE + '/eventos?ref=n_campB'); await page.wait_for_timeout(1500)
        ok('outro aviso conta à parte', len(await mock_docs(page, 'notif_opens/')) == 2)

        # admin vê a contagem no resultado do envio
        await page.evaluate("""() => { const s = JSON.parse(sessionStorage.getItem('__mock_fs__'));
          s.docs['notif_queue/campA'] = { id: 'campA', kind: 'organica', status: 'enviado', ref: 'n_campA', title: 'Aviso A', body: 'x', link: '/eventos', audience: { cities: [], topic: 'eventos' }, createdBy: 'adm', createdAt: '2026-12-04T10:00:00Z',
            result: { sent: 4, failed: 0, removed: 0, eligible: 4, at: '2026-12-04T10:05:00Z' } };
          sessionStorage.setItem('__mock_fs__', JSON.stringify(s)); }""")
        await page.goto(BASE + '/'); await page.wait_for_timeout(500)
        errs_before = len(errors)
        from e2e import logout
        await logout(page); await login(page, 'admin@teste.com')
        await page.goto(BASE + '/admin-dashboard'); await page.wait_for_timeout(1500)
        tile = page.locator('[data-testid=admin-notifications-tile]')
        if await tile.count() == 0:
            await page.locator('button', has_text='ECOSSISTEMA').first.click(); await page.wait_for_timeout(800)
        await tile.click(); await page.wait_for_timeout(700)
        await page.get_by_role('button', name='Fila', exact=True).click(); await page.wait_for_timeout(1200)
        txt = await page.locator('[data-testid=org-item-campA]').inner_text()
        ok('Fila mostra aberturas e a taxa sobre os enviados', 'aberturas: 1' in txt.replace('\n', ' ') and '25%' in txt, txt)
        await page.get_by_role('button', name='Estado e regras').click(); await page.wait_for_timeout(500)
        rules = await page.locator('[data-testid=notif-rules]').inner_text()
        ok('regras mostram pausa por cansaço e limpeza', 'descansa 7 dias' in rules and '120 dias' in rules and 'não diz que a pessoa não gosta' in rules, rules)
        ok('nenhum erro de JavaScript', not errors, '; '.join(errors)[:300])
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(bad)}/{len(results)} passaram')
    raise SystemExit(1 if bad else 0)

asyncio.run(main())
