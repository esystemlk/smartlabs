import { NextRequest } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { applyChargeback } from '@/lib/payhere-chargeback';
import { verifyPayhereSig } from '@/lib/payhere-creds';

// Pinned explicitly: this route needs node crypto (MD5 signature check) and
// firebase-admin, neither of which exist on the edge runtime.
export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const data = Object.fromEntries(formData.entries());
    const { merchant_id, order_id, payhere_amount, payhere_currency, status_code, md5sig, payment_id } = data;

    if (!verifyPayhereSig({ merchant_id, order_id, payhere_amount, payhere_currency, status_code, md5sig })) {
      console.warn(`[mock-notify] MD5 mismatch for order ${order_id}`);
      return new Response('OK', { status: 200 });
    }
    if (!adminDb) return new Response('OK', { status: 200 });

    const ordersSnap = await adminDb
      .collection('payment_orders')
      .where('orderId', '==', String(order_id))
      .where('type', '==', 'mock_credits')
      .limit(1).get();
    if (ordersSnap.empty) { console.warn(`[mock-notify] order ${order_id} not found`); return new Response('OK', { status: 200 }); }

    const orderDoc = ordersSnap.docs[0];
    const orderData = orderDoc.data();
    if (orderData.paymentStatus === 'chargedback') return new Response('OK', { status: 200 });

    // A chargeback arrives after success, so handle it before the success guard.
    if (String(status_code) === '-3') {
      await applyChargeback(orderDoc, String(order_id), 'PTE mock credits', { credits: { mockPaidCredits: orderData.mockCredits } });
      return new Response('OK', { status: 200 });
    }

    if (orderData.paymentStatus === 'success') return new Response('OK', { status: 200 });

    const { userId, mockCredits } = orderData as { userId: string; mockCredits: number };
    const sc = String(status_code);

    // Defence in depth: PayHere already rejects a tampered amount because the
    // checkout hash is generated server-side, but never grant credits for an
    // underpayment if that ever changes. Tolerance covers rounding only.
    const expected = Number(orderData.paymentAmount);
    const paid = Number(payhere_amount);
    if (sc === '2' && Number.isFinite(expected) && Number.isFinite(paid) && paid < expected - 0.5) {
      console.error(
        `[mock-notify] UNDERPAYMENT order=${order_id} expected=${expected} paid=${paid} — not granting credits.`
      );
      await orderDoc.ref.update({
        paymentStatus: 'amount_mismatch',
        amountPaid: paid,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return new Response('OK', { status: 200 });
    }

    if (sc === '2') {
      const userRef = adminDb.collection('users').doc(userId);
      await adminDb.runTransaction(async tx => {
        const fresh = await tx.get(orderDoc.ref);
        if (['success', 'chargedback'].includes(fresh.data()?.paymentStatus)) return; // idempotent
        tx.update(orderDoc.ref, {
          paymentStatus: 'success',
          payherePaymentId: String(payment_id),
          updatedAt: FieldValue.serverTimestamp(),
        });
        tx.update(userRef, { mockPaidCredits: FieldValue.increment(mockCredits) });
      });
      console.log(`[mock-notify] ✅ ${mockCredits} mock credit(s) granted — user=${userId}`);
    } else if (sc === '-1') {
      await orderDoc.ref.update({ paymentStatus: 'cancelled', updatedAt: FieldValue.serverTimestamp() });
    } else if (sc === '-2') {
      await orderDoc.ref.update({ paymentStatus: 'failed', updatedAt: FieldValue.serverTimestamp() });
    }
    return new Response('OK', { status: 200 });
  } catch (error) {
    console.error('[mock-notify] error:', error);
    return new Response('OK', { status: 200 });
  }
}
