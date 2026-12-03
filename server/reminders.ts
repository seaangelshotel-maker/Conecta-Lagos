/**
 * Rotina diária (Vercel Cron, 08h de Brasília): lembretes pessoais de evento e cupom.
 * Cada pessoa recebe no máximo 1 por dia. Push só vai para aparelhos com o tema "lembretes" e passa pelo portão único
 * (services/notifGate); a cópia no sininho vale para todos. Falha em um usuário não para os outros.
 */
import type { Firestore } from 'firebase-admin/firestore';
import { addPersonalToInbox } from './inbox.js';
import { buildReminders, dateBRT, EventReminderDoc, RedemptionDoc } from '../services/reminderRules.js';
import { deliver, Sender, fcmSender } from './notifDeliver.js';
import { DeviceInfo, subjectFromLink } from '../services/notifGate.js';

export const runReminders = async (db: Firestore, now: number = Date.now(), send: Sender = fcmSender) => {
  const today = dateBRT(now), tomorrow = dateBRT(now, 1), dayAfter = dateBRT(now, 2);
  const [evSnap, rdSnap] = await Promise.all([
    db.collection('event_reminders').where('date', '==', today).get(),
    db.collection('redemptions').where('expiryDate', '>=', today).where('expiryDate', '<', dayAfter).get(),
  ]);
  const events = evSnap.docs.map(d => ({ id: d.id, ...(d.data() as any) } as EventReminderDoc));
  const redemptions = rdSnap.docs.map(d => ({ id: d.id, ...(d.data() as any) } as RedemptionDoc));
  const list = buildReminders({ today, tomorrow, events, redemptions });

  let pushed = 0, inboxed = 0, failed = 0;
  for (const r of list) {
    try {
      const at = new Date(now).toISOString();
      await addPersonalToInbox(db, r.uid, { id: r.id, title: r.title, body: r.body, link: r.link, at, kind: r.kind }); inboxed++;
      // Lembrete é aviso ESSENCIAL: passa pelo portão único (teto de 2/dia por aparelho, silêncio, sem repetir).
      // A chave é o id do lembrete: rodar a rotina de novo no mesmo dia não reenvia ao mesmo aparelho.
      const tk = await db.collection('push_tokens').where('uid', '==', r.uid).get();
      const devices = tk.docs.map(d => ({ id: d.id, ...(d.data() as object) }) as DeviceInfo);
      if (devices.length) {
        const res = await deliver(db, { cls: 'essencial', kind: 'lembrete', key: r.id, subject: subjectFromLink(r.link), title: r.title, topic: 'lembretes' },
          { title: r.title, body: r.body, link: r.link }, devices, now, send);
        pushed += res.sent;
      }
      await Promise.all(r.eventDocIds.map(id => db.collection('event_reminders').doc(id).set({ sentOn: today }, { merge: true })));
    } catch (e: any) { failed++; console.error('[reminders] falha:', r.uid.slice(0, 6), String(e?.message || e).slice(0, 160)); }
  }
  return { today, candidates: list.length, inboxed, pushed, failed };
};
