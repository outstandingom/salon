'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  User,
  Store,
  Settings,
  LogOut,
  Plus,
  Trash2,
  Star,
  KeyRound,
  Scissors,
  Users,
  CalendarCheck,
} from 'lucide-react';
import type { Barber, SalonService } from '@/types/database';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { Card, CardBody, Badge, EmptyState } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { cn, DEFAULT_BARBER_IMAGE, DEFAULT_SALON_IMAGE, formatINR, formatTime, isMerchant } from '@/lib/utils';

type ProfileTab = 'profile' | 'salon' | 'settings';

function ProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { authUser, appUser, ownerSalon, loading, signOut } = useAuth();
  const { toast } = useToast();

  const partner = isMerchant(appUser);
  const initialTab = searchParams.get('tab') === 'salon' && partner ? 'salon' : 'profile';
  const [tab, setTab] = React.useState<ProfileTab>(initialTab);

  const [services, setServices] = React.useState<SalonService[]>([]);
  const [barbers, setBarbers] = React.useState<Barber[]>([]);

  // Service form
  const [svcName, setSvcName] = React.useState('');
  const [svcPrice, setSvcPrice] = React.useState('');
  const [svcTime, setSvcTime] = React.useState('30');
  const [addingSvc, setAddingSvc] = React.useState(false);

  // Barber form
  const [bName, setBName] = React.useState('');
  const [bExp, setBExp] = React.useState('');
  const [bSpec, setBSpec] = React.useState('');
  const [bRating, setBRating] = React.useState('4.5');
  const [bImg, setBImg] = React.useState('');
  const [addingBarber, setAddingBarber] = React.useState(false);

  // Password form
  const [newPwd, setNewPwd] = React.useState('');
  const [updatingPwd, setUpdatingPwd] = React.useState(false);

  const loadStudio = React.useCallback(async () => {
    if (!ownerSalon) return;
    const [sRes, bRes] = await Promise.all([
      supabase.from('salon_services').select('*').eq('salon_id', ownerSalon.id).order('service_name'),
      supabase.from('barbers').select('*').eq('salon_id', ownerSalon.id).order('name'),
    ]);
    setServices((sRes.data as SalonService[]) ?? []);
    setBarbers((bRes.data as Barber[]) ?? []);
  }, [ownerSalon]);

  React.useEffect(() => {
    if (partner && ownerSalon) loadStudio();
  }, [partner, ownerSalon, loadStudio]);

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerSalon) return;
    const price = Number(svcPrice);
    const time = Number(svcTime);
    if (!svcName.trim() || price <= 0 || time < 5 || time > 480) {
      return toast('Enter valid service name, price, and duration (5–480 mins)', 'error');
    }
    setAddingSvc(true);
    const { data, error } = await supabase
      .from('salon_services')
      .insert({
        salon_id: ownerSalon.id,
        service_name: svcName.trim(),
        price,
        estimated_time_minutes: time,
      })
      .select('*')
      .single();
    setAddingSvc(false);
    if (error) return toast(error.message, 'error');
    if (data) {
      setServices((prev) =>
        [...prev, data as SalonService].sort((a, b) => a.service_name.localeCompare(b.service_name))
      );
    }
    setSvcName('');
    setSvcPrice('');
    setSvcTime('30');
    toast('Service added!', 'success');
  };

  const handleDeleteService = async (id: string) => {
    const { error } = await supabase.from('salon_services').delete().eq('id', id);
    if (error) return toast(error.message, 'error');
    setServices((prev) => prev.filter((s) => s.id !== id));
    toast('Service removed', 'info');
  };

  const handleAddBarber = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerSalon) return;
    const exp = Number(bExp);
    const rating = Number(bRating);
    if (!bName.trim() || Number.isNaN(exp) || exp < 0 || rating < 0 || rating > 5) {
      return toast('Enter valid barber name, experience, and rating (0–5)', 'error');
    }
    setAddingBarber(true);
    const { data, error } = await supabase
      .from('barbers')
      .insert({
        salon_id: ownerSalon.id,
        name: bName.trim(),
        experience_years: exp,
        specialization: bSpec.trim() || 'General Stylist',
        rating,
        image_url: bImg.trim() || null,
        is_active: true,
      })
      .select('*')
      .single();
    setAddingBarber(false);
    if (error) return toast(error.message, 'error');
    if (data) {
      setBarbers((prev) =>
        [...prev, data as Barber].sort((a, b) => a.name.localeCompare(b.name))
      );
    }
    setBName('');
    setBExp('');
    setBSpec('');
    setBRating('4.5');
    setBImg('');
    toast('Barber added to your team!', 'success');
  };

  const handleToggleBarber = async (barber: Barber) => {
    const nextActive = !barber.is_active;
    const { error } = await supabase
      .from('barbers')
      .update({ is_active: nextActive })
      .eq('id', barber.id);
    if (error) return toast(error.message, 'error');
    setBarbers((prev) =>
      prev.map((b) => (b.id === barber.id ? { ...b, is_active: nextActive } : b))
    );
  };

  const handleDeleteBarber = async (id: string) => {
    const { error } = await supabase.from('barbers').delete().eq('id', id);
    if (error) return toast(error.message, 'error');
    setBarbers((prev) => prev.filter((b) => b.id !== id));
    toast('Barber removed', 'info');
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 8) return toast('Password must be at least 8 characters', 'error');
    setUpdatingPwd(true);
    const { error } = await supabase.auth.updateUser({ password: newPwd });
    setUpdatingPwd(false);
    if (error) return toast(error.message, 'error');
    setNewPwd('');
    toast('Password updated successfully!', 'success');
  };

  const handleSignOut = async () => {
    await signOut();
    toast('Signed out', 'info');
    router.replace('/login');
  };

  if (!loading && !authUser) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<User className="h-6 w-6" />}
          title="Sign in to view your profile"
          description="Access your customer details or open your Salon Studio dashboard."
          action={
            <Link href="/login">
              <Button variant="primary">Login</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Header Banner */}
      <div className="mb-6 flex flex-col gap-4 rounded-3xl border-[1.5px] border-[#FACC15] bg-[#0A0A0A] p-6 text-white shadow-[4px_4px_0px_var(--g-shadow)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-[#0A0A0A] bg-[#FACC15] font-display text-2xl font-bold text-[#0A0A0A] shadow-[2.5px_2.5px_0px_#FFFFFF]">
            {(appUser?.full_name || authUser?.email || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold truncate">
                {appUser?.full_name || 'Account'}
              </h1>
              <Badge variant={partner ? 'yellow' : 'black'}>
                {partner ? 'Salon Partner' : 'Customer'}
              </Badge>
            </div>
            <p className="text-sm text-neutral-300 truncate">{authUser?.email}</p>
          </div>
        </div>

        <Button
          variant="dark"
          size="sm"
          onClick={handleSignOut}
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </div>

      {/* Tab Bar */}
      <div className="mb-6 flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer',
            tab === 'profile' ? 'g-pill-active' : 'g-pill'
          )}
        >
          <User className="h-4 w-4" /> Profile
        </button>
        {partner && (
          <button
            type="button"
            onClick={() => setTab('salon')}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer',
              tab === 'salon' ? 'g-pill-active' : 'g-pill'
            )}
          >
            <Store className="h-4 w-4" /> Salon Studio
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer',
            tab === 'settings' ? 'g-pill-active' : 'g-pill'
          )}
        >
          <Settings className="h-4 w-4" /> Settings
        </button>
      </div>

      {/* Profile Tab */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardBody className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[var(--g-text)]">Account Information</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <InfoRow label="Full Name" value={appUser?.full_name || '—'} />
                <InfoRow label="Email" value={authUser?.email || '—'} />
                <InfoRow label="Phone" value={appUser?.phone || 'Not provided'} />
                <InfoRow label="Account Type" value={partner ? 'Merchant / Salon Owner' : 'Customer'} />
                <InfoRow
                  label="Member Since"
                  value={
                    appUser?.created_at
                      ? new Date(appUser.created_at).toLocaleDateString('en-IN', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })
                      : '—'
                  }
                />
              </div>
            </CardBody>
          </Card>

          <Card className="lg:col-span-5" dark>
            <CardBody className="flex h-full flex-col justify-between gap-5">
              <div>
                <Badge variant="yellow">{partner ? 'Active Partner' : 'Grow Your Business'}</Badge>
                <h3 className="mt-3 font-display text-xl font-bold text-white">
                  {partner ? 'Manage Your Salon Studio' : 'Register Your Salon'}
                </h3>
                <p className="mt-1.5 text-sm text-neutral-300">
                  {partner
                    ? 'Add services, manage your barbers, and respond to incoming customer bookings.'
                    : 'Turn your account into a Salon Partner account and start accepting online bookings.'}
                </p>
              </div>
              {partner ? (
                <div className="flex flex-col gap-2.5">
                  <Button variant="primary" fullWidth onClick={() => setTab('salon')}>
                    <Store className="h-4 w-4" /> Open Salon Studio
                  </Button>
                  <Link href="/bookings">
                    <Button variant="dark" fullWidth>
                      <CalendarCheck className="h-4 w-4" /> Manage Bookings
                    </Button>
                  </Link>
                </div>
              ) : (
                <Link href="/merchant/register">
                  <Button variant="primary" fullWidth>
                    <Store className="h-4 w-4" /> Register Salon Now
                  </Button>
                </Link>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {/* Salon Studio Tab */}
      {tab === 'salon' && (
        <div className="space-y-6">
          {!ownerSalon ? (
            <EmptyState
              icon={<Store className="h-6 w-6" />}
              title="Finish setting up your salon"
              description="Your merchant account is ready — add your salon address, hours, UPI ID, and services."
              action={
                <Link href="/merchant/register">
                  <Button variant="primary">Complete Salon Setup</Button>
                </Link>
              }
            />
          ) : (
            <>
              {/* Salon Summary Card */}
              <Card>
                <div className="grid grid-cols-1 md:grid-cols-12">
                  <div className="md:col-span-4 border-b-[1.5px] border-[var(--g-border)] md:border-b-0 md:border-r-[1.5px]">
                    <img
                      src={ownerSalon.image_url || DEFAULT_SALON_IMAGE}
                      alt={ownerSalon.name}
                      className="h-48 w-full object-cover md:h-full"
                    />
                  </div>
                  <div className="space-y-3 p-5 md:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-display text-2xl font-bold text-[var(--g-text)]">{ownerSalon.name}</h2>
                      <Badge variant={ownerSalon.status === 'active' ? 'open' : 'pending'}>
                        {ownerSalon.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-[var(--g-text-muted)]">{ownerSalon.description || 'No description added.'}</p>
                    <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                      <InfoRow label="Location" value={`${ownerSalon.address}, ${ownerSalon.city}`} />
                      <InfoRow
                        label="Hours"
                        value={`${formatTime(ownerSalon.opening_time)} – ${formatTime(ownerSalon.closing_time)}${
                          ownerSalon.closed_on_sunday ? ' (Closed Sun)' : ''
                        }`}
                      />
                      <InfoRow label="UPI ID" value={ownerSalon.upi_id || '—'} mono />
                      <InfoRow label="Contact" value={`${ownerSalon.contact_name} · ${ownerSalon.contact_phone}`} />
                    </div>
                  </div>
                </div>
              </Card>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Services CRUD */}
                <Card>
                  <CardBody className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--g-text)]">
                        <Scissors className="h-5 w-5 text-[#FACC15]" /> Services ({services.length})
                      </h3>
                    </div>
                    <form onSubmit={handleAddService} className="grid grid-cols-12 gap-2">
                      <div className="col-span-12 sm:col-span-5">
                        <Input placeholder="Service name" value={svcName} onChange={(e) => setSvcName(e.target.value)} />
                      </div>
                      <div className="col-span-5 sm:col-span-3">
                        <Input type="number" min={1} placeholder="₹ Price" value={svcPrice} onChange={(e) => setSvcPrice(e.target.value)} />
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <Input type="number" min={5} max={480} placeholder="Mins" value={svcTime} onChange={(e) => setSvcTime(e.target.value)} />
                      </div>
                      <div className="col-span-3 sm:col-span-2">
                        <Button type="submit" variant="primary" fullWidth loading={addingSvc} aria-label="Add service">
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </form>

                    <div className="divide-y divide-[var(--g-divider)] overflow-hidden rounded-xl border-[1.5px] border-[var(--g-border)]">
                      {services.length === 0 ? (
                        <p className="bg-[var(--g-surface-alt)] p-4 text-center text-xs text-[var(--g-text-muted)]">No services yet.</p>
                      ) : (
                        services.map((s) => (
                          <div key={s.id} className="flex items-center justify-between bg-[var(--g-surface-alt)] px-4 py-3 text-sm">
                            <div>
                              <div className="font-bold text-[var(--g-text)]">{s.service_name}</div>
                              <div className="text-xs text-[var(--g-text-muted)]">
                                {formatINR(s.price)} · {s.estimated_time_minutes} mins
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteService(s.id)}
                              className="text-[#DC2626] hover:opacity-75 cursor-pointer"
                              aria-label={`Delete ${s.service_name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </CardBody>
                </Card>

                {/* Barbers CRUD */}
                <Card>
                  <CardBody className="space-y-4">
                    <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--g-text)]">
                      <Users className="h-5 w-5 text-[#FACC15]" /> Barbers &amp; Stylists ({barbers.length})
                    </h3>
                    <form onSubmit={handleAddBarber} className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <Input placeholder="Barber name" value={bName} onChange={(e) => setBName(e.target.value)} />
                        <Input placeholder="Specialization (e.g. Fades)" value={bSpec} onChange={(e) => setBSpec(e.target.value)} />
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <div className="col-span-4">
                          <Input type="number" min={0} placeholder="Years exp" value={bExp} onChange={(e) => setBExp(e.target.value)} />
                        </div>
                        <div className="col-span-3">
                          <Input type="number" step="0.1" min={0} max={5} placeholder="Rating" value={bRating} onChange={(e) => setBRating(e.target.value)} />
                        </div>
                        <div className="col-span-5">
                          <Input placeholder="Photo URL (opt)" value={bImg} onChange={(e) => setBImg(e.target.value)} />
                        </div>
                      </div>
                      <Button type="submit" variant="dark" size="sm" fullWidth loading={addingBarber}>
                        <Plus className="h-4 w-4" /> Add Barber
                      </Button>
                    </form>

                    <div className="space-y-2.5">
                      {barbers.length === 0 ? (
                        <p className="rounded-xl border-[1.5px] border-dashed border-[var(--g-border-subtle)] bg-[var(--g-surface-alt)] p-4 text-center text-xs text-[var(--g-text-muted)]">
                          No barbers added yet.
                        </p>
                      ) : (
                        barbers.map((barber) => (
                          <div
                            key={barber.id}
                            className="g-card flex items-center gap-3 rounded-xl p-3"
                          >
                            <img
                              src={barber.image_url || DEFAULT_BARBER_IMAGE}
                              alt={barber.name}
                              className="h-12 w-12 rounded-xl border-[1.5px] border-[var(--g-border)] object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-sm text-[var(--g-text)] truncate">{barber.name}</span>
                                <span className="inline-flex items-center gap-0.5 rounded border border-[var(--g-border)] bg-[var(--g-surface-tint)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--g-badge-text)]">
                                  <Star className="h-2.5 w-2.5 fill-[#FACC15] text-[#FACC15]" /> {Number(barber.rating).toFixed(1)}
                                </span>
                              </div>
                              <div className="text-xs text-[var(--g-text-muted)] truncate">
                                {barber.experience_years} yrs · {barber.specialization}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleBarber(barber)}
                              className={cn(
                                'rounded-lg border px-2 py-1 text-[10px] font-bold uppercase cursor-pointer',
                                barber.is_active
                                  ? 'border-[#0A0A0A] bg-[#22C55E] text-[#0A0A0A]'
                                  : 'border-[var(--g-border-subtle)] bg-[var(--g-surface-alt)] text-[var(--g-text-muted)]'
                              )}
                            >
                              {barber.is_active ? 'Active' : 'Paused'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBarber(barber.id)}
                              className="text-[#DC2626] hover:opacity-75 cursor-pointer"
                              aria-label={`Remove ${barber.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </CardBody>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* Settings Tab */}
      {tab === 'settings' && (
        <Card className="max-w-lg">
          <CardBody className="space-y-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--g-text)]">
              <KeyRound className="h-5 w-5 text-[#FACC15]" /> Security &amp; Password
            </h2>
            <form onSubmit={handlePasswordChange} className="space-y-3">
              <div>
                <Label htmlFor="set-pwd" required>New Password</Label>
                <Input
                  id="set-pwd"
                  type="password"
                  placeholder="Min 8 characters"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                />
              </div>
              <Button type="submit" variant="primary" loading={updatingPwd}>
                Update Password
              </Button>
            </form>
          </CardBody>
        </Card>
      )}
    </div>
  );
}

function InfoRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-[var(--g-border-subtle)] bg-[var(--g-surface-alt)] px-3.5 py-2.5">
      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--g-text-muted)]">{label}</div>
      <div className={cn('mt-0.5 text-sm font-semibold text-[var(--g-text)] break-words', mono && 'font-mono text-xs')}>
        {value}
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-[var(--g-bg)]" />}>
      <ProfileContent />
    </React.Suspense>
  );
}
