export interface IAddress {
  id: string;
  userId: string;
  type: 'billing' | 'shipping' | 'both';
  isDefault: boolean;
  label: string | null;
  fullName: string | null;
  phone: string | null;
  country: string | null;
  province: string | null;
  city: string | null;
  district: string | null;
  postalCode: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}
