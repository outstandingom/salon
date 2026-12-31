'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Scissors,
  Compass,
  MapPin,
  CalendarCheck,
  User,
  Store,
  LogIn,
  AlertTriangle,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import { useAuth } from './AuthProvider';
import { useLocation } from './LocationProvider';
import { cn, isMerchant } from '@/lib/utils';

export function BrandLogo({ inverted = false, size = 'md' }: { inverted?: boolean; size?: 'sm' | 'md' | 'lg' }) {
  const iconBox = size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-11 w-11 rounded-2xl' : 'h-10 w-10 rounded-xl';
  const iconCls = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';
  const textCls = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={cn(
          'flex items-center justify-center border-[1.5px] shrink-0',
          iconBox,
          inverted
            ? 'bg-[#FACC15] border-[#FACC15] text-[#0A0A0A]'
            : 'bg-[#0A0A0A] border-[#FACC15] text-[#FACC15]'
        )}
      >
        <Scissors className={iconCls} strokeWidth={2.4} />
      </span>
      <span className={cn('font-display font-bold tracking-tight leading-none', textCls, inverted ? 'text-[#FACC15]' : 'text-[#0A0A0A]')}>
        Gloomi
      </span>
    </span>
  );
}

const navLinks = [
  { href: '/', label: 'Discover', icon: Compass },
  { href: '/search', label: 'Nearby Map', shortLabel: 'Map', icon: MapPin },
  { href: '/bookings', label: 'Bookings', icon: CalendarCheck },
  { href: '/profile', label: 'Profile', icon: User },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { appUser, authUser, configured, loading } = useAuth();
  const { location, locating, setLocationModalOpen } = useLocation();
  const isAuthPage = pathname === '/login' || pathname === '/register' || pathname === '/reset-password';
  const isDarkCanvas = pathname === '/' || pathname.startsWith('/bookings');
  const partner = isMerchant(appUser);

  if (isAuthPage) {
    return (
      <div className="min-h-screen bg-[#F7F7F5]">
        {!configured && <SetupBanner />}
        {children}
      </div>
    );
  }

  return (
    <div className={cn('flex min-h-screen flex-col', isDarkCanvas ? 'bg-[#0A0A0A] text-white' : 'bg-[#F7F7F5]')}>
      {!configured && <SetupBanner />}

      {/* Sticky Top Header (exact mockup left brand + stacked location + right gold avatar tile) */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0A0A]/95 text-white backdrop-blur-md">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Yellow Icon + Stacked Brand & Location */}
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              aria-label="Gloomi Home"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FACC15] text-[#0A0A0A] transition hover:bg-[#EAB308]"
            >
              <Scissors className="h-5 w-5" strokeWidth={2.4} />
            </Link>

            <div className="min-w-0">
              <Link
                href="/"
                className="block font-display text-[17px] font-bold leading-tight tracking-tight text-[#FACC15]"
              >
                Gloomi
              </Link>
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                aria-label="Change current city or location"
                title={location.label || 'Select your city'}
                className="mt-0.5 flex max-w-[195px] items-center gap-1 text-left text-xs font-medium text-neutral-300 transition hover:text-white sm:max-w-[240px] cursor-pointer"
              >
                {locating ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#FACC15]" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FACC15]" />
                )}
                <span className="truncate">
                  {location.label || location.city || (locating ? 'Locating…' : 'Select City')}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
              </button>
            </div>
          </div>

          {/* Center: Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1.5" aria-label="Primary navigation">
            {navLinks.map(({ href, label, icon: Icon }) => {
              const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all',
                    active
                      ? 'bg-[#FACC15] text-[#0A0A0A]'
                      : 'text-neutral-200 hover:bg-white/10 hover:text-[#FACC15]'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Area */}
          <div className="flex shrink-0 items-center gap-2">
            {!loading && !authUser && (
              <>
                <Link
                  href="/register?type=merchant"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#FACC15]/50 px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#FACC15] transition hover:bg-[#FACC15] hover:text-[#0A0A0A]"
                >
                  <Store className="h-3.5 w-3.5" />
                  List Salon
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FACC15] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#0A0A0A] transition hover:bg-[#EAB308]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Login
                </Link>
              </>
            )}

            {!loading && authUser && (
              <div className="flex items-center gap-2">
                {!partner ? (
                  <Link
                    href="/merchant/register"
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#FACC15]/60 px-3 py-2 text-xs font-bold text-[#FACC15] transition hover:bg-[#FACC15] hover:text-[#0A0A0A]"
                  >
                    <Store className="h-3.5 w-3.5" />
                    Register Salon
                  </Link>
                ) : (
                  <Link
                    href="/profile?tab=salon"
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#FACC15] px-3 py-2 text-xs font-bold text-[#0A0A0A] transition hover:bg-[#EAB308]"
                  >
                    <Store className="h-3.5 w-3.5" />
                    Salon Studio
                  </Link>
                )}
                <Link
                  href="/profile"
                  className="flex h-11 w-11 items-center justify-center rounded-2xl border-[1.5px] border-[#FACC15]/80 bg-[#141414] text-base font-bold text-[#FACC15] transition hover:bg-[#FACC15] hover:text-[#0A0A0A]"
                  title={appUser?.full_name || authUser.email || 'Account'}
                >
                  {(appUser?.full_name || authUser.email || 'U').charAt(0).toUpperCase()}
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-28 md:pb-10">{children}</main>

      {/* Desktop Footer */}
      <footer className="hidden md:block border-t border-white/10 bg-[#0A0A0A] text-neutral-300">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs">
          <div className="flex items-center gap-3">
            <BrandLogo inverted size="sm" />
            <span className="text-neutral-600">|</span>
            <span>Precision salon discovery &amp; instant booking.</span>
          </div>
          <div className="flex items-center gap-5 font-semibold">
            <Link href="/" className="hover:text-[#FACC15]">Discover</Link>
            <Link href="/search" className="hover:text-[#FACC15]">Nearby Map</Link>
            <Link href="/bookings" className="hover:text-[#FACC15]">Bookings</Link>
            <Link href="/merchant/register" className="text-[#FACC15] hover:underline">Partner With Us</Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (matches mockup rounded yellow active pill) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0E0E0E]/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid grid-cols-4 gap-1 px-2.5 pt-2 pb-1">
          {navLinks.map(({ href, label, shortLabel, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 rounded-2xl py-2.5 text-[11px] transition',
                  active
                    ? 'bg-[#FACC15] font-bold text-[#0A0A0A]'
                    : 'font-semibold text-neutral-400 hover:text-white'
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                <span>{shortLabel ?? label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function SetupBanner() {
  return (
    <div className="border-b border-[#0A0A0A] bg-[#FACC15] px-4 py-2 text-center text-xs font-bold text-[#0A0A0A]">
      <span className="inline-flex items-center gap-1.5">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        Connect Supabase: add <code className="rounded bg-[#0A0A0A] px-1.5 py-0.5 text-[#FACC15]">NEXT_PUBLIC_SUPABASE_URL</code> &amp;{' '}
        <code className="rounded bg-[#0A0A0A] px-1.5 py-0.5 text-[#FACC15]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{' '}
        <code className="underline">.env.local</code> and run <code className="underline">supabase/schema.sql</code>.
      </span>
    </div>
  );
}
