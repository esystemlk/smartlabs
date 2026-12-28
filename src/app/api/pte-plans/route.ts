import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { payhereCreds } from '@/lib/payhere-creds';
import { AI_CREDIT_PACKAGES, PTE_PLANS, payReturn } from '@/lib/pte-plans';
import { MOCK_PACKAGES } from '@/lib/mock-packages';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const md5 = (data: string) => createHash('md5').update(data).digest('hex').toUpperCase();

async function signedIn(request: NextRequest) {
  const header = request.headers.get('Authorization');
  if (!header?.startsWith('Bearer ') || !adminAuth) return null;
  return adminAuth.verifyIdToken(header.slice(7)).catch(() => null);
}

/** The first-purchase price is for students who have never paid for anything with this account. */
async function isFirstPurchase(uid: string) {
  const paid = await adminDb!.collection('payment_orders').where('userId', '==', uid).where('paymentStatus', 'in', ['success', 'chargedback']).limit(1).get();
  return paid.empty;
}

/** Prices for the credits pages of smartlabs.lk and PTE Studio. */
export async function GET(request: NextRequest) {
  try {
    const who = await signedIn(request);
    return NextResponse.json({
      plans: PTE_PLANS,
      ai: AI_CREDIT_PACKAGES.map(p => ({ id: p.id, label: p.label, usd: p.priceUSD })),
      mocks: MOCK_PACKAGES.map(p => ({ id: p.id, label: p.label, usd: p.price })),
      firstOffer: !who || !adminDb ? true : await isFirstPurchase(who.uid),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[pte-plans] prices', error);
    return NextResponse.json({ error: 'Could not load the packages.' }, { status: 500 });
  }
}

/** Creates a pending order and returns the signed PayHere checkout fields. */
export async function POST(request: NextRequest) {
  try {
    if (!adminAuth || !adminDb) return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    const who = await signedIn(request);
    if (!who) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 });
    const { planId, site } = await request.json().catch(() => ({}));
    const plan = PTE_PLANS.find(p => p.id === planId);
    if (!plan) return NextResponse.json({ error: 'Invalid package' }, { status: 400 });

    const { merchantId, merchantSecret, direct } = payhereCreds(site);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (!merchantId || !merchantSecret || !appUrl) return NextResponse.json({ error: 'Payment not configured' }, { status: 500 });

    const user = (await adminDb.collection('users').doc(who.uid).get()).data() ?? {};
    const name = String(user.displayName || user.name || 'Student').trim().split(/\s+/);
    const firstOffer = !!plan.firstUsd && await isFirstPurchase(who.uid);
    const usd = firstOffer ? plan.firstUsd! : plan.usd;
    const orderId = `pteplan_${who.uid.slice(0, 8)}_${Date.now()}`, amount = usd.toFixed(2), currency = 'USD';

    await adminDb.collection('payment_orders').add({
      orderId, userId: who.uid, type: 'pte_plan', packageId: plan.id, packageName: plan.name,
      paymentAmount: usd, listPrice: plan.usd, firstOffer, currency, paymentStatus: 'pending', createdAt: new Date(),
    });
    return NextResponse.json({
      orderId, direct: !!direct,
      params: {
        merchant_id: merchantId,
        return_url: `${payReturn(site, appUrl)}?payment=success`,
        cancel_url: `${payReturn(site, appUrl)}?payment=cancelled`,
        notify_url: `${appUrl}/api/payhere/pte-plan-notify`,
        order_id: orderId, items: `SmartLabs PTE ${plan.name}`, amount, currency,
        first_name: name[0] || 'Student', last_name: name.slice(1).join(' ') || '-',
        email: String(user.email || who.email || 'noreply@smartlabs.lk'), phone: '0000000000',
        address: 'N/A', city: 'Colombo', country: 'Sri Lanka',
        hash: md5(`${merchantId}${orderId}${amount}${currency}${md5(merchantSecret)}`),
      },
    });
  } catch (error) {
    console.error('[pte-plans] create payment', error);
    return NextResponse.json({ error: 'Could not start the payment. Please try again.' }, { status: 500 });
  }
}
