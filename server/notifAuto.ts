/**
 * Automação ORGÂNICA no servidor. Etapa 3: SIMULAÇÃO (lê o que existe, propõe candidatos, calcula quem receberia).
 * Não envia nada e não grava nada. Os documentos lidos: eventos publicados, cupons que vencem, matérias recentes,
 * pedidos da Ajuda e, só se houver candidato, os aparelhos (para gastar poucas leituras do Firestore).
 */
import { createHash, randomBytes } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { AppEvent, BlogPost, Coupon, Opportunity } from '../types';
import { AutoMeta, Candidate, DetectInput, SimReport, detectCandidates, endOfDayBRT, simulate, FRESH_DAYS } from '../services/notifCandidates.js';
import { validateDraft } from '../services/notifQueue.js';
import { REGION_MUNICIPALITIES } from '../services/regionGeo.js';
import { dateBRT } from '../services/reminderRules.js';
import { enrichAffinity } from './notifBehavior.js';
import { loadDevices, loadNotifSettings, Sender, fcmSender } from './notifDeliver.js';
import { sendQueueItem } from './notifQueue.js';
import { effectiveMode } from '../services/notifAutoModes.js';
import { runHygiene } from './notifHealth.js';
import { AUTO_TYPES } from '../services/notifSettings.js';

const rows = <T,>(s: { docs: { id: string; data: () => any }[] }) => s.docs.map(d => ({ id: d.id, ...(d.data() as object) }) as T);

export const loadSources = async (db: Firestore, now: number): Promise<DetectInput> => {
  const today = dateBRT(now), dayAfter = dateBRT(now, 2), since = dateBRT(now, -FRESH_DAYS);
  const [ev, cp, po, op] = await Promise.all([
    db.collection('events').where('status', '==', 'published').get(),
    db.collection('coupons').where('expiryDate', '>=', today).where('expiryDate', '<', dayAfter).get(),
    db.collection('blog_posts').where('date', '>=', since).get(),
    db.collection('opportunities').where('status', '==', 'published').get(),
  ]);
  return { events: rows<AppEvent>(ev), coupons: rows<Coupon>(cp), posts: rows<BlogPost>(po), opportunities: rows<Opportunity>(op), now };
};

export interface AutoPlan { candidates: Candidate[]; report: SimReport }

/** Candidatos de agora + simulação sobre os aparelhos reais. Somente leitura. */
/** `ignoreQuiet`: ao PROPOR, o silêncio não conta (a aprovação pode ser feita depois); no envio o portão volta a valer. */
export const simulateAuto = async (db: Firestore, now: number = Date.now(), opts: { ignoreQuiet?: boolean } = {}): Promise<AutoPlan> => {
  const candidates = detectCandidates(await loadSources(db, now));
  if (!candidates.length) return { candidates, report: { at: new Date(now).toISOString(), devices: 0, candidates: [], reachedDevices: 0, threshold: 60 } };
  const devices = await enrichAffinity(db, await loadDevices(db), (await loadNotifSettings(db)).behavior, now);
  return { candidates, report: simulate(candidates, devices, now, undefined, opts) };
};


// ───────── Rotina automática em modo REVISAR (Etapa 4) ─────────
// Detecta, simula e coloca na fila como "aguardando". NADA é enviado aqui: quem aprova e envia é o admin (fila),
// e o envio continua passando pelo portão de frequência. Protegida contra execuções simultâneas (trava com validade),
// idempotente (o mesmo assunto no mesmo dia gera sempre o mesmo item) e com registro de cada execução.

export const RUN_LEASE_MS = 10 * 60000;
export type RunStatus = 'ok' | 'pulado' | 'erro';
export interface RunLog {
  id: string; at: string; trigger: 'manual' | 'relogio'; by?: string; status: RunStatus; reason?: string;
  candidates: number; proposed: number; existing: number; invalid: number; expired: number; devices: number; ms: number; error?: string;
  /** Modo automático (só tipos liberados): avisos enviados / que falharam / tipos pedidos mas ainda sem histórico para liberar. */
  autoSent: number; autoFailed: number; autoBlocked: number;
  /** Higiene diária da base (só na primeira rodada do relógio do dia): aparelhos pausados por cansaço e removidos por inatividade. */
  fatigued?: number; cleaned?: number;
}

/** Id do item da fila: o mesmo candidato gera sempre o mesmo id (rodar duas vezes não duplica). */
export const queueIdOf = (candidateId: string) => `auto_${createHash('sha1').update(candidateId).digest('hex').slice(0, 20)}`;

const blank = (id: string, at: string, trigger: RunLog['trigger'], by?: string): RunLog =>
  ({ id, at, trigger, ...(by ? { by } : {}), status: 'ok', candidates: 0, proposed: 0, existing: 0, invalid: 0, expired: 0, devices: 0, ms: 0, autoSent: 0, autoFailed: 0, autoBlocked: 0 });

