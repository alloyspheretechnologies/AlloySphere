import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getAdminContext } from '@/lib/security/auth';
import { ReviewActions } from '@/components/admin/review-actions';
import { NOINDEX_ROBOTS } from '@/lib/seo/config';
import { AdminApproveButton } from '@/components/admin/admin-approve-button';
import { ProductUpdateComposer } from '@/components/admin/product-update-composer';

export const metadata: Metadata = {
  title: 'Admin Operations',
  description: 'Manage closed beta waitlist and platform feedback on AlloySphere.',
  robots: NOINDEX_ROBOTS,
};

export default async function AdminDashboardPage() {
  const ctx = await getAdminContext();
  if (!ctx) redirect('/home');

  // Admins listed in ADMIN_EMAILS have no 'admin' database role, so read
  // with the service role after the check above.
  const supabase = await createSupabaseAdminClient();

  const [{ data: cohortApps }, { data: verifications }] = await Promise.all([
    supabase
      .from('cohort_applications')
      .select('id, status, why_now, biggest_gap, created_at, cohort:cohorts(name), startup:startups(name, slug, stage, industry), applicant:profiles!cohort_applications_applicant_id_fkey(name)')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('startup_verifications')
      .select('startup_id, status, dpiit_number, company_website, founder_linkedin, note, submitted_at, startup:startups(name, slug)')
      .order('submitted_at', { ascending: false })
      .limit(100),
  ]);

  // Fetch Metrics
  const [{ count: usersCount }, { count: startupsCount }, { count: investorsCount }, { count: talentCount }] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('startups').select('*', { count: 'exact', head: true }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'investor'),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'talent'),
  ]);

  // Fetch Waitlist
  const { data: waitlist } = await supabase
    .from('waitlist')
    .select('*')
    .order('created_at', { ascending: false });

  // Fetch Feedback
  const { data: feedback } = await supabase
    .from('platform_feedback')
    .select('*')
    .order('created_at', { ascending: false });

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">Admin Operations</h1>
        <p className="text-on-surface-variant text-sm sm:text-base">Manage the Closed Beta lifecycle.</p>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Users', value: usersCount || 0, icon: 'group' },
          { label: 'Startups', value: startupsCount || 0, icon: 'rocket_launch' },
          { label: 'Investors', value: investorsCount || 0, icon: 'account_balance' },
          { label: 'Talent', value: talentCount || 0, icon: 'psychology' },
        ].map((metric) => (
          <div key={metric.label} className="bg-surface border border-white/5 p-6 rounded-2xl flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-on-surface-variant mb-1">{metric.label}</p>
              <h2 className="text-3xl font-bold text-white">{metric.value}</h2>
            </div>
            <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center text-white/50">
              <span aria-hidden="true" className="material-symbols-outlined text-2xl">{metric.icon}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Cohort applications */}
      <div className="bg-surface border border-white/5 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-white/5">
          <h2 className="text-xl font-bold text-white">Cohort applications</h2>
          <p className="text-sm text-on-surface-variant mt-1">Accepting a startup adds the cohort badge to its profile and emails the founder.</p>
        </div>
        <div className="divide-y divide-white/5">
          {(cohortApps ?? []).length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-on-surface-variant">No applications yet.</p>
          ) : (
            (cohortApps ?? []).map((a: any) => (
              <div key={a.id} className="p-6 flex flex-col lg:flex-row gap-4 lg:items-start lg:justify-between">
                <div className="space-y-1 text-sm text-on-surface-variant max-w-2xl">
                  <p className="text-white font-semibold">
                    <Link href={`/startup/${a.startup?.slug}`} className="hover:underline">{a.startup?.name}</Link>
                    <span className="ml-2 text-xs font-normal text-on-surface-variant">{a.startup?.stage} · {a.startup?.industry} · {a.cohort?.name}</span>
                  </p>
                  <p>Founder: {a.applicant?.name ?? 'Unknown'} · {new Date(a.created_at).toLocaleDateString('en-IN')}</p>
                  <p className="text-white/90">Why now: {a.why_now}</p>
                  {a.biggest_gap && <p>Biggest gap: {a.biggest_gap}</p>}
                  <p className="text-xs uppercase tracking-wider">Status: {a.status}</p>
                </div>
                <ReviewActions kind="cohort" id={a.id} />
              </div>
            ))
          )}
        </div>
      </div>

      {/* Verifications */}
      <div className="bg-surface border border-white/5 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-white/5">
          <h2 className="text-xl font-bold text-white">Startup verification</h2>
          <p className="text-sm text-on-surface-variant mt-1">Check the website and LinkedIn are real, and look up the DPIIT number on startupindia.gov.in before verifying.</p>
        </div>
        <div className="divide-y divide-white/5">
          {(verifications ?? []).length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-on-surface-variant">No verification requests.</p>
          ) : (
            (verifications ?? []).map((v: any) => (
              <div key={v.startup_id} className="p-6 flex flex-col lg:flex-row gap-4 lg:items-start lg:justify-between">
                <div className="space-y-1 text-sm text-on-surface-variant max-w-2xl break-words">
                  <p className="text-white font-semibold">
                    <Link href={`/startup/${v.startup?.slug}`} className="hover:underline">{v.startup?.name}</Link>
                  </p>
                  {v.company_website && <p>Website: <a className="underline" href={v.company_website} target="_blank" rel="noopener noreferrer nofollow">{v.company_website}</a></p>}
                  {v.founder_linkedin && <p>LinkedIn: <a className="underline" href={v.founder_linkedin} target="_blank" rel="noopener noreferrer nofollow">{v.founder_linkedin}</a></p>}
                  {v.dpiit_number && <p>DPIIT: {v.dpiit_number}</p>}
                  {v.note && <p>Note: {v.note}</p>}
                  <p className="text-xs uppercase tracking-wider">Status: {v.status}</p>
                </div>
                <ReviewActions kind="verification" id={v.startup_id} hasDpiit={!!v.dpiit_number} />
              </div>
            ))
          )}
        </div>
      </div>

      {/* Beta Waitlist */}
      <div className="bg-surface border border-white/5 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-white/5">
          <h2 className="text-xl font-bold text-white">Beta Waitlist</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm text-on-surface-variant">
            <thead className="bg-white/5 text-xs uppercase font-semibold">
              <tr>
                <th className="px-6 py-4">Email</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {waitlist?.length === 0 ? (
                <tr><td colSpan={4} className="px-6 py-8 text-center">No pending applications.</td></tr>
              ) : (
                waitlist?.map((req: any) => (
                  <tr key={req.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-6 py-4 font-medium text-white">
                      <a href={`mailto:${req.email}`} className="hover:underline">
                        {req.email}
                      </a>
                    </td>
                    <td className="px-6 py-4 capitalize">{req.role}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${req.status === 'pending' ? 'bg-yellow-500/10 text-yellow-500' : 'bg-emerald-500/10 text-emerald-500'}`}>
                        {req.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {req.status === 'pending' && (
                        <AdminApproveButton waitlistId={req.id} email={req.email} />
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Platform Feedback */}
      <div className="bg-surface border border-white/5 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-white/5">
          <h2 className="text-xl font-bold text-white">Platform Feedback</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm text-on-surface-variant">
            <thead className="bg-white/5 text-xs uppercase font-semibold">
              <tr>
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4">Message</th>
                <th className="px-6 py-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {feedback?.length === 0 ? (
                <tr><td colSpan={3} className="px-6 py-8 text-center">No feedback yet.</td></tr>
              ) : (
                feedback?.map((fb: any) => (
                  <tr key={fb.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-6 py-4 capitalize font-medium text-white">{fb.type.replace('_', ' ')}</td>
                    <td className="px-6 py-4 max-w-md truncate">{fb.message}</td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/10 text-white/70">
                        {fb.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product update email */}
      <div className="glass-panel rounded-2xl border border-white/10 p-6 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-white">Product update email</h2>
          <p className="text-sm text-on-surface-variant mt-1">
            Tell users what is new. Goes only to people who have product updates switched on, with an unsubscribe link in every email.
          </p>
        </div>
        <ProductUpdateComposer />
      </div>
    </div>
  );
}
