"""Etapa 2 — preferências completas: perfil, destinos, categorias, menos avisos, silêncio, conta e renovação ao abrir."""
import asyncio, json
from playwright.async_api import async_playwright
from e2e import login, mock_docs, BASE

results, errors = [], []
def ok(name, cond, detail=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {detail}' if detail and not cond else ''))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 420, 'height': 900}, locale='pt-BR')
        await ctx.grant_permissions(['notifications'], origin=BASE)
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errors.append(f'PAGEERROR: {e}'))
        await page.goto(BASE + '/'); await page.wait_for_timeout(800)
        await login(page, 'bruno@teste.com')
        await page.goto(BASE + '/user-dashboard'); await page.wait_for_timeout(1500)
        ok('cartão de avisos aparece', await page.locator('[data-testid=push-prefs]').count() == 1)
        ok('perfil: três opções', await page.locator('[data-testid^=push-profile-]').count() == 3)
        ok('destinos só aparecem para quem planeja viajar', await page.locator('[data-testid=push-dest]').count() == 0)
        await page.locator('[data-testid=push-profile-planejando]').click()
        ok('escolher "planejando" mostra os destinos', await page.locator('[data-testid=push-dest]').count() == 1)
        await page.locator('[data-testid=push-dest-buzios]').click()
        await page.locator('[data-testid=push-enable]').click(); await page.wait_for_timeout(2500)
        d = await mock_docs(page, 'push_tokens/')
        ok('ativar grava perfil e destino no aparelho', len(d) == 1 and d[0]['profile'] == 'planejando' and d[0]['dest'] == ['buzios'], str(d))
        ok('categorias padrão incluem lembretes', set(d[0]['topics']) == {'cupons', 'materias', 'eventos', 'lembretes'}, str(d[0].get('topics')))
        acc = await mock_docs(page, 'notif_prefs/')
        ok('a conta guarda as mesmas escolhas', len(acc) == 1 and acc[0]['uid'] == 'bruno' and acc[0]['profile'] == 'planejando' and acc[0]['dest'] == ['buzios'], str(acc))

        # com os avisos ligados, mudar uma categoria salva na hora, sem "Salvar escolhas"
        await page.locator('[data-testid=push-topic-materias]').click(); await page.wait_for_timeout(1000)
        d = await mock_docs(page, 'push_tokens/')
        ok('desligar uma categoria salva na hora e não recria o registro', len(d) == 1 and 'materias' not in d[0]['topics'] and 'cupons' in d[0]['topics'], str(d[0].get('topics')))

        await page.locator('[data-testid=push-personalize]').click()
        await page.locator('[data-testid=push-less]').check(); await page.wait_for_timeout(800)
        await page.locator('[data-testid=push-quiet-from]').select_option('23'); await page.wait_for_timeout(300)
        await page.locator('[data-testid=push-quiet-to]').select_option('7'); await page.wait_for_timeout(800)
        d = await mock_docs(page, 'push_tokens/'); acc = await mock_docs(page, 'notif_prefs/')
        ok('"menos avisos" e silêncio 23h–7h chegam ao aparelho', d[0]['freq'] == 'menos' and d[0]['quiet'] == {'from': 23, 'to': 7}, str(d[0]))
        ok('e também à conta', acc[0]['freq'] == 'menos' and acc[0]['quiet'] == {'from': 23, 'to': 7}, str(acc[0]))
        await page.locator('[data-testid=push-quiet-to]').select_option('23'); await page.wait_for_timeout(500)
        d = await mock_docs(page, 'push_tokens/')
        ok('silêncio com início = fim é recusado', d[0]['quiet'] == {'from': 23, 'to': 7} and 'iguais' in await page.locator('[data-testid=push-msg]').inner_text())

        # trocar para morador limpa os destinos
        await page.locator('[data-testid=push-profile-morador]').click(); await page.wait_for_timeout(800)
        d = await mock_docs(page, 'push_tokens/')
        ok('perfil "morador" esvazia os destinos', d[0]['profile'] == 'morador' and d[0]['dest'] == [], str(d[0]))

        # ---- renovação ao abrir: apaga os campos de data e reabre ----
        await page.evaluate("""() => { const s = JSON.parse(sessionStorage.getItem('__mock_fs__')); for (const k of Object.keys(s.docs)) if (k.startsWith('push_tokens/')) s.docs[k].updatedAt = '2020-01-01T00:00:00.000Z';
          sessionStorage.setItem('__mock_fs__', JSON.stringify(s)); localStorage.removeItem('lagosgo_push_renew_v1'); }""")
        await page.goto(BASE + '/'); await page.wait_for_timeout(2500)
        d = await mock_docs(page, 'push_tokens/')
        ok('abrir o app renova o registro (data atual, conta, escolhas intactas)', len(d) == 1 and d[0]['updatedAt'] > '2026' and d[0]['uid'] == 'bruno' and d[0]['freq'] == 'menos' and d[0]['profile'] == 'morador', str(d))
        # segunda abertura dentro de 12h não grava de novo
        await page.evaluate("""() => { const s = JSON.parse(sessionStorage.getItem('__mock_fs__')); for (const k of Object.keys(s.docs)) if (k.startsWith('push_tokens/')) s.docs[k].updatedAt = '2020-01-01T00:00:00.000Z'; sessionStorage.setItem('__mock_fs__', JSON.stringify(s)); }""")
        await page.goto(BASE + '/'); await page.wait_for_timeout(2000)
        d = await mock_docs(page, 'push_tokens/')
        ok('renovação é limitada a uma vez a cada 12 h', d[0]['updatedAt'].startswith('2020'), str(d[0].get('updatedAt')))

        # ---- outro aparelho da mesma conta: sem escolhas locais, recebe as da conta ----
        await page.evaluate("() => { localStorage.removeItem('lagosgo_notif_prefs_v1'); localStorage.removeItem('lagosgo_push_renew_v1'); }")
        await page.goto(BASE + '/'); await page.wait_for_timeout(2500)
        ls = await page.evaluate("JSON.parse(localStorage.getItem('lagosgo_notif_prefs_v1') || 'null')")
        ok('aparelho novo recebe as escolhas da conta', ls and ls['profile'] == 'morador' and ls['freq'] == 'menos' and ls['quiet'] == {'from': 23, 'to': 7}, str(ls))
        ok('o padrão do aparelho vazio não sobrescreve a conta', (await mock_docs(page, 'notif_prefs/'))[0]['freq'] == 'menos')

        # ---- desligar avisos preserva a conta; desligar no aparelho apaga o registro ----
        await page.goto(BASE + '/user-dashboard'); await page.wait_for_timeout(1200)
        await page.locator('[data-testid=push-disable]').click(); await page.wait_for_timeout(800)
        ok('desligar apaga só o registro do aparelho', len(await mock_docs(page, 'push_tokens/')) == 0 and len(await mock_docs(page, 'notif_prefs/')) == 1)
        ok('nenhum erro de JavaScript', not errors, '; '.join(errors)[:300])
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(bad)}/{len(results)} passaram')
    raise SystemExit(1 if bad else 0)

asyncio.run(main())
