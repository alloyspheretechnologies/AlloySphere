import type { Metadata } from 'next';
import { COMPANY } from '@/lib/company';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { NOINDEX_ROBOTS } from '@/lib/seo/config';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { applyUnsubscribe, parseScope, parseUnsubscribeParams, scopeLabel } from '@/lib/email/unsubscribe';

export const metadata: Metadata = {
  title: 'Email preferences',
  description: 'Unsubscribe from AlloySphere emails.',
  robots: NOINDEX_ROBOTS,
};

async function unsubscribe(formData: FormData) {
  'use server';
  // The random per-user token is the credential; no sign-in needed.
  const params = parseUnsubscribeParams(formData.get('token'), formData.get('c'));
  if (!params) redirect('/unsubscribe?status=invalid');
  let ok = false;
  try {
    const admin = await createSupabaseAdminClient();
    ok = await applyUnsubscribe(admin, params.token, params.scope);
  } catch (err) {
    console.error('[unsubscribe] failed:', err);
  }
  redirect(`/unsubscribe?status=${ok ? 'done' : 'invalid'}&c=${params.scope}`);
}

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; c?: string; status?: string }>;
}) {
  const sp = await searchParams;
  const parsed = parseUnsubscribeParams(sp.token, sp.c);
  const scope = parseScope(sp.c);

  let title: string;
  let body: React.ReactNode;

  if (sp.status === 'done') {
    title = 'You are unsubscribed';
    body = (
      <p>
        You will no longer get {scopeLabel(scope)}. You can turn emails back on at any time in{' '}
        <Link href="/settings?section=notifications" className="underline">your settings</Link>.
      </p>
    );
  } else if (sp.status === 'invalid' || !parsed) {
    title = 'This link is not valid';
    body = (
      <p>
        The unsubscribe link is incomplete or has expired. Sign in and change your email choices in{' '}
        <Link href="/settings?section=notifications" className="underline">settings</Link>, or write to us at{' '}
        <a href={`mailto:${COMPANY.supportEmail}`} className="underline">{COMPANY.supportEmail}</a>.
      </p>
    );
  } else {
    title = 'Unsubscribe from emails';
    body = (
      <>
        <p>Stop getting {scopeLabel(parsed.scope)} from AlloySphere?</p>
        <form action={unsubscribe} className="mt-6 flex flex-wrap gap-3">
          <input type="hidden" name="token" value={parsed.token} />
          <input type="hidden" name="c" value={parsed.scope} />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary text-on-primary hover:bg-primary/90 transition-colors"
          >
            Unsubscribe
          </button>
          <Link
            href="/settings?section=notifications"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-white/15 text-white hover:bg-white/5 transition-colors"
          >
            Choose which emails instead
          </Link>
        </form>
      </>
    );
  }

  return (
    <main className="min-h-[60vh] flex items-center justify-center px-4 py-24">
      <div className="glass-panel w-full max-w-lg rounded-2xl border border-white/10 p-6 sm:p-8 text-on-surface-variant space-y-3">
        <h1 className="text-2xl font-bold text-white">{title}</h1>
        {body}
      </div>
    </main>
  );
}
