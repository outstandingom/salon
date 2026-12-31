'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ShieldAlert,
  ShieldCheck,
  Users,
  Store,
  CalendarCheck,
  Bell,
  RefreshCw,
  IndianRupee,
  Clock,
  CheckCircle2,
  Ban,
  Trash2,
  Search,
  Send,
  Smartphone,
  LayoutDashboard,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { Card, CardBody, Badge, EmptyState, Skeleton, type BadgeVariant } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import type { BookingStatus, SalonStatus, UserRole } from '@/types/database';
import { cn, formatBookingDate, formatINR, formatTime, shortBookingId } from '@/lib/utils';

type AdminTab = 'overview' | 'salons' | 'users' | 'bookings' | 'push';

interface AdminStats {
  totalUsers: number;
  totalSalons: number;
  activeSalons: number;
  pendingSalons: number;
  totalBookings: number;
  pendingBookings: number;
  grossRevenue: number;
  pushDevices: number;
  fcmConfigured: boolean;
}

interface AdminUserRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  account_type: string;
  created_at: string;
}

interface AdminSalonRow {
  id: string;
  user_id: string;
  name: string;
  city: string;
  address: string;
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  upi_id: string | null;
  status: SalonStatus;
  registration_fee_paid: boolean;
  registration_utr: string | null;
  rating: number;
  created_at: string;
}

interface AdminBookingRow {
  id: string;
  booking_date: string;
  booking_time: string;
  total_amount: number;
  token_amount: number;
  token_utr: string | null;
  status: BookingStatus;
  customer_name: string;
  customer_phone: string;
  created_at: string;
  salons?: { id: string; name: string; city: string } | null;
  barbers?: { id: string; name: string } | null;
}

function salonBadge(status: SalonStatus): BadgeVariant {
  if (status === 'active') return 'open';
  if (status === 'pending') return 'pending';
  if (status === 'suspended') return 'cancelled';
  return 'closed';
}

function bookingBadge(status: BookingStatus): BadgeVariant {
  if (status === 'confirmed') return 'confirmed';
  if (status === 'completed') return 'completed';
  if (status === 'cancelled') return 'cancelled';
  return 'pending';
}