export const runAuto = async (db: Firestore, o: { trigger: RunLog['trigger']; by?: string; now?: number; send?: Sender }): Promise<RunLog> => {
  const t0 = Date.now();
  const now = o.now ?? t0;
  const at = new Date(now).toISOString();
  const runId = `${at.replace(/[:.]/g, '-')}_${o.trigger}_${randomBytes(3).toString('hex')}`;
  const log = blank(runId, at, o.trigger, o.by);
  const logRef = db.collection('notif_runs').doc(runId);
  const finish = async (patch: Partial<RunLog>) => { Object.assign(log, patch, { ms: Date.now() - t0 }); await logRef.set(log); return log; };

  const settings = await loadNotifSettings(db);
  if (!settings.enabled) return finish({ status: 'pulado', reason: 'geral_desligado' });
  // O relógio só trabalha se a rotina estiver ligada; o admin pode pedir uma rodada manual mesmo assim (ainda só propõe).
  if (o.trigger === 'relogio' && !settings.autoOrganic) return { ...log, status: 'pulado', reason: 'rotina_desligada' };

  const lockRef = db.collection('notif_runs').doc('_lock');
  const got = await db.runTransaction(async (tx) => {
    const s = await tx.get(lockRef);
    if (s.exists && Number((s.data() as any).until) > now) return false;
    tx.set(lockRef, { by: runId, until: now + RUN_LEASE_MS });
    return true;
  });
  if (!got) return finish({ status: 'pulado', reason: 'em_andamento' });

  try {
    // Higiene da base antes de propor: aparelhos cansados já ficam de fora da simulação de hoje. Uma vez por dia; falha aqui não para a rodada.
    if (o.trigger === 'relogio') {
      const h = await runHygiene(db, now).catch((e: any) => { console.error('[auto-run] higiene falhou:', String(e?.message || e).slice(0, 160)); return null; });
      if (h) { log.fatigued = h.fatigued; log.cleaned = h.cleaned; }
    }
    const validCities = REGION_MUNICIPALITIES.map(m => m.id);
    const { candidates, report } = await simulateAuto(db, now, { ignoreQuiet: true });
    log.candidates = candidates.length; log.devices = report.devices;

    // Propostas de dias anteriores que ninguém aprovou: vencem sozinhas (viram "cancelado"), nunca são enviadas.
    const pending = await db.collection('notif_queue').where('status', '==', 'aguardando').get();
    for (const d of pending.docs) {
      const a = (d.data() as any).auto as AutoMeta | undefined;
      if (a && a.expiresAt < now) { await db.collection('notif_queue').doc(d.id).update({ status: 'cancelado', cancelReason: 'proposta vencida' }); log.expired++; }
    }

    for (const sc of report.candidates) {
      if (!sc.proposable) continue;
      const c: Candidate = sc.candidate;
      const id = queueIdOf(c.id);
      const meta: AutoMeta = { candidateId: c.id, detector: c.detector, base: c.base, tags: c.tags, cities: c.cities.slice(0, 7), score: sc.topScore, reach: sc.wouldReach, runId, expiresAt: endOfDayBRT(now) };
      const doc = {
        id, kind: 'organica', status: 'aguardando', ref: `n_${id}`, title: c.title, body: c.body, link: c.link,
        audience: { cities: meta.cities, topic: c.topic }, createdBy: 'automacao', createdAt: at, auto: meta,
      };
      if (validateDraft(doc, validCities).length) { log.invalid++; continue; }
      const ref = db.collection('notif_queue').doc(id);
      const created = await db.runTransaction(async (tx) => {
        if ((await tx.get(ref)).exists) return false;
        tx.set(ref, doc);
        return true;
      });
      if (created) log.proposed++; else log.existing++;
    }

    // Envio automático: só o RELÓGIO envia, só tipos que o admin liberou E que já provaram o caminho no modo revisar.
    // Todo o resto fica "aguardando" para aprovação. O envio passa pelo mesmo caminho da fila (interruptores, portão, nota mínima).
    const all = (await db.collection('notif_queue').where('kind', '==', 'organica').get()).docs.map(d => ({ id: d.id, ...(d.data() as object) }) as any);
    const requested = AUTO_TYPES.filter(t => settings.autoModes[t] === 'automatico');
    const live = requested.filter(t => effectiveMode(settings, all, t) === 'automatico');
    log.autoBlocked = requested.length - live.length;
    if (o.trigger === 'relogio' && live.length) {
      const due = all.filter((i: any) => i.auto && live.includes(i.auto.detector) && ['aguardando', 'aprovado'].includes(i.status) && i.auto.expiresAt >= now)
        .sort((a: any, b: any) => b.auto.base - a.auto.base || String(a.id).localeCompare(String(b.id)));
      for (const it of due) {
        try {
          if (it.status === 'aguardando') {
            await db.collection('notif_queue').doc(it.id).update({ status: 'aprovado', approval: { by: 'automacao', at, note: 'Envio automático liberado para este tipo' } });
          }
          const r = await sendQueueItem(it.id, 'automacao', { db, now, send: o.send ?? fcmSender });
          if (r.sent > 0) log.autoSent++;
        } catch (e: any) {
          log.autoFailed++;
          console.error('[auto-run] envio automático falhou:', it.id, String(e?.message || e).slice(0, 160));
        }
      }
    }
    return await finish({});
  } catch (e: any) {
    console.error('[auto-run] falha:', String(e?.code || ''), String(e?.message || e).slice(0, 300));
    return await finish({ status: 'erro', error: String(e?.message || e).slice(0, 200) }).catch(() => log);
  } finally {
    // Só solta a trava se ainda for a minha (uma execução lenta não derruba a trava de outra).
    await db.runTransaction(async (tx) => {
      const s = await tx.get(lockRef);
      if (s.exists && (s.data() as any).by === runId) tx.set(lockRef, { by: runId, until: 0 });
    }).catch(() => undefined);
  }
};
