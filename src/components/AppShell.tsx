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

export function BrandLogo({ size = 'md' }: { inverted?: boolean; size?: 'sm' | 'md' | 'lg' }) {
  const iconBox =
    size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-10 w-10 rounded-xl';
  const iconCls = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';
  const textCls = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <span
        className={cn(
          'flex items-center justify-center shrink-0 bg-[#F5C400] text-[#0B0B0C]',
          iconBox
        )}
      >
        <Scissors className={iconCls} strokeWidth={2.4} />
      </span>
      <span className={cn('font-display font-extrabold tracking-tight leading-none text-[#F5C400]', textCls)}>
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
  const isAuthPage =
    pathname === '/login' || pathname === '/register' || pathname === '/reset-password';
  const partner = isMerchant(appUser);

  if (isAuthPage) {
    return (
      <div className="min-h-screen bg-[#0B0B0C] text-white">
        {!configured && <SetupBanner />}
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0B0C] text-white">
      {!configured && <SetupBanner />}

      {/* Sticky Top Header (30% surface #16161A + #27272A border) */}
      <header className="sticky top-0 z-40 border-b border-[#27272A] bg-[#0B0B0C]/90 text-white backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: Yellow Icon + Stacked Brand & Current City Selector */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <Link
              href="/"
              aria-label="Gloomi Home"
              className="gloomi-interactive flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5C400] text-[#0B0B0C] hover:shadow-[0_0_20px_rgba(245,196,0,0.3)]"
            >
              <Scissors className="h-5 w-5" strokeWidth={2.4} />
            </Link>

            <div className="min-w-0">
              <Link
                href="/"
                className="block font-display text-base font-extrabold leading-tight tracking-tight text-[#F5C400] sm:text-lg"
              >
                Gloomi
              </Link>
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                aria-label="Change current city or location"
                title={location.label || 'Select your city'}
                className="gloomi-interactive mt-0.5 flex max-w-[180px] items-center gap-1 text-left text-xs font-medium text-[#9CA3AF] hover:text-white sm:max-w-[240px] cursor-pointer"
              >
                {locating ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#F5C400]" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F5C400]" />
                )}
                <span className="truncate">
                  {location.label || location.city || (locating ? 'Locating…' : 'Select City')}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
              </button>
            </div>
          </div>

          {/* Center: Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-2" aria-label="Primary navigation">
            {navLinks.map(({ href, label, icon: Icon }) => {
              const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    'gloomi-interactive inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold',
                    active
                      ? 'border-[#F5C400] bg-[#F5C400] text-[#0B0B0C] font-bold shadow-[0_0_20px_rgba(245,196,0,0.22)]'
                      : 'border-transparent text-[#9CA3AF] hover:border-[#27272A] hover:bg-[#16161A] hover:text-white'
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
                  className="gloomi-interactive hidden sm:inline-flex items-center gap-2 rounded-xl border border-[#F5C400]/50 bg-[#16161A] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#F5C400] hover:bg-[#F5C400] hover:text-[#0B0B0C]"
                >
                  <Store className="h-3.5 w-3.5" />
                  List Salon
                </Link>
                <Link
                  href="/login"
                  className="gloomi-interactive inline-flex items-center gap-2 rounded-xl bg-[#F5C400] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-[#0B0B0C] hover:bg-[#E0B200] hover:shadow-[0_0_20px_rgba(245,196,0,0.28)]"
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
                    className="gloomi-interactive hidden sm:inline-flex items-center gap-2 rounded-xl border border-[#F5C400]/55 bg-[#16161A] px-4 py-2 text-xs font-bold text-[#F5C400] hover:bg-[#F5C400] hover:text-[#0B0B0C]"
                  >
                    <Store className="h-3.5 w-3.5" />
                    Register Salon
                  </Link>
                ) : (
                  <Link
                    href="/profile?tab=salon"
                    className="gloomi-interactive hidden sm:inline-flex items-center gap-2 rounded-xl bg-[#F5C400] px-4 py-2 text-xs font-bold text-[#0B0B0C] hover:bg-[#E0B200]"
                  >
                    <Store className="h-3.5 w-3.5" />
                    Salon Studio
                  </Link>
                )}
                <Link
                  href="/profile"
                  className="gloomi-interactive flex h-10 w-10 items-center justify-center rounded-xl border border-[#F5C400]/75 bg-[#16161A] text-sm font-extrabold text-[#F5C400] hover:bg-[#F5C400] hover:text-[#0B0B0C] hover:shadow-[0_0_18px_rgba(245,196,0,0.25)]"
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
      <main className="flex-1 pb-24 md:pb-12">{children}</main>

      {/* Desktop Footer */}
      <footer className="hidden md:block border-t border-[#27272A] bg-[#0B0B0C] text-[#9CA3AF]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs">
          <div className="flex items-center gap-4">
            <BrandLogo size="sm" />
            <span className="text-[#27272A]">|</span>
            <span>Precision salon discovery &amp; instant booking.</span>
          </div>
          <div className="flex items-center gap-6 font-semibold">
            <Link href="/" className="gloomi-interactive hover:text-[#F5C400]">Discover</Link>
            <Link href="/search" className="gloomi-interactive hover:text-[#F5C400]">Nearby Map</Link>
            <Link href="/bookings" className="gloomi-interactive hover:text-[#F5C400]">Bookings</Link>
            <Link href="/merchant/register" className="gloomi-interactive text-[#F5C400] hover:underline">
              Partner With Us
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#27272A] bg-[#16161A]/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid grid-cols-4 gap-2 px-2 pt-2 pb-1">
          {navLinks.map(({ href, label, shortLabel, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'gloomi-interactive flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px]',
                  active
                    ? 'bg-[#F5C400] font-bold text-[#0B0B0C] shadow-[0_0_20px_rgba(245,196,0,0.22)]'
                    : 'font-semibold text-[#9CA3AF] hover:text-white'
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
    <div className="border-b border-[#27272A] bg-[#F5C400] px-4 py-2 text-center text-xs font-bold text-[#0B0B0C]">
      <span className="inline-flex flex-wrap items-center justify-center gap-2">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        Connect Supabase: add{' '}
        <code className="rounded bg-[#0B0B0C] px-2 py-0.5 text-[#F5C400]">NEXT_PUBLIC_SUPABASE_URL</code>{' '}
        &amp;{' '}
        <code className="rounded bg-[#0B0B0C] px-2 py-0.5 text-[#F5C400]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{' '}
        in <code className="underline">.env.local</code> and run{' '}
        <code className="underline">supabase/schema.sql</code>.
      </span>
    </div>
  );
}
