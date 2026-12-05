"""Saleirinho: personagem no canto, chat, cartões e celular. O servidor (/api/email) é simulado; nada vai ao OpenRouter."""
import asyncio, json
from playwright.async_api import async_playwright
from e2e import BASE

results, errors = [], []
def ok(name, cond, detail=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {detail}' if detail and not cond else ''))

REPLY = {'reply': 'Tem o Restaurante do Mar em Arraial do Cabo.', 'cards': [{'type': 'lugar', 'id': 'b1', 'title': 'Restaurante do Mar', 'subtitle': 'Restaurantes · Arraial do Cabo', 'link': '/business/b1'}, {'type': 'lugar', 'id': 'b2', 'title': 'Outro Lugar', 'link': '/business/b2'}], 'more': {'label': 'Ver mais no guia', 'link': '/descubra?q=comer'}}

async def seen(ctx):
    await ctx.add_init_script("localStorage.setItem('lagos_go_tour_v1','1'); sessionStorage.setItem('saleirinho_seen','1')")

async def mock(page, enabled=True, chat_status=200):
    sent = []
    async def handler(route):
        url = route.request.url
        if 'saleirinho-status' in url:
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'enabled': enabled}))
        if 'saleirinho-chat' in url:
            sent.append(json.loads(route.request.post_data or '{}'))
            body = REPLY if chat_status == 200 else {'error': 'O Saleirinho está descansando. Tente mais tarde.'}
            return await route.fulfill(status=chat_status, content_type='application/json', body=json.dumps(body))
        return await route.continue_()
    await page.route('**/api/email?action=saleirinho-*', handler)
    return sent

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---- celular ----
        ctx = await b.new_context(viewport={'width': 390, 'height': 780}, locale='pt-BR')
        await seen(ctx); page = await ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e)))
        sent = await mock(page)
        await page.goto(BASE + '/'); await page.wait_for_timeout(2500)
        fab = page.locator('[data-testid=saleirinho-fab]')
        ok('Personagem aparece no canto (celular)', await fab.count() == 1 and await fab.is_visible())
        box = await fab.bounding_box()
        ok('Personagem dentro da tela e acima da barra de baixo', box and box['x'] + box['width'] <= 390 and box['y'] + box['height'] <= 700, str(box))
        await fab.click(); await page.wait_for_timeout(400)
        ok('Chat abre', await page.locator('[data-testid=saleirinho-panel]').is_visible())
        ok('Mensagem inicial e sugestões', await page.locator('[data-testid=saleirinho-starter]').count() >= 4)
        await page.locator('[data-testid=saleirinho-starter]').first.click(); await page.wait_for_timeout(900)
        txt = await page.locator('[data-testid=saleirinho-messages]').inner_text()
        ok('Resposta aparece', 'Restaurante do Mar em Arraial' in txt)
        ok('Cartão do lugar aparece com link interno', await page.locator('[data-testid=saleirinho-card]').count() == 2 and await page.locator('[data-testid=saleirinho-card]').first.get_attribute('href') == '/business/b1')
        ok('Botão "Ver mais" leva à lista completa', await page.locator('[data-testid=saleirinho-more]').get_attribute('href') == '/descubra?q=comer')
        ok('Pergunta foi enviada ao servidor sem localização por padrão', len(sent) == 1 and sent[0].get('loc') in (None,) and 'comer' in sent[0]['question'])
        inp = page.locator('[data-testid=saleirinho-input]'); await inp.fill('tem cupom?'); await page.locator('[data-testid=saleirinho-send]').click(); await page.wait_for_timeout(700)
        ok('Histórico vai junto na segunda pergunta', len(sent) == 2 and len(sent[1]['history']) == 2, str(sent[-1]))
        await page.screenshot(path='shots/saleirinho_mobile.png')
        await page.locator('[data-testid=saleirinho-more]').first.click(); await page.wait_for_timeout(900)
        ok('Tocar em "Ver mais" leva ao guia e fecha o chat', '/descubra' in page.url and await page.locator('[data-testid=saleirinho-panel]').count() == 0, page.url)
        await page.locator('[data-testid=saleirinho-fab]').click(); await page.wait_for_timeout(300)
        await page.locator('[data-testid=saleirinho-close]').click(); await page.wait_for_timeout(300)
        ok('Chat fecha e o personagem volta', await fab.is_visible())
        await ctx.close()

        # ---- erro do servidor ----
        ctx = await b.new_context(viewport={'width': 390, 'height': 780}, locale='pt-BR'); await seen(ctx); page = await ctx.new_page()
        await mock(page, chat_status=503)
        await page.goto(BASE + '/'); await page.wait_for_timeout(2000)
        await page.locator('[data-testid=saleirinho-fab]').click(); await page.locator('[data-testid=saleirinho-starter]').first.click(); await page.wait_for_timeout(800)
        ok('Erro mostrado de forma clara', 'descansando' in await page.locator('[data-testid=saleirinho-messages]').inner_text())
        await ctx.close()

        # ---- desligado ----
        ctx = await b.new_context(viewport={'width': 1100, 'height': 800}, locale='pt-BR'); await seen(ctx); page = await ctx.new_page()
        await mock(page, enabled=False)
        await page.goto(BASE + '/'); await page.wait_for_timeout(2000)
        ok('Desligado: personagem não aparece', await page.locator('[data-testid=saleirinho-fab]').count() == 0)
        await ctx.close()

        # ---- entrada aos 10 s ----
        ctx = await b.new_context(viewport={'width': 390, 'height': 780}, locale='pt-BR')
        await ctx.add_init_script("localStorage.setItem('lagos_go_tour_v1','1')")
        page = await ctx.new_page(); await mock(page)
        await page.goto(BASE + '/'); await page.wait_for_timeout(3000)
        ok('Antes dos 5 s: nem personagem nem entrada', await page.locator('[data-testid=saleirinho-fab]').count() == 0 and await page.locator('[data-testid=saleirinho-entrada]').count() == 0)
        await page.wait_for_timeout(3300)
        ok('Aos ~5 s: ele entra espiando pela lateral', await page.locator('[data-testid=saleirinho-entrada]').count() == 1)
        await page.wait_for_timeout(3000)
        ok('Depois: fica no canto e a entrada some', await page.locator('[data-testid=saleirinho-fab]').count() == 1 and await page.locator('[data-testid=saleirinho-entrada]').count() == 0)
        await ctx.close()

        # ---- computador ----
        ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, locale='pt-BR'); await seen(ctx); page = await ctx.new_page()
        await mock(page)
        await page.goto(BASE + '/'); await page.wait_for_timeout(2500)
        await page.locator('[data-testid=saleirinho-fab]').click(); await page.wait_for_timeout(300)
        pb = await page.locator('[data-testid=saleirinho-panel]').bounding_box()
        ok('Computador: janela no canto direito', pb and pb['x'] > 800 and pb['width'] < 450, str(pb))
        await page.screenshot(path='shots/saleirinho_desktop.png')
        await ctx.close(); await b.close()
    bad = [n for n, c in results if not c]
    print(f'\n{len(results) - len(bad)}/{len(results)} verificações ok; erros de página: {errors}')
    raise SystemExit(1 if bad or errors else 0)

asyncio.run(main())
