"use client";

import { ProfileTop, actionButton, quietButton } from "@/components/profile/profile-top";
import { ReportButton } from "@/components/shared/report-button";
import { Icon } from "@/components/ui/icon";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { InvestorPreferencesEditor } from "@/components/investor/investor-preferences-editor";
import { formatMoney } from "@/lib/fundraising";
import { IntroRequestButton } from "@/components/fundraising/intro-request-button";
import { linkHref } from "@/lib/links";

export default function InvestorProfilePage() {
  const params = useParams();
  const id = params.id as string;
  const [profile, setProfile] = useState<any>(null);
  const [investorData, setInvestorData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [myProfileId, setMyProfileId] = useState<string | null>(null);
  const [myRole, setMyRole] = useState<string | null>(null);
  const router = useRouter();

  const loadData = async () => {
    try {
      const { data } = await profileService.getProfile(id);
      if (!data) return;
      setProfile(data);

      const supabase = getSupabaseBrowserClient();
      const { data: invData } = await supabase
        .from('investor_profiles')
        .select('*')
        .eq('user_id', id)
        .maybeSingle();
      
      setInvestorData(invData);

      const { data: myProf } = await profileService.getCurrentProfile();
      if (myProf) {
        setMyProfileId(myProf.id);
        setMyRole(myProf.role);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) loadData();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!profile) {
    return <div className="text-center py-20 text-on-surface-variant">Investor not found</div>;
  }

  return (
    <div className="w-full animate-in fade-in pb-12">
      <Link href="/discover" className="text-sm text-on-surface-variant hover:text-white mb-4 inline-flex items-center gap-1 transition-colors">
        <Icon name="arrow_back" className="text-[16px]" /> Back
      </Link>

      <ProfileTop
        role="investor"
        name={profile.name}
        avatarUrl={profile.avatar_url}
        headline={investorData?.firm_name || "Angel investor"}
        meta={[profile.headline, profile.location].filter(Boolean).join(", ")}
      >
        {myProfileId && myProfileId !== id && (
          <>
            {myRole === "founder" && profile.role === "investor" && (
              <IntroRequestButton investorProfileId={id} investorName={profile.name || "this investor"} className={actionButton} />
            )}
            <button type="button" onClick={() => router.push(`/messages?to=${id}`)} className={quietButton}>
              Message
            </button>
          </>
        )}
        {myProfileId && myProfileId === id && (
          <InvestorPreferencesEditor
            profileId={id}
            initial={investorData}
            onSaved={(prefs) => setInvestorData((prev: any) => ({ ...(prev || {}), ...prefs }))}
          />
        )}
        {myProfileId !== id && <ReportButton kind="profile" id={id} what="this profile" className="inline-flex min-h-11 items-center px-2 text-sm text-on-surface-variant underline-offset-4 hover:text-white hover:underline" />}
      </ProfileTop>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <div className="glass-panel p-6 rounded-2xl border border-white/10">
            <h3 className="font-bold text-white mb-4 text-sm">Criteria</h3>
            <div className="space-y-4 text-sm">
              <div>
                <span className="text-on-surface-variant block mb-1">Ticket size</span>
                <span className="text-white font-bold">
                  {investorData?.check_size_min || investorData?.check_size_max
                    ? `${investorData.check_size_min ? formatMoney(Number(investorData.check_size_min), "USD") : "Any"} to ${investorData.check_size_max ? formatMoney(Number(investorData.check_size_max), "USD") : "any size"}`
                    : "Not listed"}
                </span>
              </div>
              {investorData?.portfolio_count > 0 && (
                <div>
                  <span className="text-on-surface-variant block mb-1">Portfolio</span>
                  <span className="text-white font-bold">
                    {investorData.portfolio_count} {investorData.portfolio_count === 1 ? "startup" : "startups"}
                  </span>
                </div>
              )}
            </div>
          </div>
          
        </div>

        <div className="md:col-span-2 space-y-6">
          <div className="glass-panel p-6 rounded-2xl border border-white/10">
            <h3 className="font-bold text-white mb-4 text-sm">Investment thesis</h3>
            <p className="text-sm text-on-surface-variant leading-relaxed whitespace-pre-wrap">
              {investorData?.investment_thesis || profile.bio || "No investment thesis provided."}
            </p>
          </div>

          {investorData?.preferred_industries && investorData.preferred_industries.length > 0 && (
            <div className="glass-panel p-6 rounded-2xl border border-white/10">
              <h3 className="font-bold text-white mb-4 text-sm">Preferred industries</h3>
              <div className="flex flex-wrap gap-2">
                {investorData.preferred_industries.map((ind: string) => (
                  <span key={ind} className="px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-xs text-on-surface">
                    {ind}
                  </span>
                ))}
              </div>
            </div>
          )}
          
          {investorData?.preferred_stages && investorData.preferred_stages.length > 0 && (
            <div className="glass-panel p-6 rounded-2xl border border-white/10">
              <h3 className="font-bold text-white mb-4 text-sm">Preferred stages</h3>
              <div className="flex flex-wrap gap-2">
                {investorData.preferred_stages.map((stg: string) => (
                  <span key={stg} className="px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-xs text-on-surface first-letter:uppercase">
                    {stg.replace('_', ' ')}
                  </span>
                ))}
              </div>
            </div>
          )}

          {(investorData?.website || profile.linkedin_url) && <div className="glass-panel p-6 rounded-2xl border border-white/10 flex gap-6">
             {investorData?.website && (
                <a href={linkHref(investorData.website)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-white underline underline-offset-4">
                  <Icon name="language" className="text-[18px]" /> Firm Website
                </a>
             )}
             {profile.linkedin_url && (
                <a href={linkHref(profile.linkedin_url)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-white underline underline-offset-4">
                  <Icon name="link" className="text-[18px]" /> LinkedIn
                </a>
             )}
          </div>}
        </div>
      </div>
    </div>
  );
}
