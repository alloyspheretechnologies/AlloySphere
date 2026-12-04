# Google Sign-in Setup

AlloySphere signs users in with Google through Supabase Auth. The flow is:

1. The app calls Supabase, which sends the user to Google.
2. Google returns the user to Supabase at `https://<project-ref>.supabase.co/auth/v1/callback`.
3. Supabase sends the user to the app at `https://alloysphere.online/auth/callback`, which finishes the session.

The Google Client ID and Secret live in Supabase only. They are **not** Vercel environment variables.

## 1. Google Cloud project
Use a Google Cloud project owned by a company account, not a personal one. In [Google Cloud Console](https://console.cloud.google.com/), open **Google Auth Platform** (formerly APIs & Services → OAuth consent screen).

### Branding
- App name: `AlloySphere`
- User support email: `support@alloysphere.online`
- App logo
- Application home page: `https://alloysphere.online`
- Privacy policy and Terms of service links on alloysphere.online (required for verification)
- Authorized domains: `alloysphere.online`, `supabase.co`

### Audience
- User type: **External**
- Publishing status: **In production**. While in Testing, only listed test users can sign in.

### Data access (scopes)
Only `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile`. These are non-sensitive and need no security review.

## 2. OAuth client
**Clients → Create client → Web application**, name `AlloySphere Web`.

Authorized JavaScript origins:
- `https://alloysphere.online`
- `https://www.alloysphere.online`
- `http://localhost:3000`

Authorized redirect URIs:
- `https://<project-ref>.supabase.co/auth/v1/callback`. Copy the exact value from Supabase → Authentication → Sign In / Providers → Google.

## 3. Connect to Supabase
1. Copy the Client ID and Client Secret.
2. Supabase → **Authentication → Sign In / Providers → Google** → enable, paste both, save.
3. Make sure the Site URL and Redirect URLs are set as in `SUPABASE_SETUP.md`.

## 4. Verify branding
Submit the branding for verification so the Google screen shows the AlloySphere name and logo. It needs the privacy policy live and usually takes a few business days.

Optional: Google's screen says "continue to `<project-ref>.supabase.co`". To show your own domain (for example `auth.alloysphere.online`), add a Supabase custom domain (paid add-on) and change the redirect URI above to match.

## 5. Test
In a private window on `https://alloysphere.online`: sign in with a new Google account, pick a role, finish onboarding, sign out and sign in again.
