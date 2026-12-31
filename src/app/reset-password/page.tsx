'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { BrandLogo } from '@/components/AppShell';
import { ThemeToggleButton } from '@/components/ThemeProvider';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { getFriendlyAuthError } from '@/lib/utils';

export default function ResetPasswordPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [password, setPassword] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return toast('Password must be at least 8 characters', 'error');
    if (password !== confirm) return toast('Passwords do not match', 'error');

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      toast(getFriendlyAuthError(error.message), 'error');
    } else {
      toast('Password updated! You can now continue.', 'success');
      router.replace('/profile');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--g-bg)] px-4 py-10">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <Link href="/">
          <BrandLogo />
        </Link>
        <ThemeToggleButton surface />
      </div>
      <div className="g-card-lg w-full max-w-md rounded-3xl p-8">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border-[1.5px] border-[#0A0A0A] bg-[#FACC15] shadow-[2px_2px_0px_var(--g-shadow-primary-btn)]">
          <KeyRound className="h-5 w-5 text-[#0A0A0A]" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[var(--g-text)]">Set a new password</h1>
        <p className="mt-1 text-sm text-[var(--g-text-muted)]">Choose a strong password for your Gloomi account.</p>

        <form onSubmit={handleUpdate} className="mt-5 space-y-4">
          <div>
            <Label htmlFor="np-1" required>New Password</Label>
            <Input
              id="np-1"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 characters"
            />
          </div>
          <div>
            <Label htmlFor="np-2" required>Confirm New Password</Label>
            <Input
              id="np-2"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Re-enter password"
            />
          </div>
          <Button type="submit" variant="primary" fullWidth loading={loading}>
            Update Password
          </Button>
        </form>
      </div>
    </div>
  );
}
