import { NextRequest } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { applyChargeback } from '@/lib/payhere-chargeback';
import { verifyPayhereSig } from '@/lib/payhere-creds';
import { PTE_PLANS, planGrant } from '@/lib/pte-plans';

export const runtime = 'nodejs';

const OK = () => new Response('OK', { status: 200 });
const ms = (v: unknown): number => (typeof v === 'number' ? v : (v as { toMillis?: () => number } | null)?.toMillis?.() ?? 0);

/** PayHere webhook for PTE packages: extends the unlimited plan(s) and adds the included mock credits. */
export async function POST(request: NextRequest) {
  try {
    const d = Object.fromEntries((await request.formData()).entries()) as Record<string, string>;
    if (!verifyPayhereSig(d as unknown as Parameters<typeof verifyPayhereSig>[0])) { console.warn(`[pte-plan-notify] bad signature for ${d.order_id}`); return OK(); }
    if (!adminDb) return new Response('Server not ready', { status: 500 });
    const db = adminDb, orders = db.collection('payment_orders');

    const found = await orders.where('orderId', '==', String(d.order_id)).where('type', '==', 'pte_plan').limit(1).get();
    if (found.empty) { console.warn(`[pte-plan-notify] unknown order ${d.order_id}`); return OK(); }
    const orderDoc = found.docs[0], order = orderDoc.data(), plan = PTE_PLANS.find(p => p.id === order.packageId), status = String(d.status_code);

    if (status === '-3') {
      const days = Number(order.grantedDays) || 0;
      await applyChargeback(orderDoc, String(d.order_id), `PTE package ${order.packageName}`, {
        credits: { mockPaidCredits: Number(order.grantedMocks) || 0 },
        planDays: { universalMonthlyExpiry: days, ...(order.grantedMockPlan ? { mockMonthlyExpiry: days } : {}) },
      });
      return OK();
    }
    if (status === '2') {
      const paid = Number(d.payhere_amount);
      if (!plan || d.payhere_currency !== 'USD' || !(paid >= Number(order.paymentAmount) - 0.01)) {
        console.error(`[pte-plan-notify] amount mismatch ${d.order_id}: ${d.payhere_amount} ${d.payhere_currency}`);
        if (order.paymentStatus === 'pending') await orderDoc.ref.update({ paymentStatus: 'amount_mismatch', amountPaid: paid || 0, updatedAt: FieldValue.serverTimestamp() });
        return OK();
      }
      const userRef = db.collection('users').doc(String(order.userId));
      await db.runTransaction(async tx => {
        const fresh = (await tx.get(orderDoc.ref)).data();
        if (['success', 'chargedback'].includes(fresh?.paymentStatus)) return;
        const user = (await tx.get(userRef)).data() ?? {};
        // The discount works once, even when two discounted checkouts were opened before paying.
        const usedBefore = order.firstOffer && (await tx.get(orders.where('userId', '==', order.userId).where('paymentStatus', '==', 'success'))).docs.some(o => o.data().firstOffer);
        const grant = planGrant(plan, Date.now(), { ai: ms(user.universalMonthlyExpiry), mock: ms(user.mockMonthlyExpiry) }, usedBefore ? Number(order.paymentAmount) / plan.usd : 1);
        tx.update(userRef, {
          universalMonthlyExpiry: grant.aiUntil,
          ...(grant.mockUntil ? { mockMonthlyExpiry: grant.mockUntil } : {}),
          ...(grant.mocks ? { mockPaidCredits: FieldValue.increment(grant.mocks) } : {}),
        });
        tx.update(orderDoc.ref, {
          paymentStatus: 'success', payherePaymentId: String(d.payment_id ?? ''), updatedAt: FieldValue.serverTimestamp(),
          grantedDays: grant.days, grantedMocks: grant.mocks, grantedMockPlan: !!grant.mockUntil,
        });
      });
      console.log(`[pte-plan-notify] ${order.packageId} given to ${order.userId}`);
    } else if ((status === '-1' || status === '-2') && order.paymentStatus === 'pending') {
      await orderDoc.ref.update({ paymentStatus: status === '-1' ? 'cancelled' : 'failed', updatedAt: FieldValue.serverTimestamp() });
    }
    return OK();
  } catch (error) {
    // Not a 200, so PayHere's record shows the failure and the order stays pending.
    console.error('[pte-plan-notify]', error);
    return new Response('Error', { status: 500 });
  }
}