export default function AdminDashboardPage() {
  const { authUser, appUser, session, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const [tab, setTab] = React.useState<AdminTab>('overview');
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const [stats, setStats] = React.useState<AdminStats | null>(null);
  const [users, setUsers] = React.useState<AdminUserRow[]>([]);
  const [salons, setSalons] = React.useState<AdminSalonRow[]>([]);
  const [bookings, setBookings] = React.useState<AdminBookingRow[]>([]);

  const [salonQuery, setSalonQuery] = React.useState('');
  const [salonFilter, setSalonFilter] = React.useState<'all' | SalonStatus>('all');
  const [userQuery, setUserQuery] = React.useState('');
  const [bookingFilter, setBookingFilter] = React.useState<'all' | BookingStatus>('all');

  const [salonToDelete, setSalonToDelete] = React.useState<AdminSalonRow | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const [pushTitle, setPushTitle] = React.useState('');
  const [pushBody, setPushBody] = React.useState('');
  const [pushRoute, setPushRoute] = React.useState('/');
  const [pushTarget, setPushTarget] = React.useState('all');
  const [sendingPush, setSendingPush] = React.useState(false);

  const isAdmin = appUser?.role === 'admin';

  const authHeaders = React.useCallback(
    () => ({
      'Content-Type': 'application/json',
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    }),
    [session?.access_token]
  );

  const loadAdminData = React.useCallback(async () => {
    if (!session?.access_token || !isAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/data', {
        headers: authHeaders(),
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || `Failed (${res.status})`);
      setStats(json.stats);
      setUsers(json.users ?? []);
      setSalons(json.salons ?? []);
      setBookings(json.bookings ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load admin data');
    } finally {
      setLoading(false);
    }
  }, [session?.access_token, isAdmin, authHeaders]);

  React.useEffect(() => {
    if (!authLoading && isAdmin) {
      loadAdminData();
    }
  }, [authLoading, isAdmin, loadAdminData]);

  const updateSalonStatus = async (salonId: string, status: SalonStatus) => {
    setBusyId(salonId);
    try {
      const res = await fetch('/api/admin/salons', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ id: salonId, status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Update failed');
      toast(`Salon marked ${status.toUpperCase()}`, 'success');
      loadAdminData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update salon', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDeleteSalon = async () => {
    if (!salonToDelete) return;
    setBusyId(salonToDelete.id);
    try {
      const res = await fetch('/api/admin/salons', {
        method: 'DELETE',
        headers: authHeaders(),
        body: JSON.stringify({ id: salonToDelete.id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Delete failed');
      toast(`Deleted ${salonToDelete.name}`, 'info');
      setSalonToDelete(null);
      loadAdminData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete salon', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const updateUserRole = async (userId: string, role: UserRole) => {
    setBusyId(userId);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ id: userId, role }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Role update failed');
      toast(`User role updated to ${role.toUpperCase()}`, 'success');
      loadAdminData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update role', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const updateBookingStatus = async (bookingId: string, status: BookingStatus) => {
    setBusyId(bookingId);
    try {
      const res = await fetch('/api/admin/bookings', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ id: bookingId, status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Update failed');
      toast(`Booking updated to ${status.toUpperCase()}`, 'success');
      loadAdminData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update booking', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSendPush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pushTitle.trim() || !pushBody.trim()) {
      return toast('Enter both notification title and message', 'error');
    }
    setSendingPush(true);
    try {
      const res = await fetch('/api/admin/notify', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: pushTitle.trim(),
          body: pushBody.trim(),
          route: pushRoute,
          ...(pushTarget !== 'all' ? { target_user_id: pushTarget } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Push failed');
      toast(
        json.tokensFound === 0
          ? 'No registered Android devices found yet.'
          : `Sent to ${json.sent} of ${json.tokensFound} device(s)!`,
        json.sent > 0 ? 'success' : 'info'
      );
      if (json.sent > 0) {
        setPushTitle('');
        setPushBody('');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Push delivery failed', 'error');
    } finally {
      setSendingPush(false);
    }
  };

  const filteredSalons = React.useMemo(() => {
    const q = salonQuery.trim().toLowerCase();
    return salons.filter((s) => {
      if (salonFilter !== 'all' && s.status !== salonFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.contact_name.toLowerCase().includes(q) ||
        (s.registration_utr ?? '').toLowerCase().includes(q)
      );
    });
  }, [salons, salonQuery, salonFilter]);

  const filteredUsers = React.useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone ?? '').includes(q)
    );
  }, [users, userQuery]);

  const filteredBookings = React.useMemo(
    () => (bookingFilter === 'all' ? bookings : bookings.filter((b) => b.status === bookingFilter)),
    [bookings, bookingFilter]
  );

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 space-y-4">
        <Skeleton className="h-28 w-full rounded-3xl" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" />}
          title="Admin Sign-In Required"
          description="This internal Gloomi console is restricted to administrator accounts."
          action={
            <Link href="/login">
              <Button variant="primary">Sign In as Admin</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <EmptyState
          icon={<Ban className="h-6 w-6 text-[#DC2626]" />}
          title="403 — Access Restricted"
          description={`Signed in as ${authUser.email} (role: ${appUser?.role ?? 'customer'}). Only accounts with role = 'admin' can open /nom/int/admin.`}
          action={
            <Link href="/">
              <Button variant="dark">Back to Gloomi</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'salons', label: `Salons (${salons.length})`, icon: Store },
    { id: 'users', label: `Users (${users.length})`, icon: Users },
    { id: 'bookings', label: `Bookings (${bookings.length})`, icon: CalendarCheck },
    { id: 'push', label: 'Push Alerts', icon: Bell },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Admin Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-3xl border-[1.5px] border-[#FACC15] bg-[#0A0A0A] p-6 text-white shadow-[4px_4px_0px_var(--g-shadow)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-[#0A0A0A]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Gloomi Internal Admin
          </span>
          <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">
            Command <span className="text-[#FACC15]">Console</span>
          </h1>
          <p className="mt-1 font-mono text-xs text-neutral-400">
            /nom/int/admin · {appUser?.email}
          </p>
        </div>
        <Button variant="dark" size="sm" loading={loading} onClick={loadAdminData}>
          <RefreshCw className="h-4 w-4" />
          Refresh Data
        </Button>
      </div>

      {errorMsg && (
        <div className="mb-6 rounded-2xl border-[1.5px] border-[var(--g-danger-border)] bg-[var(--g-danger-bg)] px-4 py-3 text-sm font-semibold text-[var(--g-danger-text)] shadow-[3px_3px_0px_var(--g-danger-border)]">
          {errorMsg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-2.5">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer',
              tab === id ? 'g-pill-active' : 'g-pill'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
            <KpiCard label="Total Users" value={String(stats?.totalUsers ?? 0)} icon={<Users className="h-4 w-4" />} />
            <KpiCard label="Total Salons" value={String(stats?.totalSalons ?? 0)} icon={<Store className="h-4 w-4" />} />
            <KpiCard
              label="Pending Salons"
              value={String(stats?.pendingSalons ?? 0)}
              icon={<Clock className="h-4 w-4" />}
              highlight={(stats?.pendingSalons ?? 0) > 0}
            />
            <KpiCard label="Bookings" value={String(stats?.totalBookings ?? 0)} icon={<CalendarCheck className="h-4 w-4" />} />
            <KpiCard label="Gross Volume" value={formatINR(stats?.grossRevenue ?? 0)} icon={<IndianRupee className="h-4 w-4" />} />
            <KpiCard label="Push Devices" value={String(stats?.pushDevices ?? 0)} icon={<Smartphone className="h-4 w-4" />} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardBody className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-[var(--g-text)]">Pending Salon Approvals</h2>
                  <Button variant="outline" size="sm" onClick={() => setTab('salons')}>
                    View All
                  </Button>
                </div>
                {salons.filter((s) => s.status === 'pending').length === 0 ? (
                  <p className="rounded-xl border-[1.5px] border-dashed border-[var(--g-border-subtle)] bg-[var(--g-surface-alt)] p-5 text-center text-xs text-[var(--g-text-muted)]">
                    All salons are reviewed. No pending approvals!
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {salons
                      .filter((s) => s.status === 'pending')
                      .slice(0, 5)
                      .map((s) => (
                        <div
                          key={s.id}
                          className="g-card-tint flex flex-wrap items-center justify-between gap-2 rounded-xl p-3"
                        >
                          <div>
                            <div className="font-bold text-sm text-[var(--g-text)]">{s.name}</div>
                            <div className="text-xs text-[var(--g-text-muted)]">
                              {s.city} · {s.contact_name} {s.registration_utr ? `· UTR ${s.registration_utr}` : ''}
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <Button
                              variant="primary"
                              size="sm"
                              loading={busyId === s.id}
                              onClick={() => updateSalonStatus(s.id, 'active')}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busyId === s.id}
                              onClick={() => updateSalonStatus(s.id, 'suspended')}
                            >
                              Suspend
                            </Button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardBody className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-[var(--g-text)]">Recent Bookings</h2>
                  <Button variant="outline" size="sm" onClick={() => setTab('bookings')}>
                    Manage
                  </Button>
                </div>
                {bookings.length === 0 ? (
                  <p className="rounded-xl border-[1.5px] border-dashed border-[var(--g-border-subtle)] bg-[var(--g-surface-alt)] p-5 text-center text-xs text-[var(--g-text-muted)]">
                    No bookings placed yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--g-divider)] overflow-hidden rounded-xl border-[1.5px] border-[var(--g-border)]">
                    {bookings.slice(0, 6).map((b) => (
                      <div key={b.id} className="flex items-center justify-between gap-3 bg-[var(--g-surface-alt)] px-3.5 py-2.5 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--g-text)] truncate">
                            {shortBookingId(b.id)} · {b.customer_name}
                          </div>
                          <div className="text-[var(--g-text-muted)] truncate">
                            {b.salons?.name || 'Salon'} · {formatBookingDate(b.booking_date)} {formatTime(b.booking_time)}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono font-bold text-[var(--g-text)]">{formatINR(b.total_amount)}</span>
                          <Badge variant={bookingBadge(b.status)}>{b.status.replace('_', ' ')}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {/* SALONS TAB */}
      {tab === 'salons' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--g-text-muted)]" />
              <Input
                placeholder="Search salon, city, owner, UTR..."
                value={salonQuery}
                onChange={(e) => setSalonQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {(['all', 'pending', 'active', 'suspended', 'inactive'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSalonFilter(st)}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-bold uppercase cursor-pointer',
                    salonFilter === st ? 'g-pill-active' : 'g-pill'
                  )}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredSalons.length === 0 ? (
              <EmptyState
                icon={<Store className="h-6 w-6" />}
                title="No matching salons"
                description="Try clearing the search or status filter."
              />
            ) : (
              filteredSalons.map((s) => (
                <Card key={s.id}>
                  <CardBody className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-lg font-bold text-[var(--g-text)]">{s.name}</h3>
                        <Badge variant={salonBadge(s.status)}>{s.status}</Badge>
                        {s.registration_utr && (
                          <Badge variant="outline" className="font-mono">
                            UTR: {s.registration_utr}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-[var(--g-text-secondary)]">
                        {s.address}, {s.city} · Owner: <strong>{s.contact_name}</strong> ({s.contact_phone})
                      </p>
                      <p className="text-xs text-[var(--g-text-muted)] font-mono">
                        UPI: {s.upi_id || '—'} · Email: {s.contact_email}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {s.status !== 'active' && (
                        <Button
                          variant="primary"
                          size="sm"
                          loading={busyId === s.id}
                          onClick={() => updateSalonStatus(s.id, 'active')}
                        >
                          Approve
                        </Button>
                      )}
                      {s.status !== 'suspended' && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyId === s.id}
                          onClick={() => updateSalonStatus(s.id, 'suspended')}
                        >
                          Suspend
                        </Button>
                      )}
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={busyId === s.id}
                        onClick={() => setSalonToDelete(s)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardBody>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* USERS TAB */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--g-text-muted)]" />
            <Input
              placeholder="Search name, email, or phone..."
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b-[1.5px] border-[var(--g-border)] bg-[#0A0A0A] text-[#FACC15] uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email / Phone</th>
                    <th className="px-4 py-3">Joined</th>
                    <th className="px-4 py-3">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--g-divider)]">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="bg-[var(--g-surface)] hover:bg-[var(--g-surface-hover)]">
                      <td className="px-4 py-3 font-bold text-[var(--g-text)]">{u.full_name}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--g-text)]">{u.email}</div>
                        <div className="text-[var(--g-text-muted)]">{u.phone || '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-[var(--g-text-muted)]">{formatBookingDate(u.created_at)}</td>
                      <td className="px-4 py-3">
                        <Select
                          value={u.role}
                          disabled={busyId === u.id || u.id === appUser?.id}
                          onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                          className="h-9 w-36 text-xs font-bold"
                        >
                          <option value="customer">customer</option>
                          <option value="partner">partner</option>
                          <option value="admin">admin</option>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* BOOKINGS TAB */}
      {tab === 'bookings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['all', 'pending', 'pending_payment', 'confirmed', 'completed', 'cancelled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setBookingFilter(st)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-bold uppercase cursor-pointer',
                  bookingFilter === st ? 'g-pill-active' : 'g-pill'
                )}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>

          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b-[1.5px] border-[var(--g-border)] bg-[#0A0A0A] text-[#FACC15] uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Booking</th>
                    <th className="px-4 py-3">Salon &amp; Stylist</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Amount / UTR</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--g-divider)]">
                  {filteredBookings.map((b) => (
                    <tr key={b.id} className="bg-[var(--g-surface)] hover:bg-[var(--g-surface-hover)]">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-[var(--g-text)]">{shortBookingId(b.id)}</div>
                        <div className="text-[var(--g-text-muted)]">
                          {formatBookingDate(b.booking_date)} · {formatTime(b.booking_time)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[var(--g-text)]">{b.salons?.name || '—'}</div>
                        <div className="text-[var(--g-text-muted)]">{b.barbers?.name || 'Any stylist'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--g-text)]">{b.customer_name}</div>
                        <div className="text-[var(--g-text-muted)]">{b.customer_phone}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-[var(--g-text)]">{formatINR(b.total_amount)}</div>
                        <div className="font-mono text-[var(--g-text-muted)]">{b.token_utr || 'No UTR'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Select
                          value={b.status}
                          disabled={busyId === b.id}
                          onChange={(e) => updateBookingStatus(b.id, e.target.value as BookingStatus)}
                          className="h-9 w-40 text-xs font-bold"
                        >
                          <option value="pending">pending</option>
                          <option value="pending_payment">pending_payment</option>
                          <option value="confirmed">confirmed</option>
                          <option value="completed">completed</option>
                          <option value="cancelled">cancelled</option>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* PUSH ALERTS TAB */}
      {tab === 'push' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardBody>
              <h2 className="font-display text-lg font-bold text-[var(--g-text)]">
                Send Firebase Push Notification
              </h2>
              <p className="mt-1 text-xs text-[var(--g-text-muted)]">
                Deliver real-time alerts to the <strong>Gloomi</strong> Android app via FCM HTTP v1.
              </p>

              {!stats?.fcmConfigured && (
                <div className="mt-4 rounded-xl border-[1.5px] border-[var(--g-warn-border)] bg-[var(--g-warn-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--g-warn-text)]">
                  Set <code>FIREBASE_SERVICE_ACCOUNT_JSON</code> in Vercel Secret env vars to enable live FCM delivery.
                </div>
              )}

              <form onSubmit={handleSendPush} className="mt-5 space-y-4">
                <div>
                  <Label htmlFor="push-target">Recipient</Label>
                  <Select id="push-target" value={pushTarget} onChange={(e) => setPushTarget(e.target.value)}>
                    <option value="all">All Registered Android Devices ({stats?.pushDevices ?? 0})</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name} ({u.email}) — {u.role}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <Label htmlFor="push-title" required>Notification Title</Label>
                  <Input
                    id="push-title"
                    placeholder="e.g. Weekend Grooming Offer!"
                    value={pushTitle}
                    onChange={(e) => setPushTitle(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="push-body" required>Message Body</Label>
                  <Textarea
                    id="push-body"
                    placeholder="e.g. Get 20% off haircuts today at Gloomi partner salons."
                    value={pushBody}
                    onChange={(e) => setPushBody(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="push-route">Tap Opens Screen</Label>
                  <Select id="push-route" value={pushRoute} onChange={(e) => setPushRoute(e.target.value)}>
                    <option value="/">Discover Salons (/)</option>
                    <option value="/search">Nearby Map (/search)</option>
                    <option value="/bookings">Bookings (/bookings)</option>
                    <option value="/profile">Profile &amp; Studio (/profile)</option>
                  </Select>
                </div>

                <Button type="submit" variant="primary" size="lg" fullWidth loading={sendingPush}>
                  <Send className="h-4 w-4" />
                  Send Push Notification
                </Button>
              </form>
            </CardBody>
          </Card>

          <Card className="lg:col-span-5" dark>
            <CardBody className="space-y-4">
              <Badge variant="yellow">FCM Status</Badge>
              <div className="font-display text-3xl font-bold text-white">
                {stats?.pushDevices ?? 0} <span className="text-base font-medium text-neutral-400">devices</span>
              </div>
              <p className="text-xs leading-relaxed text-neutral-300">
                Android phones automatically register their FCM token here as soon as a user logs in inside the{' '}
                <strong>Gloomi</strong> app.
              </p>
              <div className="rounded-xl border-[1.5px] border-[#FACC15]/50 bg-[#141414] p-3.5 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-neutral-400">Firebase Project</span>
                  <span className="font-mono text-[#FACC15]">gloomi-a41fa</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Server Key</span>
                  <span className="font-bold text-white">
                    {stats?.fcmConfigured ? 'Configured ✓' : 'Not Set'}
                  </span>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* Confirm Delete Salon Modal */}
      <Modal
        open={Boolean(salonToDelete)}
        onClose={() => setSalonToDelete(null)}
        title="Delete salon permanently?"
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSalonToDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busyId === salonToDelete?.id} onClick={confirmDeleteSalon}>
              Delete Salon
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[var(--g-text-secondary)]">
          Are you sure you want to permanently remove <strong className="text-[var(--g-text)]">{salonToDelete?.name}</strong>{' '}
          along with its services, barbers, and bookings?
        </p>
      </Modal>
    </div>
  );
}

function KpiCard({
  label,
  value,
  icon,
  highlight = false,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl p-4',
        highlight
          ? 'border-[1.5px] border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A] shadow-[3px_3px_0px_var(--g-shadow-primary-btn)]'
          : 'g-card'
      )}
    >
      <div className="flex items-center justify-between">
        <span className={cn('text-[10px] font-bold uppercase tracking-wider', highlight ? 'text-[#0A0A0A]/75' : 'text-[var(--g-text-muted)]')}>
          {label}
        </span>
        <span
          className={cn(
            'rounded-lg border p-1.5',
            highlight
              ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FACC15]'
              : 'border-[var(--g-border)] bg-[var(--g-surface-tint)] text-[var(--g-badge-text)]'
          )}
        >
          {icon}
        </span>
      </div>
      <div className="mt-2 font-mono text-2xl font-bold leading-none">{value}</div>
    </div>
  );
}
