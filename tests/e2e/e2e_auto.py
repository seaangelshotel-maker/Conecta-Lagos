"""Etapas 3 e 4: aba Automação — simulação, rotina em modo revisar (propostas na Fila para aprovar), interruptor e registro de rodadas. API simulada; nada é enviado."""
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
        page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        calls = []
        RUN = {'id': 'r1', 'at': '2026-12-04T18:00:00.000Z', 'trigger': 'manual', 'status': 'ok', 'candidates': 2, 'proposed': 1, 'existing': 0, 'invalid': 0, 'expired': 0, 'devices': 12, 'ms': 40}
        async def handle(route):
            body = json.loads(route.request.post_data or '{}')
            calls.append(body.get('action'))
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(RUN if body.get('action') == 'auto-run' else PLAN))
        await page.route('**/api/push-send', handle)
        await login(page, 'admin@teste.com')
        await page.goto(BASE + '/admin-dashboard'); await page.wait_for_timeout(1200)
        await page.evaluate("""() => { const s = JSON.parse(sessionStorage.getItem('__mock_fs__'));
          s.docs['notif_runs/r0'] = { id: 'r0', at: '2026-12-03T14:00:00.000Z', trigger: 'relogio', status: 'pulado', reason: 'em_andamento', candidates: 0, proposed: 0, existing: 0, invalid: 0, expired: 0, devices: 0, ms: 5 };
          sessionStorage.setItem('__mock_fs__', JSON.stringify(s)); }""")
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
        # ---- Etapa 4: modo revisar ----
        ok('modo revisar explicado, sem depender do Ads', 'Modo revisar' in await page.locator('[data-testid=auto-mode]').inner_text() and 'Nada disso depende do Lagos GO Ads' in await page.locator('[data-testid=auto-mode]').inner_text())
        ok('rotina nasce desligada (estado normal, não alerta)', 'Desligada' in await page.locator('[data-testid=switch-auto]').inner_text())
        await page.locator('[data-testid=switch-auto-btn]').click(); await page.wait_for_timeout(700)
        st = await mock_docs(page, 'settings/notif')
        ok('ligar a rotina grava só autoOrganic (não mexe no geral nem no Ads)', len(st) == 1 and st[0]['autoOrganic'] is True and 'enabled' not in st[0] and 'adsEnabled' not in st[0], str(st))
        await page.locator('[data-testid=auto-run]').click(); await page.wait_for_timeout(900)
        ok('gerar propostas chamou só auto-run (nenhum envio)', calls == ['auto-simulate', 'auto-run'], str(calls))
        ok('resultado: 1 proposta e "nada foi enviado"', '1 proposta(s) nova(s)' in await page.locator('[data-testid=auto-run-result]').inner_text() and 'nada foi enviado' in await page.locator('[data-testid=auto-run-result]').inner_text())
        ok('registro de rodadas lista a rodada pulada com o motivo', 'outra rodada em andamento' in await page.locator('[data-testid=auto-runs]').inner_text(), await page.locator('[data-testid=auto-runs]').inner_text())

        # proposta na Fila: etiqueta, aprovação e nenhum envio
        await page.evaluate("""() => { const s = JSON.parse(sessionStorage.getItem('__mock_fs__'));
          s.docs['notif_queue/auto_x'] = { id: 'auto_x', kind: 'organica', status: 'aguardando', ref: 'n_auto_x', title: 'Hoje: Show na praia', body: 'Às 18:00', link: '/eventos/e1', audience: { cities: ['arraial-do-cabo'], topic: 'eventos' }, createdBy: 'automacao', createdAt: '2026-12-04T18:00:00.000Z',
            auto: { candidateId: 'org:evento_hoje:e1:2026-12-04', detector: 'evento_hoje', base: 80, tags: ['musica'], cities: ['arraial-do-cabo'], score: 95, reach: 7, runId: 'r1', expiresAt: 4102444800000 } };
          sessionStorage.setItem('__mock_fs__', JSON.stringify(s)); }""")
        await page.goto(BASE + '/admin-dashboard'); await page.wait_for_timeout(1500)
        tile = page.locator('[data-testid=admin-notifications-tile]')
        if await tile.count() == 0:
            await page.locator('button', has_text='ECOSSISTEMA').first.click(); await page.wait_for_timeout(800)
        await tile.click(); await page.wait_for_timeout(700)
        await page.get_by_role('button', name='Fila', exact=True).click(); await page.wait_for_timeout(900)
        tag = await page.locator('[data-testid=org-auto-auto_x]').inner_text()
        ok('Fila mostra a proposta automática com nota e alcance', 'Proposta automática' in tag and 'nota 95' in tag and 'iria a 7' in tag, tag)
        ok('a proposta espera aprovação (status aguardando, só o botão Aprovar)', await page.locator('[data-testid=org-approve]').count() == 1 and await page.locator('[data-testid=org-send]').count() == 0)
        await page.locator('[data-testid=org-approve]').click(); await page.wait_for_timeout(800)
        q = await mock_docs(page, 'notif_queue/')
        ok('aprovar muda para aprovado e registra quem aprovou; ainda nada enviado', q[0]['status'] == 'aprovado' and q[0]['approval']['by'] == 'adm' and 'result' not in q[0] and calls == ['auto-simulate', 'auto-run'], str(q[0]))
        # ---- Etapa 5: liberação gradual por tipo ----
        await page.get_by_role('button', name='Automação').click(); await page.wait_for_timeout(900)
        ok('seis tipos, todos em revisar, com contagem de aprovações', await page.locator('[data-testid^=auto-mode-][data-testid$=hoje], [data-testid^=auto-mode-]').count() >= 6 and 'revisar' in await page.locator('[data-testid=auto-mode-evento_hoje]').inner_text() and '0 de 3' in await page.locator('[data-testid=auto-mode-evento_hoje]').inner_text(), await page.locator('[data-testid=auto-modes]').inner_text())
        ok('sem histórico, o botão de liberar fica bloqueado', await page.locator('[data-testid=auto-mode-evento_hoje-on]').is_disabled())
        await page.evaluate("""() => { const s = JSON.parse(sessionStorage.getItem('__mock_fs__'));
          for (let i = 0; i < 3; i++) s.docs['notif_queue/old' + i] = { id: 'old' + i, kind: 'organica', status: 'enviado', ref: 'n_old' + i, title: 'Velho ' + i, body: 'x', link: '/eventos/z', audience: { cities: [], topic: 'eventos' }, createdBy: 'automacao', createdAt: '2026-11-2' + i + 'T10:00:00Z',
            approval: { by: 'adm', at: '2026-11-20T10:00:00Z' }, result: { sent: 4, failed: 0, removed: 0, eligible: 4, at: '2026-11-20T10:05:00Z' }, auto: { candidateId: 'c' + i, detector: 'evento_hoje', base: 80, tags: [], cities: [], score: 90, reach: 4, runId: 'r', expiresAt: 1 } };
          sessionStorage.setItem('__mock_fs__', JSON.stringify(s)); }""")
        await page.goto(BASE + '/admin-dashboard'); await page.wait_for_timeout(1500)
        tile = page.locator('[data-testid=admin-notifications-tile]')
        if await tile.count() == 0:
            await page.locator('button', has_text='ECOSSISTEMA').first.click(); await page.wait_for_timeout(800)
        await tile.click(); await page.wait_for_timeout(700)
        await page.get_by_role('button', name='Automação').click(); await page.wait_for_timeout(1000)
        ok('com 3 aprovações enviadas o tipo pode ser liberado', '3 de 3' in await page.locator('[data-testid=auto-mode-evento_hoje]').inner_text() and not await page.locator('[data-testid=auto-mode-evento_hoje-on]').is_disabled())
        ok('outro tipo continua bloqueado', await page.locator('[data-testid=auto-mode-materia-on]').is_disabled())
        await page.locator('[data-testid=auto-mode-evento_hoje-on]').click(); await page.wait_for_timeout(800)
        st = await mock_docs(page, 'settings/notif')
        ok('liberar grava só aquele tipo como automático', st[0]['autoModes'] == {'evento_hoje': 'automatico'}, str(st))
        ok('tela mostra o tipo como automático e oferece voltar', 'automático' in await page.locator('[data-testid=auto-mode-evento_hoje]').inner_text() and await page.locator('[data-testid=auto-mode-evento_hoje-back]').count() == 1)
        await page.locator('[data-testid=auto-mode-evento_hoje-back]').click(); await page.wait_for_timeout(800)
        st = await mock_docs(page, 'settings/notif')
        ok('voltar para revisar desfaz', st[0]['autoModes'].get('evento_hoje') == 'revisar' and 'automático' not in (await page.locator('[data-testid=auto-mode-evento_hoje]').inner_text()).split('\n')[0])
        ok('nenhum erro de JavaScript', not errors, '; '.join(errors)[:300])
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(bad)}/{len(results)} passaram')
    raise SystemExit(1 if bad else 0)

asyncio.run(main())
