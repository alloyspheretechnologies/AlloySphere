'use client';

import { useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import type { PlanCode } from '@/lib/billing/plans';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (event: string, cb: (res: unknown) => void) => void };
  }
}

const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

function loadCheckout(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${CHECKOUT_SRC}"]`);
    const script = existing ?? document.createElement('script');
    script.addEventListener('load', () => resolve(true));
    script.addEventListener('error', () => resolve(false));
    if (!existing) {
      script.src = CHECKOUT_SRC;
      script.async = true;
      document.body.appendChild(script);
    }
  });
}

interface Props {
  planCode: PlanCode;
  referenceId?: string;
  label: string;
  /** When billing is off the button renders as a sign-up link instead. */
  billingEnabled: boolean;
  className?: string;
  style?: CSSProperties;
}

export function CheckoutButton({ planCode, referenceId, label, billingEnabled, className, style }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!billingEnabled) {
    return (
      <a href="/role-selection" className={className} style={style}>
        Start free
      </a>
    );
  }

  async function onClick() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planCode, referenceId }),
      });
      const data = await res.json();
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (!res.ok) {
        setMessage(data?.error?.message ?? 'Could not start the payment.');
        return;
      }
      if (!(await loadCheckout()) || !window.Razorpay) {
        setMessage('Could not load the payment window. Check your connection and try again.');
        return;
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        name: 'AlloySphere',
        description: data.name,
        ...(data.kind === 'order'
          ? { order_id: data.orderId, amount: data.amountPaise, currency: 'INR' }
          : { subscription_id: data.subscriptionId }),
        prefill: data.prefill,
        theme: { color: '#FFC83D' },
        handler: async (response: Record<string, string>) => {
          const verify = await fetch('/api/billing/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(response),
          });
          if (verify.ok) {
            setMessage('Payment received. A receipt is on its way to your email.');
            router.refresh();
          } else {
            const v = await verify.json().catch(() => null);
            setMessage(v?.error ?? 'We could not confirm the payment yet. It will update shortly.');
          }
        },
      });
      rzp.on('payment.failed', () => setMessage('The payment failed. No money was taken; please try again.'));
      rzp.open();
    } catch {
      setMessage('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={onClick} disabled={busy} className={className} style={style}>
        {busy ? 'Opening…' : label}
      </button>
      {message && (
        <p role="status" className="text-xs" style={{ color: 'var(--price-muted)' }}>
          {message}
        </p>
      )}
    </div>
  );
}
