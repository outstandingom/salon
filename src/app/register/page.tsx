'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { User, Store, Eye, EyeOff, ArrowRight, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { BrandLogo } from '@/components/AppShell';
import { Button } from '@/components/ui/Button';
import { Input, Label, FieldError } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import {
  cn,
  getFriendlyAuthError,
  passwordStrength,
  validateEmail,
  validateIndianPhone,
} from '@/lib/utils';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { configured, refreshProfile } = useAuth();
  const { toast } = useToast();

  const initialType = searchParams.get('type') === 'merchant' ? 'merchant' : 'customer';
  const [accountType, setAccountType] = React.useState<'customer' | 'merchant'>(initialType);
  const [fullName, setFullName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [terms, setTerms] = React.useState(false);
  const [showPwd, setShowPwd] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [needsVerify, setNeedsVerify] = React.useState(false);

  const strength = passwordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (fullName.trim().length < 2) return setFormError('Please enter your full name (at least 2 characters).');
    if (!validateIndianPhone(phone)) return setFormError('Please enter a valid 10-digit Indian mobile number starting with 6–9.');
    if (!validateEmail(email)) return setFormError('Please enter a valid email address.');
    if (password.length < 8) return setFormError('Password must be at least 8 characters long.');
    if (password !== confirmPassword) return setFormError('Passwords do not match.');
    if (!terms) return setFormError('Please accept the Terms & Conditions to continue.');

    setLoading(true);
    try {
      const role = accountType === 'merchant' ? 'partner' : 'customer';
      const { data: authData, error: authErr } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/${accountType === 'merchant' ? 'merchant/register' : 'profile'}`,
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            role,
            account_type: accountType,
          },
        },
      });
      if (authErr) throw authErr;

      // If Supabase returned an active session (email confirmation disabled), ensure public.users exists and route cleanly
      if (authData.session && authData.user) {
        await supabase.from('users').upsert(
          {
            auth_uid: authData.user.id,
            full_name: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            role,
            account_type: accountType,
          },
          { onConflict: 'auth_uid' }
        );
        await refreshProfile();
        if (accountType === 'merchant') {
          toast('Account created! Now complete your salon profile.', 'success');
          router.replace('/merchant/register');
        } else {
          toast('Account created successfully!', 'success');
          router.replace('/');
        }
      } else {
        setNeedsVerify(true);
        toast('Account created! Check your email to verify your address.', 'success');
      }
    } catch (err) {
      setFormError(getFriendlyAuthError(err instanceof Error ? err.message : 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  if (needsVerify) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-[#27272A] bg-[#16161A] p-8 text-center shadow-[0_16px_48px_rgba(0,0,0,0.45)]">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F5C400] bg-[#F5C400]">
            <CheckCircle2 className="h-7 w-7 text-[#0B0B0C]" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">Verify your email</h2>
          <p className="mt-2 text-sm text-[#9CA3AF]">
            We sent a confirmation link to <strong className="text-white">{email}</strong>. Once verified, sign in to{' '}
            {accountType === 'merchant' ? 'finish registering your salon.' : 'start booking salons.'}
          </p>
          <div className="mt-6">
            <Link href="/login">
              <Button variant="primary" fullWidth>
                Go to Login
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/">
          <BrandLogo />
        </Link>
        <Link href="/login" className="text-xs font-bold underline decoration-[#F5C400] decoration-2 underline-offset-2">
          Already have an account?
        </Link>
      </div>

      <div className="rounded-3xl border border-[#27272A] bg-[#16161A] p-6 shadow-[0_16px_48px_rgba(0,0,0,0.45)] sm:p-8">
        <h1 className="font-display text-2xl font-bold text-white">Create your account</h1>
        <p className="mt-1 text-sm text-[#9CA3AF]">
          Register as a customer to book salons, or as a salon owner to list your studio.
        </p>

        {/* Role Switcher */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-[#27272A] bg-[#0B0B0C] p-1.5">
          <button
            type="button"
            onClick={() => setAccountType('customer')}
            className={cn(
              'gloomi-interactive flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer',
              accountType === 'customer'
                ? 'bg-[#F5C400] text-[#0B0B0C] border border-[#F5C400] shadow-[0_0_16px_rgba(245,196,0,0.2)]'
                : 'text-[#9CA3AF] hover:text-white'
            )}
          >
            <User className="h-4 w-4" />
            Customer
          </button>
          <button
            type="button"
            onClick={() => setAccountType('merchant')}
            className={cn(
              'gloomi-interactive flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer',
              accountType === 'merchant'
                ? 'bg-[#16161A] text-[#F5C400] border border-[#F5C400]/60 shadow-[0_0_16px_rgba(245,196,0,0.22)]'
                : 'text-[#9CA3AF] hover:text-white'
            )}
          >
            <Store className="h-4 w-4" />
            Salon / Merchant
          </button>
        </div>

        {formError && (
          <div className="mt-4 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/15 px-3.5 py-2.5 text-xs font-semibold text-[#FCA5A5]">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="reg-name" required>
                {accountType === 'merchant' ? 'Owner Full Name' : 'Full Name'}
              </Label>
              <Input
                id="reg-name"
                placeholder="e.g. Rohan Sharma"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="reg-phone" required>Mobile Number</Label>
              <Input
                id="reg-phone"
                type="tel"
                maxLength={10}
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              />
              <FieldError
                message={phone && !validateIndianPhone(phone) ? '10 digits starting with 6–9' : null}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="reg-email" required>Email Address</Label>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="reg-password" required>Password</Label>
              <div className="relative">
                <Input
                  id="reg-password"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Min 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] cursor-pointer"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {password && (
                <div className="mt-2">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#27272A]">
                    <div className={cn('h-full transition-all', strength.color)} style={{ width: `${strength.score}%` }} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                    Strength: {strength.label}
                  </span>
                </div>
              )}
            </div>

            <div>
              <Label htmlFor="reg-confirm" required>Confirm Password</Label>
              <Input
                id="reg-confirm"
                type={showPwd ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              <FieldError
                message={confirmPassword && confirmPassword !== password ? 'Passwords do not match' : null}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#27272A] bg-[#0B0B0C] p-3 text-xs text-[#D1D5DB]">
            <input
              type="checkbox"
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#F5C400]"
            />
            <span>
              I agree to the <strong>Terms of Service</strong> and <strong>Privacy Policy</strong> for Gloomi.
            </span>
          </label>

          <Button
            type="submit"
            variant={accountType === 'merchant' ? 'dark' : 'primary'}
            size="lg"
            fullWidth
            loading={loading}
            disabled={!configured}
          >
            {accountType === 'merchant' ? 'Create Account & Setup Salon' : 'Create Customer Account'}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-[#0B0B0C]" />}>
      <RegisterForm />
    </React.Suspense>
  );
}
