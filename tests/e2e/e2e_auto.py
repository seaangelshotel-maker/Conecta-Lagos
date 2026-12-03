"""Etapa 3: aba Automação do painel — simulação mostra candidatos, notas e bloqueios, e NÃO envia nada. API simulada."""
import asyncio, json
from playwright.async_api import async_playwright
from e2e import login, mock_docs, BASE

results, errors = [], []
def ok(name, cond, detail=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {detail}' if detail and not cond else ''))

PLAN = {
  'candidates': [],
  'report': {'at': '2026-12-04T18:00:00.000Z', 'devices': 12, 'reachedDevices': 7, 'threshold': 60, 'candidates': [
    {'candidate': {'id': 'org:evento_hoje:e1:2026-12-04', 'detector': 'evento_hoje', 'title': 'Hoje: Show na praia', 'body': 'Às 18:00 · Praia dos Anjos', 'link': '/eventos/e1', 'topic': 'eventos', 'cities': ['arraial-do-cabo'], 'tags': ['musica'], 'base': 80, 'groupedFrom': ['e1']},
     'wouldReach': 7, 'topScore': 95, 'blocked': {'cidade': 3, 'tema': 2}, 'proposable': True},
    {'candidate': {'id': 'org:materia:grupo:2026-12-04', 'detector': 'materia', 'title': '3 matérias novas no Lagos GO', 'body': 'a · b · c', 'link': '/blog', 'topic': 'materias', 'cities': [], 'tags': [], 'base': 55, 'groupedFrom': ['a', 'b', 'c']},
     'wouldReach': 0, 'topScore': 0, 'blocked': {'nota_baixa': 4, 'limite_informativo': 7}, 'proposable': False},
  ]},
}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1100, 'height': 1000}, locale='pt-BR')
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errors.append(f'PAGEERROR: {e}'))
        calls = []
        async def handle(route):
            body = json.loads(route.request.post_data or '{}')
            calls.append(body.get('action'))
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(PLAN))
        await page.route('**/api/push-send', handle)
        await login(page, 'admin@teste.com')
        await page.goto(BASE + '/admin-dashboard'); await page.wait_for_timeout(1500)
        tile = page.locator('[data-testid=admin-notifications-tile]')
        if await tile.count() == 0:
            await page.locator('button', has_text='ECOSSISTEMA').first.click(); await page.wait_for_timeout(800)
        await tile.click(); await page.wait_for_timeout(700)
        await page.get_by_role('button', name='Automação').click(); await page.wait_for_timeout(500)
        ok('aba Automação existe e explica que nada é enviado', 'Nada é enviado' in await page.locator('[data-testid=auto-panel]').inner_text() or 'nada é enviado' in (await page.locator('[data-testid=auto-panel]').inner_text()).lower())
        ok('antes de simular não há resultado', await page.locator('[data-testid=auto-result]').count() == 0)
        await page.locator('[data-testid=auto-simulate]').click(); await page.wait_for_timeout(800)
        ok('chamou só a simulação', calls == ['auto-simulate'], str(calls))
        ok('resumo traz aparelhos e "nada foi enviado"', 'nada foi enviado' in await page.locator('[data-testid=auto-summary]').inner_text() and '12 aparelho' in await page.locator('[data-testid=auto-summary]').inner_text())
        ok('lista dois candidatos', await page.locator('[data-testid=auto-candidate]').count() == 2)
        first = await page.locator('[data-testid=auto-candidate]').nth(0).inner_text()
        ok('candidato 1: tipo, nota e quantos receberiam', 'Evento hoje' in first and 'iria a 7' in first and 'nota 95' in first, first)
        ok('candidato 1: mostra por que outros ficaram de fora', '3 por outra cidade' in first and '2 por tema desligado' in first, first)
        second = await page.locator('[data-testid=auto-candidate]').nth(1).inner_text()
        ok('candidato 2: agrupado e bloqueado', 'não iria a ninguém' in second and 'Resume 3 itens' in second and 'nota abaixo de 60' in second, second)
        ok('simulação não gravou nada na fila nem nos aparelhos', len(await mock_docs(page, 'notif_queue/')) == 0 and len(await mock_docs(page, 'push_tokens/')) == 0)
        ok('nenhum erro de JavaScript', not errors, '; '.join(errors)[:300])
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(bad)}/{len(results)} passaram')
    raise SystemExit(1 if bad else 0)

asyncio.run(main())
