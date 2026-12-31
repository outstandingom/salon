'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Store, Crosshair, Plus, Trash2, CheckCircle2, MapPin, Clock, QrCode } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { Button } from '@/components/ui/Button';
import { Input, Label, Textarea } from '@/components/ui/Input';
import { Card, CardBody, EmptyState } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { validateIndianPhone, validateUPI, validateUTR, validateEmail, formatINR } from '@/lib/utils';

interface DraftService {
  id: string;
  name: string;
  price: number;
  estimated_time_minutes: number;
}

export default function MerchantRegisterPage() {
  const router = useRouter();
  const { authUser, appUser, ownerSalon, loading: authLoading, refreshProfile } = useAuth();
  const { toast } = useToast();

  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [city, setCity] = React.useState('');
  const [upiId, setUpiId] = React.useState('');
  const [imageUrl, setImageUrl] = React.useState('');
  const [mapLink, setMapLink] = React.useState('');
  const [contactName, setContactName] = React.useState('');
  const [contactPhone, setContactPhone] = React.useState('');
  const [contactEmail, setContactEmail] = React.useState('');
  const [openingTime, setOpeningTime] = React.useState('10:00');
  const [closingTime, setClosingTime] = React.useState('20:00');
  const [closedOnSunday, setClosedOnSunday] = React.useState(false);
  const [coords, setCoords] = React.useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = React.useState(false);
  const [utr, setUtr] = React.useState('');
  const [terms, setTerms] = React.useState(false);

  const [svcName, setSvcName] = React.useState('');
  const [svcPrice, setSvcPrice] = React.useState('');
  const [svcTime, setSvcTime] = React.useState('30');
  const [services, setServices] = React.useState<DraftService[]>([]);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (appUser) {
      setContactName((v) => v || appUser.full_name || '');
      setContactPhone((v) => v || appUser.phone || '');
      setContactEmail((v) => v || appUser.email || '');
    } else if (authUser?.email) {
      setContactEmail((v) => v || authUser.email || '');
    }
  }, [appUser, authUser]);

  const platformUpi = process.env.NEXT_PUBLIC_PLATFORM_UPI_ID || 'gloomi@upi';
  const regFee = Number(process.env.NEXT_PUBLIC_MERCHANT_REG_FEE || 199);

  const captureLocation = () => {
    if (!navigator.geolocation) return toast('Geolocation not supported', 'error');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        toast('GPS coordinates captured!', 'success');
      },
      () => {
        setLocating(false);
        toast('Could not get location. Allow browser location permission and retry.', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const addService = () => {
    const priceNum = Number(svcPrice);
    const timeNum = Number(svcTime);
    if (!svcName.trim()) return toast('Enter service name', 'error');
    if (!priceNum || priceNum <= 0) return toast('Enter valid price', 'error');
    if (!timeNum || timeNum < 5 || timeNum > 480) return toast('Duration must be 5–480 minutes', 'error');

    setServices((prev) => [
      ...prev,
      { id: `${Date.now()}`, name: svcName.trim(), price: priceNum, estimated_time_minutes: timeNum },
    ]);
    setSvcName('');
    setSvcPrice('');
    setSvcTime('30');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !appUser) return toast('Please login first', 'error');
    if (name.trim().length < 2) return toast('Enter salon name', 'error');
    if (!address.trim() || !city.trim()) return toast('Enter address and city', 'error');
    if (!validateUPI(upiId)) return toast('Enter a valid salon UPI ID (e.g. salon@upi)', 'error');
    if (!validateIndianPhone(contactPhone)) return toast('Enter a valid 10-digit contact phone', 'error');
    if (!validateEmail(contactEmail)) return toast('Enter a valid contact email', 'error');
    if (services.length === 0) return toast('Add at least one service before submitting', 'error');
    if (utr && !validateUTR(utr)) return toast('Invalid UTR format (8–22 alphanumeric digits)', 'error');
    if (!terms) return toast('Please agree to the partner terms', 'error');

    setSubmitting(true);
    try {
      const { data: salon, error: salonErr } = await supabase
        .from('salons')
        .insert({
          user_id: appUser.id,
          name: name.trim(),
          description: description.trim() || null,
          address: address.trim(),
          city: city.trim(),
          upi_id: upiId.trim(),
          map_link: mapLink.trim() || null,
          image_url: imageUrl.trim() || null,
          contact_name: contactName.trim(),
          contact_phone: contactPhone.trim(),
          contact_email: contactEmail.trim(),
          opening_time: `${openingTime}:00`,
          closing_time: `${closingTime}:00`,
          closed_on_sunday: closedOnSunday,
          latitude: coords?.lat ?? null,
          longitude: coords?.lng ?? null,
          status: 'active',
          registration_fee_paid: Boolean(utr.trim()),
          registration_utr: utr.trim() || null,
          registration_paid_at: utr.trim() ? new Date().toISOString() : null,
        })
        .select('*')
        .single();

      if (salonErr) throw salonErr;

      const { error: svcErr } = await supabase.from('salon_services').insert(
        services.map((s) => ({
          salon_id: salon.id,
          service_name: s.name,
          price: s.price,
          estimated_time_minutes: s.estimated_time_minutes,
        }))
      );
      if (svcErr) throw svcErr;

      await supabase
        .from('users')
        .update({ role: 'partner', account_type: 'merchant', updated_at: new Date().toISOString() })
        .eq('id', appUser.id);

      await refreshProfile();
      toast('Salon registered successfully! Welcome to Salon Studio.', 'success');
      router.replace('/profile?tab=salon');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to register salon', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!authLoading && !authUser) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title="Login required to register a salon"
          description="Create a Salon / Merchant account first, or sign in to link your existing account."
          action={
            <div className="flex gap-2.5">
              <Link href="/register?type=merchant">
                <Button variant="primary">Create Salon Account</Button>
              </Link>
              <Link href="/login">
                <Button variant="outline">Login</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  if (!authLoading && ownerSalon) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6" />}
          title="Your salon is already live!"
          description={`${ownerSalon.name} is connected to your account. Manage services, barbers, and bookings from Salon Studio.`}
          action={
            <Link href="/profile?tab=salon">
              <Button variant="primary">Open Salon Studio</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-6 rounded-3xl border-[1.5px] border-[#FACC15] bg-[#0A0A0A] p-6 text-white shadow-[4px_4px_0px_var(--g-shadow)]">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-[#0A0A0A]">
          Partner Onboarding
        </span>
        <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">
          Register your <span className="text-[#FACC15]">Salon Studio</span>
        </h1>
        <p className="mt-1 text-sm text-neutral-300">
          Add your details, GPS pin, hours, UPI ID, and initial service menu to start accepting bookings.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Salon Identity */}
        <Card>
          <CardBody className="space-y-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--g-text)]">
              <Store className="h-5 w-5 text-[#FACC15]" /> 1. Salon Details
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="s-name" required>Salon Name</Label>
                <Input id="s-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Crown Cut Studio" />
              </div>
              <div>
                <Label htmlFor="s-city" required>City</Label>
                <Input id="s-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Bhopal" />
              </div>
            </div>
            <div>
              <Label htmlFor="s-addr" required>Street Address</Label>
              <Input id="s-addr" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Shop 12, MP Nagar Zone II" />
            </div>
            <div>
              <Label htmlFor="s-desc">Description</Label>
              <Textarea id="s-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe your salon's vibe, specialties, and amenities..." />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="s-img">Cover Image URL</Label>
                <Input id="s-img" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." />
              </div>
              <div>
                <Label htmlFor="s-map">Google Maps Link</Label>
                <Input id="s-map" type="url" value={mapLink} onChange={(e) => setMapLink(e.target.value)} placeholder="https://maps.google.com/..." />
              </div>
            </div>
            {imageUrl && (
              <img src={imageUrl} alt="Salon preview" className="h-40 w-full rounded-xl border-[1.5px] border-[var(--g-border)] object-cover" />
            )}
          </CardBody>
        </Card>

        {/* GPS Location */}
        <Card>
          <CardBody className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--g-text)]">
                <MapPin className="h-5 w-5 text-[#FACC15]" /> 2. Map Coordinates
              </h2>
              <Button type="button" variant="primary" size="sm" loading={locating} onClick={captureLocation}>
                <Crosshair className="h-4 w-4" />
                {coords ? 'Recapture GPS' : 'Capture Current GPS'}
              </Button>
            </div>
            {coords ? (
              <div className="g-card-tint rounded-xl px-4 py-3 font-mono text-xs font-bold text-[var(--g-badge-text)]">
                Lat: {coords.lat.toFixed(6)} · Lng: {coords.lng.toFixed(6)}
              </div>
            ) : (
              <p className="text-xs text-[var(--g-text-muted)]">
                Capturing GPS lets customers discover your salon on the Nearby Map sorted by distance.
              </p>
            )}
          </CardBody>
        </Card>

        {/* Contact & Hours */}
        <Card>
          <CardBody className="space-y-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--g-text)]">
              <Clock className="h-5 w-5 text-[#FACC15]" /> 3. Contact &amp; Hours
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="c-name" required>Contact Person</Label>
                <Input id="c-name" value={contactName} onChange={(e) => setContactName(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="c-phone" required>Phone</Label>
                <Input id="c-phone" maxLength={10} value={contactPhone} onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, ''))} />
              </div>
              <div>
                <Label htmlFor="c-email" required>Email</Label>
                <Input id="c-email" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
              <div>
                <Label htmlFor="t-open" required>Opening Time</Label>
                <Input id="t-open" type="time" value={openingTime} onChange={(e) => setOpeningTime(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="t-close" required>Closing Time</Label>
                <Input id="t-close" type="time" value={closingTime} onChange={(e) => setClosingTime(e.target.value)} />
              </div>
              <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface-alt)] px-3.5 text-xs font-bold text-[var(--g-text)] shadow-[2px_2px_0px_var(--g-shadow)]">
                <input type="checkbox" checked={closedOnSunday} onChange={(e) => setClosedOnSunday(e.target.checked)} className="h-4 w-4 accent-[#FACC15]" />
                Closed on Sundays
              </label>
            </div>
          </CardBody>
        </Card>

        {/* Initial Services */}
        <Card>
          <CardBody className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[var(--g-text)]">4. Initial Services Menu *</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <Input placeholder="Service name (e.g. Classic Haircut)" value={svcName} onChange={(e) => setSvcName(e.target.value)} />
              </div>
              <div className="sm:col-span-3">
                <Input type="number" min={1} placeholder="Price (₹)" value={svcPrice} onChange={(e) => setSvcPrice(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Input type="number" min={5} max={480} placeholder="Mins" value={svcTime} onChange={(e) => setSvcTime(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Button type="button" variant="dark" fullWidth onClick={addService}>
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            </div>

            {services.length > 0 && (
              <div className="divide-y divide-[var(--g-divider)] overflow-hidden rounded-xl border-[1.5px] border-[var(--g-border)]">
                {services.map((s) => (
                  <div key={s.id} className="flex items-center justify-between bg-[var(--g-surface-tint)] px-4 py-2.5 text-sm">
                    <div>
                      <span className="font-bold text-[var(--g-text)]">{s.name}</span>
                      <span className="ml-2 text-xs text-[var(--g-text-muted)]">
                        {formatINR(s.price)} · {s.estimated_time_minutes} mins
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setServices((prev) => prev.filter((item) => item.id !== s.id))}
                      aria-label={`Remove ${s.name}`}
                      className="text-[#DC2626] hover:opacity-75 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* UPI & Fee */}
        <Card>
          <CardBody className="space-y-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--g-text)]">
              <QrCode className="h-5 w-5 text-[#FACC15]" /> 5. Payout UPI &amp; Verification
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="s-upi" required>Your Salon UPI ID (for customer tokens)</Label>
                <Input id="s-upi" placeholder="yoursalon@upi" value={upiId} onChange={(e) => setUpiId(e.target.value)} className="font-mono" />
              </div>
              <div>
                <Label htmlFor="s-utr">Registration Fee UTR (Optional · {formatINR(regFee)})</Label>
                <Input id="s-utr" placeholder={`Paid to ${platformUpi}`} value={utr} onChange={(e) => setUtr(e.target.value)} className="font-mono" />
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border-[1.5px] border-[var(--g-border-subtle)] bg-[var(--g-surface-alt)] p-3.5 text-xs text-[var(--g-text-secondary)]">
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#FACC15]" />
              <span>I confirm that the salon details above are accurate and agree to the Gloomi Partner Terms.</span>
            </label>

            <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
              Launch My Salon Studio
            </Button>
          </CardBody>
        </Card>
      </form>
    </div>
  );
}
