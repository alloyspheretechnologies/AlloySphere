# AlloySphere

AlloySphere is a Startup Operating System that enables founders, talent, and investors to discover opportunities, form teams, execute projects, track startup growth, and collaborate within a unified platform.

## Documentation Overview

This repository is fully prepared for local development and production deployment. Please refer to the following documentation files for specific workflows:

1. **[PROJECT_SETUP.md](./PROJECT_SETUP.md)**: Instructions for checking out the codebase, installing dependencies, and running the local development server.
2. **[ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md)**: A complete map of all required and optional environment variables.
3. **[SUPABASE_SETUP.md](./SUPABASE_SETUP.md)**: Guide to provisioning and configuring the Supabase database, storage, and authentication.
4. **[GOOGLE_AUTH_SETUP.md](./GOOGLE_AUTH_SETUP.md)**: Instructions for configuring Google Cloud Console OAuth credentials.
5. **[DEPLOYMENT.md](./DEPLOYMENT.md)**: Step-by-step guide to deploying AlloySphere to Vercel.

## Core Stack

- **Framework**: Next.js 16 (App Router) with React 19. Request handling lives in `proxy.ts`, which replaces `middleware.ts` in Next.js 16.
- **Styling**: Tailwind CSS 4
- **Database & Auth**: Supabase (PostgreSQL, Auth, Storage, Edge Functions)
- **Monitoring & Analytics**: Sentry, PostHog
- **Email**: Resend
- **Deployment**: Vercel

## Quick Start

Requires Node.js 20.9 or newer (the minimum for Next.js 16).

```bash
npm ci                 # install exactly what package-lock.json pins
# create .env.local with the variables listed in ENVIRONMENT_VARIABLES.md
npm run dev            # http://localhost:3000
```

Useful scripts:

| Command | What it does |
| --- | --- |
| `npm run build` | Production build |
| `npm test` | Jest unit and system tests |
| `npm run lint` | ESLint (errors fail; existing `any` usage and fetch-in-effect patterns are warnings for now) |
| `npx playwright test` | End-to-end tests in `e2e/` |
| `npm run seo:validate` | Checks SEO metadata |

## Key Features

- **Founder Workflows**: Roadmap execution, Team management, Workspace organization.
- **Talent Discovery**: Startup discovery, job board, application pipeline.
- **Investor Tracking**: Deal flow, startup velocity monitoring, public roadmaps.
- **Community Feed**: Media-rich startup updates, announcements, and document sharing.
