'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Mail, Lock, ArrowRight, ShieldCheck, Clock, MapPin } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { BrandLogo } from '@/components/AppShell';
import { ThemeToggleButton } from '@/components/ThemeProvider';
import { Button } from '@/components/ui/Button';
import { Input, Label, FieldError } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { getFriendlyAuthError, validateEmail } from '@/lib/utils';

export default function LoginPage() {
  const router = useRouter();
  const { authUser, configured } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPwd, setShowPwd] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const [forgotOpen, setForgotOpen] = React.useState(false);
  const [resetEmail, setResetEmail] = React.useState('');
  const [resetSending, setResetSending] = React.useState(false);

  React.useEffect(() => {
    if (authUser) router.replace('/profile');
  }, [authUser, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!validateEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const { error: authErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authErr) throw authErr;
      toast('Welcome back!', 'success');
      router.replace('/profile');
    } catch (err) {
      setError(getFriendlyAuthError(err instanceof Error ? err.message : 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    try {
      const { error: authErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/profile` },
      });
      if (authErr) throw authErr;
    } catch (err) {
      setError(getFriendlyAuthError(err instanceof Error ? err.message : 'Google login failed'));
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateEmail(resetEmail)) {
      toast('Enter a valid email address', 'error');
      return;
    }
    setResetSending(true);
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setResetSending(false);
    if (resetErr) {
      toast(getFriendlyAuthError(resetErr.message), 'error');
    } else {
      toast('Password reset link sent! Check your inbox.', 'success');
      setForgotOpen(false);
      setResetEmail('');
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[var(--g-bg)] text-[var(--g-text)] lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="hidden flex-col justify-between border-r-2 border-[#FACC15] bg-[#0A0A0A] p-12 text-white lg:col-span-5 lg:flex">
        <Link href="/">
          <BrandLogo inverted size="lg" />
        </Link>

        <div>
          <span className="inline-block rounded-full border border-[#FACC15] px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#FACC15]">
            Customers &amp; Salons
          </span>
          <h1 className="mt-5 font-display text-4xl font-bold leading-tight">
            One account for <span className="text-[#FACC15]">bookings</span> and your <span className="text-[#FACC15]">salon studio.</span>
          </h1>
          <div className="mt-8 space-y-4 text-sm text-neutral-300">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A] shadow-[2px_2px_0px_#FFFFFF]">
                <Clock className="h-4 w-4" />
              </span>
              Real-time barber slots with conflict prevention
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A] shadow-[2px_2px_0px_#FFFFFF]">
                <MapPin className="h-4 w-4" />
              </span>
              Interactive GPS salon discovery map
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A] shadow-[2px_2px_0px_#FFFFFF]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              Secured by Supabase Auth &amp; Row Level Security
            </div>
          </div>
        </div>

        <p className="text-xs text-neutral-500">© {new Date().getFullYear()} Gloomi. Precision salon booking.</p>
      </div>

      {/* Right Login Card */}
      <div className="relative flex items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="absolute right-4 top-4 hidden lg:block">
          <ThemeToggleButton surface />
        </div>

        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <Link href="/">
              <BrandLogo />
            </Link>
            <div className="flex items-center gap-2">
              <ThemeToggleButton surface />
              <Link href="/" className="text-xs font-bold text-[var(--g-text)] underline decoration-[#FACC15] decoration-2 underline-offset-2">
                Explore
              </Link>
            </div>
          </div>

          <div className="g-card-lg rounded-3xl p-6 sm:p-8">
            <h2 className="font-display text-2xl font-bold text-[var(--g-text)]">Sign in</h2>
            <p className="mt-1 text-sm text-[var(--g-text-muted)]">
              Access your bookings or manage your salon dashboard.
            </p>

            {error && (
              <div className="mt-4 rounded-xl border-[1.5px] border-[var(--g-danger-border)] bg-[var(--g-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--g-danger-text)]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <Label htmlFor="login-email" required>Email Address</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--g-text-muted)]" />
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password" required className="mb-1.5">Password</Label>
                  <button
                    type="button"
                    onClick={() => setForgotOpen(true)}
                    className="mb-1.5 text-xs font-bold text-[var(--g-text)] underline decoration-[#FACC15] decoration-2 underline-offset-2 hover:opacity-80 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--g-text-muted)]" />
                  <Input
                    id="login-password"
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--g-text-muted)] hover:text-[var(--g-text)] cursor-pointer"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" variant="primary" size="lg" fullWidth loading={loading} disabled={!configured}>
                Sign In
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="my-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-[var(--g-text-muted)]">
              <div className="h-px flex-1 bg-[var(--g-divider)]" />
              or continue with
              <div className="h-px flex-1 bg-[var(--g-divider)]" />
            </div>

            <Button type="button" variant="outline" fullWidth onClick={handleGoogle} disabled={!configured}>
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.7-5.5 3.7-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.2 14.6 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12S6.6 21.7 12 21.7c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.2H12z" />
              </svg>
              Continue with Google
            </Button>

            <div className="mt-6 text-center text-sm text-[var(--g-text-muted)]">
              New to Gloomi?{' '}
              <Link href="/register" className="font-bold text-[var(--g-text)] underline decoration-[#FACC15] decoration-2 underline-offset-2">
                Create account
              </Link>
              <span className="mx-2 text-[var(--g-text-muted)]">·</span>
              <Link href="/register?type=merchant" className="font-bold text-[var(--g-text)] underline decoration-[#FACC15] decoration-2 underline-offset-2">
                Register salon
              </Link>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset your password"
        subtitle="We'll email you a secure password reset link."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleReset} className="space-y-4">
          <div>
            <Label htmlFor="reset-email" required>Account Email</Label>
            <Input
              id="reset-email"
              type="email"
              placeholder="you@example.com"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
            />
            <FieldError message={resetEmail && !validateEmail(resetEmail) ? 'Enter a valid email' : null} />
          </div>
          <Button type="submit" variant="primary" fullWidth loading={resetSending}>
            Send Reset Link
          </Button>
        </form>
      </Modal>
    </div>
  );
}
