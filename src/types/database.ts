export type UserRole = 'customer' | 'partner' | 'admin';
export type AccountType = 'customer' | 'merchant' | 'salon_owner' | 'admin';
export type SalonStatus = 'pending' | 'active' | 'suspended' | 'inactive';
export type BookingStatus = 'pending' | 'pending_payment' | 'confirmed' | 'completed' | 'cancelled';

export interface AppUser {
  id: string;
  auth_uid: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  account_type: AccountType;
  upi_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Salon {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  address: string;
  city: string;
  upi_id: string | null;
  map_link: string | null;
  image_url: string | null;
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  opening_time: string;
  closing_time: string;
  closed_on_sunday: boolean;
  latitude: number | null;
  longitude: number | null;
  rating: number;
  status: SalonStatus;
  registration_fee_paid: boolean;
  registration_utr: string | null;
  registration_paid_at: string | null;
  created_at: string;
  updated_at: string;
  dist_km?: number;
}

export interface SalonService {
  id: string;
  salon_id: string;
  service_name: string;
  price: number;
  estimated_time_minutes: number;
  category?: string | null;
  is_active: boolean;
  created_at?: string;
}

export interface Barber {
  id: string;
  salon_id: string;
  name: string;
  experience_years: number;
  specialization: string | null;
  rating: number;
  image_url: string | null;
  is_active: boolean;
  created_at?: string;
}

export interface BookingServiceRow {
  id?: string;
  service_id: string | null;
  service_name_snapshot?: string | null;
  quantity: number;
  price: number;
  salon_services?: {
    service_name: string;
    price: number;
    estimated_time_minutes?: number;
  } | null;
}

export interface Booking {
  id: string;
  salon_id: string;
  barber_id: string | null;
  customer_id: string;
  booking_date: string;
  booking_time: string;
  total_amount: number;
  token_amount: number;
  token_utr: string | null;
  total_duration_minutes: number;
  status: BookingStatus;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  special_instructions: string | null;
  salon_upi_id: string | null;
  created_at: string;
  updated_at: string;
  salons?: Pick<Salon, 'id' | 'name' | 'address' | 'city' | 'image_url' | 'contact_phone' | 'upi_id'> | null;
  barbers?: Pick<Barber, 'id' | 'name' | 'specialization' | 'experience_years' | 'image_url' | 'rating'> | null;
  booking_services?: BookingServiceRow[];
}

export interface BookedSlot {
  booking_time: string;
  total_duration_minutes: number;
}
