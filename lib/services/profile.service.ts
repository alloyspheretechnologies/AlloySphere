import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { analyticsService } from '@/lib/services/analytics.service';
import { checkUpload, safeFileName, UPLOAD_RULES } from '@/lib/uploads';
import { sanitizeSearchInput } from '@/lib/utils';
import type { Profile, ProfileUpdate } from '@/lib/types';

/** Only paths written by uploadResume are opened, never a link someone typed in. */
export function isResumePath(value: string | null | undefined): value is string {
  return /^[0-9a-f-]{36}\/resume\.pdf$/.test(value ?? '');
}

export const profileService = {
  /**
   * Get the current user's profile
   */
  async getCurrentProfile() {
    const supabase = getSupabaseBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { data: null, error: new Error('Not authenticated') };

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!data && !error) {
      const { data: newProfile, error: insertError } = await supabase
        .from('profiles')
        .insert({
          user_id: user.id,
          name: user.user_metadata?.full_name || user.user_metadata?.name || 'New User',
          avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
          role: 'talent'
        })
        .select()
        .single();
      return { data: newProfile as Profile | null, error: insertError };
    }

    return { data: data as Profile | null, error };
  },

  /**
   * Get a profile by profile ID
   */
  async getProfile(profileId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', profileId)
      .single();

    return { data: data as Profile | null, error };
  },

  /**
   * Get a profile by username
   */
  async getProfileByUsername(username: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('username', username)
      .single();

    return { data: data as Profile | null, error };
  },

  /**
   * Update the current user's profile
   */
  async updateProfile(userId: string, updates: ProfileUpdate) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('user_id', userId)
      .select()
      .single();

    return { data: data as Profile | null, error };
  },

  /**
   * Set the user's role (during onboarding)
   */
  async setRole(userId: string, role: Profile['role']) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('profiles')
      .update({ role })
      .eq('user_id', userId)
      .select()
      .single();

    return { data: data as Profile | null, error };
  },

  /**
   * Mark onboarding as complete
   */
  async completeOnboarding(userId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('profiles')
      .update({ onboarding_complete: true })
      .eq('user_id', userId)
      .select()
      .single();
    if (!error) analyticsService.track('onboarding_completed', { role: data?.role ?? null });

    return { data: data as Profile | null, error };
  },

  /**
   * List profiles with optional filters
   */
  async listProfiles(options?: {
    role?: Profile['role'];
    skills?: string[];
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    const supabase = getSupabaseBrowserClient();
    const page = options?.page ?? 1;
    const pageSize = options?.pageSize ?? 20;
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = supabase
      .from('profiles')
      .select('*', { count: 'exact' });

    if (options?.role) {
      query = query.eq('role', options.role);
    }

    if (options?.skills?.length) {
      query = query.overlaps('skills', options.skills);
    }

    if (options?.search) {
      const q = sanitizeSearchInput(options.search);
      query = query.or(`name.ilike.%${q}%,username.ilike.%${q}%,headline.ilike.%${q}%`);
    }

    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(from, to);

    return {
      data: (data as Profile[]) ?? [],
      count: count ?? 0,
      page,
      pageSize,
      totalPages: Math.ceil((count ?? 0) / pageSize),
      error,
    };
  },

  /**
   * Upload avatar
   */
  async uploadAvatar(userId: string, file: File) {
    // userId is the auth user id: the avatars bucket only accepts writes in
    // the folder named after it.
    const supabase = getSupabaseBrowserClient();
    const problem = checkUpload(file, UPLOAD_RULES.avatar);
    if (problem) return { url: null, error: new Error(problem) };
    const ext = safeFileName(file.name).split('.').pop() || 'jpg';
    const path = `${userId}/avatar.${ext}`;

    const { error } = await supabase.storage
      .from('avatars')
      .upload(path, file, { upsert: true });

    if (error) return { url: null, error };

    const { data: { publicUrl: baseUrl } } = supabase.storage
      .from('avatars')
      .getPublicUrl(path);
    // The file name stays the same on every upload, so add a version to the
    // URL; otherwise browsers and the CDN keep showing the old photo.
    const publicUrl = `${baseUrl}?v=${Date.now()}`;

    // Save the new URL on the profile. Profiles are keyed by `id`, which is
    // not the auth id, so match on `user_id` (matching on `id` updated nothing).
    const { data: updated, error: updateError } = await supabase
      .from('profiles')
      .update({ avatar_url: publicUrl })
      .eq('user_id', userId)
      .select('id');

    if (updateError) return { url: null, error: updateError };
    if (!updated?.length) return { url: null, error: new Error('Could not save your new photo to your profile.') };

    return { url: publicUrl, error: null };
  },

  /** Takes the photo off the profile, then deletes the files. Initials show instead. */
  async removeAvatar(userId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data: updated, error } = await supabase.from('profiles').update({ avatar_url: null }).eq('user_id', userId).select('id');
    if (error || !updated?.length) return { error: error ?? new Error('Could not remove your photo.') };
    const { data: files } = await supabase.storage.from('avatars').list(userId);
    if (files?.length) {
      const { error: left } = await supabase.storage.from('avatars').remove(files.map((f) => `${userId}/${f.name}`));
      if (left) console.error('Old photo file was not deleted:', left);
    }
    return { error: null };
  },

  /**
   * Save the talent's resume. It sits in a private bucket at one fixed path, so
   * a new upload replaces the old one everywhere. Storage only lets the owner,
   * and the hiring team of a startup they applied to, open it.
   */
  async uploadResume(userId: string, file: File) {
    const supabase = getSupabaseBrowserClient();
    const problem = checkUpload(file, UPLOAD_RULES.resume);
    if (problem) return { data: null, error: new Error(problem) };
    const path = `${userId}/resume.pdf`;
    const { error } = await supabase.storage
      .from('profile_documents')
      .upload(path, file, { upsert: true, contentType: file.type });
    if (error) return { data: null, error };
    return this.updateProfile(userId, { resume_url: path });
  },

  async removeResume(userId: string) {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.storage.from('profile_documents').remove([`${userId}/resume.pdf`]);
    if (error) return { data: null, error };
    return this.updateProfile(userId, { resume_url: null });
  },

  /** A link to a resume that works for five minutes. */
  async resumeLink(path: string) {
    if (!isResumePath(path)) return { url: null, error: new Error('This resume is not available.') };
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.storage.from('profile_documents').createSignedUrl(path, 60 * 5);
    return { url: data?.signedUrl ?? null, error };
  },
};
