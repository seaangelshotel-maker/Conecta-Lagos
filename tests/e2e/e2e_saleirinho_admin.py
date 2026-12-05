"""Painel do Saleirinho: salvar chave e config, testar conexão e chat de teste. Servidor simulado."""
import asyncio, json
from playwright.async_api import async_playwright
from e2e import login, BASE

results, errors = [], []
def ok(name, cond, detail=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {detail}' if detail and not cond else ''))

CFG = {'enabled': False, 'model': 'openai/gpt-4o-mini', 'instructions': '', 'dailyLimit': 300, 'ipHourly': 20}
state = {'key': {'hasKey': False}, 'cfg': dict(CFG), 'ops': []}

async def handler(route):
    body = json.loads(route.request.post_data or '{}'); op = body.get('op'); state['ops'].append(body)
    hdr = route.request.headers.get('authorization', '')
    if not hdr.startswith('Bearer '): return await route.fulfill(status=401, content_type='application/json', body='{"error":"login"}')
    out = {}
    if op == 'overview': out = {'config': state['cfg'], 'key': state['key'], 'today': {'messages': 3, 'cost': 0.0012, 'errors': 0}, 'usage': [{'day': '2026-12-05', 'messages': 3, 'promptTokens': 100, 'completionTokens': 30, 'cost': 0.0012, 'errors': 0}], 'logs': [{'at': '2026-12-05T15:00:00Z', 'source': 'admin', 'q': 'onde comer?', 'tools': ['buscar_lugares'], 'cost': 0.0004, 'ok': True}]}
    elif op == 'save-key': state['key'] = {'hasKey': True, 'source': 'painel', 'last4': body['key'][-4:]}; out = {'ok': True, 'key': state['key']}
    elif op == 'save-config': state['cfg'] = body['config']; out = {'ok': True, 'config': body['config']}
    elif op == 'test': out = {'ok': True, 'step': 'modelo', 'model': 'openai/gpt-4o-mini', 'ms': 321, 'key': {'label': 'teste'}}
    elif op == 'chat': out = {'ok': True, 'reply': 'Resposta de teste.', 'cards': [], 'debug': {'tools': [{'name': 'buscar_lugares', 'args': {'consulta': 'x'}, 'found': 2}], 'model': 'openai/gpt-4o-mini', 'ms': 900, 'tokens': 120, 'cost': 0.0003}}
    await route.fulfill(status=200, content_type='application/json', body=json.dumps(out))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1100, 'height': 1000}, locale='pt-BR')
        await ctx.add_init_script("localStorage.setItem('lagos_go_tour_v1','1'); sessionStorage.setItem('saleirinho_seen','1')")
        page = await ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e)))
        await page.route('**/api/email?action=saleirinho-*', handler)
        await login(page, 'admin@teste.com')
        await page.goto(BASE + '/admin-dashboard'); await page.wait_for_timeout(1500)
        tile = page.locator('[data-testid=admin-saleirinho-tile]')
        if await tile.count() == 0:
            await page.locator('button', has_text='ECOSSISTEMA').first.click(); await page.wait_for_timeout(800)
        await tile.dispatch_event('click'); await page.wait_for_timeout(800)
        ok('Página do Saleirinho abre', await page.locator('[data-testid=saleirinho-admin]').is_visible())
        await page.locator('[data-testid=saleirinho-key]').fill('sk-or-v1-abcdefghijklmnop9999')
        await page.locator('[data-testid=saleirinho-save-key]').dispatch_event('click'); await page.wait_for_timeout(600)
        ok('Chave salva e só os 4 últimos aparecem', '9999' in await page.locator('[data-testid=saleirinho-admin]').inner_text() and await page.locator('[data-testid=saleirinho-key]').input_value() == '')
        ok('Chave inteira não está na tela', 'abcdefghijklmnop' not in await page.content())
        await page.locator('[data-testid=saleirinho-model]').fill('anthropic/claude-3.5-haiku')
        await page.locator('[data-testid=saleirinho-instructions]').fill('Fale leve.')
        await page.locator('[data-testid=saleirinho-enabled]').evaluate('e => e.click()')
        await page.locator('[data-testid=saleirinho-save-config]').dispatch_event('click'); await page.wait_for_timeout(600)
        ok('Configuração enviada ao servidor', state['cfg']['enabled'] is True and state['cfg']['model'] == 'anthropic/claude-3.5-haiku' and state['cfg']['instructions'] == 'Fale leve.')
        await page.locator('[data-testid=saleirinho-test]').dispatch_event('click'); await page.wait_for_timeout(600)
        ok('Teste de conexão mostra o resultado', 'Funcionou' in await page.locator('[data-testid=saleirinho-test-result]').inner_text())
        await page.locator('[data-testid=saleirinho-tab-teste]').dispatch_event('click'); await page.wait_for_timeout(300)
        await page.locator('[data-testid=saleirinho-input]').fill('onde comer?'); await page.locator('[data-testid=saleirinho-send]').dispatch_event('click'); await page.wait_for_timeout(800)
        ok('Chat de teste responde', 'Resposta de teste' in await page.locator('[data-testid=saleirinho-messages]').inner_text())
        ok('Mostra as consultas feitas ao banco', 'buscar_lugares' in await page.locator('[data-testid=saleirinho-debug]').inner_text())
        await page.locator('[data-testid=saleirinho-tab-uso]').dispatch_event('click'); await page.wait_for_timeout(300)
        t = await page.locator('[data-testid=saleirinho-admin]').inner_text()
        ok('Uso, custo e logs aparecem', 'Conversas hoje' in t and 'onde comer?' in t and 'US$' in t)
        await page.screenshot(path='shots/saleirinho_admin.png')
        await b.close()
    bad = [n for n, c in results if not c]
    print(f'\n{len(results) - len(bad)}/{len(results)} verificações ok; erros de página: {errors}')
    raise SystemExit(1 if bad or errors else 0)

asyncio.run(main())
