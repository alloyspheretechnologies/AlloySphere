"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { toast } from "@/components/shared/toast";

export default function PublicProfilePage() {
  const params = useParams();
  const id = params.id as string;
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [connectLoading, setConnectLoading] = useState(false);
  const [myProfileId, setMyProfileId] = useState<string | null>(null);
  const router = useRouter();

  const loadData = async () => {
    try {
      const { data } = await profileService.getProfile(id);
      if (!data) return;
      setProfile(data);

      const supabase = getSupabaseBrowserClient();
      const [{ count: fCount }, { count: flCount }] = await Promise.all([
        supabase.from('connections').select('*', { count: 'exact', head: true }).eq('user_b_id', id),
        supabase.from('connections').select('*', { count: 'exact', head: true }).eq('user_a_id', id)
      ]);
      setFollowers(fCount || 0);
      setFollowing(flCount || 0);

      // Check if current user has a connection request with this profile
      const { data: myProf } = await profileService.getCurrentProfile();
      if (myProf) {
        setMyProfileId(myProf.id);
        const { data: existing } = await supabase
          .from('connection_requests')
          .select('id')
          .or(`and(from_user_id.eq.${myProf.id},to_user_id.eq.${id}),and(from_user_id.eq.${id},to_user_id.eq.${myProf.id})`)
          .maybeSingle();
        if (existing) setIsConnected(true);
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
    return <div className="text-center py-20 text-on-surface-variant">Profile not found</div>;
  }

  return (
    <div className="w-full max-w-[800px] mx-auto animate-in fade-in pb-12">
      <Link href="/discover" className="text-sm text-on-surface-variant hover:text-white mb-4 inline-flex items-center gap-1 transition-colors">
        <span className="material-symbols-outlined text-[16px]">arrow_back</span> Back
      </Link>

      <div className="glass-panel p-8 rounded-2xl border border-white/10 relative overflow-hidden mb-6">
        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-white/10 to-transparent" />
        
        <div className="relative z-10 flex flex-col md:flex-row gap-6 items-start md:items-end">
          {profile.avatar_url ? (
            <OptimizedImage src={profile.avatar_url} alt={`${profile.name || "User"} avatar`} width={96} height={96} className="w-24 h-24 rounded-2xl object-cover border-4 border-surface-container" />
          ) : (
            <div className="w-24 h-24 rounded-2xl bg-white/5 border-4 border-surface-container flex items-center justify-center text-4xl font-bold text-white shadow-lg">
              {profile.name?.charAt(0)}
            </div>
          )}
          
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-white">{profile.name}</h1>
            <p className="text-sm text-primary uppercase font-bold tracking-wider">{profile.role}</p>
            <p className="text-on-surface-variant mt-1">{profile.headline || 'No headline provided'}</p>
          </div>
          
          <div className="flex gap-3 mt-4 md:mt-0">
            <button
              disabled={connectLoading || isConnected}
              onClick={async () => {
                if (!myProfileId || isConnected) return;
                setConnectLoading(true);
                try {
                  const supabase = getSupabaseBrowserClient();
                  const { error } = await supabase.from('connection_requests').insert({
                    from_user_id: myProfileId,
                    to_user_id: id,
                    status: 'pending',
                  });
                  if (error) {
                    toast.error("Unable to send connection request.");
                  } else {
                    setIsConnected(true);
                    toast.success("Connection request sent.");
                  }
                } catch (e) {
                  console.error(e);
                  toast.error("Failed to send connection request.");
                } finally { setConnectLoading(false); }
              }}
              className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                isConnected ? 'bg-white/10 text-white/70 cursor-default' : 'bg-primary text-on-primary hover:bg-primary/90'
              }`}>
              <span className="material-symbols-outlined text-[18px]">{isConnected ? 'check' : 'person_add'}</span>
              {isConnected ? 'Connected' : connectLoading ? 'Sending...' : 'Connect'}
            </button>
            <button
              onClick={async () => {
                if (!myProfileId) return;
                const supabase = getSupabaseBrowserClient();
                // Check for existing conversation
                const { data: existing } = await supabase.rpc('find_or_create_dm', {
                  p_user_a: myProfileId,
                  p_user_b: id,
                });
                if (existing) {
                  router.push(`/messages/${existing}`);
                } else {
                  // Fallback: create conversation
                  const { data: conv } = await supabase
                    .from('conversations')
                    .insert({ created_by: myProfileId, type: 'direct' })
                    .select('id')
                    .single();
                  if (conv) {
                    await supabase.from('conversation_participants').insert([
                      { conversation_id: conv.id, user_id: myProfileId },
                      { conversation_id: conv.id, user_id: id },
                    ]);
                    router.push(`/messages/${conv.id}`);
                  }
                }
              }}
              className="px-4 py-2 bg-white/5 text-white rounded-xl text-sm font-semibold border border-white/10 hover:bg-white/10 transition-colors">
              Message
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <div className="glass-panel p-6 rounded-2xl border border-white/10">
            <h3 className="font-bold text-white mb-4 text-sm uppercase tracking-wider">Stats</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Followers</span>
                <span className="text-white font-bold">{followers}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Following</span>
                <span className="text-white font-bold">{following}</span>
              </div>
            </div>
          </div>
          
          {profile.location && (
            <div className="glass-panel p-6 rounded-2xl border border-white/10">
              <h3 className="font-bold text-white mb-2 text-sm uppercase tracking-wider">Location</h3>
              <p className="text-on-surface flex items-center gap-2 text-sm">
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant">location_on</span>
                {profile.location}
              </p>
            </div>
          )}
        </div>

        <div className="md:col-span-2 space-y-6">
          <div className="glass-panel p-6 rounded-2xl border border-white/10">
            <h3 className="font-bold text-white mb-4 text-sm uppercase tracking-wider">About</h3>
            <p className="text-sm text-on-surface-variant leading-relaxed whitespace-pre-wrap">
              {profile.bio || "This user hasn't added a bio yet."}
            </p>
          </div>

          {profile.skills && profile.skills.length > 0 && (
            <div className="glass-panel p-6 rounded-2xl border border-white/10">
              <h3 className="font-bold text-white mb-4 text-sm uppercase tracking-wider">Skills</h3>
              <div className="flex flex-wrap gap-2">
                {profile.skills.map((skill: string) => (
                  <span key={skill} className="px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-xs text-on-surface">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="glass-panel p-6 rounded-2xl border border-white/10 flex gap-4">
             {profile.portfolio_url && (
                <a href={profile.portfolio_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-primary hover:underline">
                  <span className="material-symbols-outlined text-[18px]">language</span> Portfolio
                </a>
             )}
             {profile.linkedin_url && (
                <a href={profile.linkedin_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-primary hover:underline">
                  <span className="material-symbols-outlined text-[18px]">link</span> LinkedIn
                </a>
             )}
             {profile.github_url && (
                <a href={profile.github_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-primary hover:underline">
                  <span className="material-symbols-outlined text-[18px]">code</span> GitHub
                </a>
             )}
          </div>
        </div>
      </div>
    </div>
  );
}
