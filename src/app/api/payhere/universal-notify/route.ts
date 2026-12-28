import { NextRequest } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { applyChargeback } from '@/lib/payhere-chargeback';
import { verifyPayhereSig } from '@/lib/payhere-creds';

// Needs node crypto (MD5 signature) + firebase-admin — not available on edge.
export const runtime = 'nodejs';

/**
 * PayHere webhook for UNIVERSAL AI credits. Grants `universalPaidCredits` (usable
 * by every AI-scored part), or a 40-day `universalMonthlyExpiry` for the
 * Unlimited package.
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const data = Object.fromEntries(formData.entries());
    const { merchant_id, order_id, payhere_amount, payhere_currency, status_code, md5sig, payment_id } = data;

    if (!verifyPayhereSig({ merchant_id, order_id, payhere_amount, payhere_currency, status_code, md5sig })) {
      console.warn(`[universal-notify] MD5 mismatch for order ${order_id}`);
      return new Response('OK', { status: 200 });
    }
    if (!adminDb) return new Response('OK', { status: 200 });

    const ordersSnap = await adminDb
      .collection('payment_orders')
      .where('orderId', '==', String(order_id))
      .where('type', '==', 'universal_credits')
      .limit(1).get();
    if (ordersSnap.empty) { console.warn(`[universal-notify] order ${order_id} not found`); return new Response('OK', { status: 200 }); }

    const orderDoc = ordersSnap.docs[0];
    const orderData = orderDoc.data();
    if (orderData.paymentStatus === 'chargedback') return new Response('OK', { status: 200 });

    // A chargeback arrives after success, so handle it before the success guard.
    if (String(status_code) === '-3') {
      await applyChargeback(orderDoc, String(order_id), 'universal credits', orderData.packageId === 'universal_unlimited' ? { monthly: { field: 'universalMonthlyExpiry', days: 40 } } : { credits: { universalPaidCredits: orderData.scoringCredits } });
      return new Response('OK', { status: 200 });
    }

    if (orderData.paymentStatus === 'success') return new Response('OK', { status: 200 });

    const { userId, packageId, scoringCredits } = orderData as {
      userId: string; packageId: string; scoringCredits: number;
    };
    const sc = String(status_code);

    if (sc === '2') {
      const userRef = adminDb.collection('users').doc(userId);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const userUpdates: Record<string, any> = {};
      if (packageId === 'universal_unlimited') {
        const expiry = new Date();
        expiry.setDate(expiry.getDate() + 40);
        userUpdates.universalMonthlyExpiry = expiry;
      } else {
        userUpdates.universalPaidCredits = FieldValue.increment(scoringCredits);
      }
      await adminDb.runTransaction(async tx => {
        const fresh = await tx.get(orderDoc.ref);
        if (['success', 'chargedback'].includes(fresh.data()?.paymentStatus)) return;
        tx.update(orderDoc.ref, { paymentStatus: 'success', payherePaymentId: String(payment_id), updatedAt: FieldValue.serverTimestamp() });
        tx.update(userRef, userUpdates);
      });
      console.log(`[universal-notify] ✅ universal credits granted — user=${userId} pkg=${packageId}`);
    } else if (sc === '-1') {
      await orderDoc.ref.update({ paymentStatus: 'cancelled', updatedAt: FieldValue.serverTimestamp() });
    } else if (sc === '-2') {
      await orderDoc.ref.update({ paymentStatus: 'failed', updatedAt: FieldValue.serverTimestamp() });
    }
    return new Response('OK', { status: 200 });
  } catch (error) {
    console.error('[universal-notify] error:', error);
    return new Response('OK', { status: 200 });
  }
}
