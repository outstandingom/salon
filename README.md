# SevaOnTime — Salon Booking & Studio (React · Next.js · TypeScript · Node.js)

A clean **yellow & black** responsive web & mobile-ready salon booking platform converted from [`outstandingom/not.github.io`](https://github.com/outstandingom/not.github.io) to **Next.js (App Router) + React 19 + TypeScript + Node.js API Routes + Tailwind CSS v4 + Supabase**, ready for one-click **Vercel** deployment.

## Features

- **Precision Yellow & Black UI**: Modular components (`Button`, `Card`, `Badge`, `Input`, `Modal`/`Drawer`, `Toast`, `EmptyState`, `Skeleton`), bold contrast headers, and a fixed mobile bottom tab bar + PWA manifest.
- **User & Salon Auth**: Register as either a **Customer** or **Salon / Merchant** right from `/register`, sign in via email/password or Google OAuth, and reset passwords cleanly.
- **Discover Salons (`/`)**: Search by name/city/area, filter by **Open Now** or **Top Rated 4.5+**, inspect full service menus, and launch the 4-step booking drawer.
- **Nearby Map (`/search`)**: Live **Leaflet / OpenStreetMap** map with GPS detection, Haversine distance sorting, custom yellow/black scissor markers, and instant booking popups.
- **4-Step Booking Flow**: Pick barber -> select up to 10 services -> choose conflict-free 30-min time slot -> pay 20% UPI token & submit UTR. Bookings are validated **server-side** in `/api/bookings`.
- **Bookings Hub (`/bookings`)**: Dual **Customer** & **Salon Owner** views with `Upcoming`, `Completed`, `Cancelled`, and `All` tabs + status updates.
- **Salon Onboarding (`/merchant/register`)**: Details, GPS capture, hours, initial services menu, and UPI payout ID.
- **Profile & Salon Studio (`/profile`)**: Manage services (add/delete), barbers (add/pause/delete), and account password.

## 1. Supabase SQL Setup

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**.
3. Copy and paste the full contents of [`supabase/schema.sql`](./supabase/schema.sql) and click **Run**.
4. In **Authentication → URL Configuration**:
   - **Site URL**: `https://your-app.vercel.app` (or `http://localhost:3000` for local dev)
   - **Redirect URLs**:
     - `http://localhost:3000/**`
     - `https://your-app.vercel.app/**`
5. *(Optional)* For instant testing without email verification, toggle OFF **Confirm email** under **Authentication → Providers → Email**.

## 2. Environment Variables

Copy `.env.example` to `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_PLATFORM_UPI_ID=sevaontime@upi
NEXT_PUBLIC_MERCHANT_REG_FEE=199
```

## 3. Run Locally

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`.

## 4. Deploy to Vercel

1. Push `sevaontime-app` to a GitHub repository.
2. Import the repository on [vercel.com/new](https://vercel.com/new).
3. Vercel auto-detects **Next.js** (using `vercel.json`).
4. Add the environment variables from `.env.example` in **Project Settings → Environment Variables**.
5. Click **Deploy**!
