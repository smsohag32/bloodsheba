/** Shared domain enums mirrored from the BloodSheba API contract. */
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const BLOOD_COMPONENTS = [
  { value: 'whole_blood', label: 'Whole Blood' },
  { value: 'packed_rbc', label: 'Packed RBC' },
  { value: 'platelets', label: 'Platelets' },
  { value: 'plasma', label: 'Plasma' },
] as const;
export type BloodComponent = (typeof BLOOD_COMPONENTS)[number]['value'];

export const URGENCY_LEVELS = [
  { value: 'critical', label: 'Critical (Immediate)' },
  { value: 'urgent', label: 'Urgent (Within hours)' },
  { value: 'standard', label: 'Standard (Planned)' },
] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number]['value'];

export const SEARCH_RADII_KM = [5, 10, 25, 50] as const;

/** Default map center (Dhaka) used before browser geolocation is granted. */
export const DEFAULT_BD_CENTER = { lat: 23.7259, lng: 90.3976 } as const;
