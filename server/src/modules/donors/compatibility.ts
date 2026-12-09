import type { BloodComponent, BloodGroup } from '../../shared/domain.js';

export const CLINICAL_COMPATIBILITY_DISCLAIMER =
  'Automated blood group matching is for donor discovery only and is never a substitute for clinical blood typing, crossmatching, or hospital medical approval.';

export type CompatibilityMatrix = Record<BloodComponent, Record<BloodGroup, readonly BloodGroup[]>>;

const RBC_COMPATIBILITY: Record<BloodGroup, readonly BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O+', 'O-'],
  'A-': ['A-', 'O-'],
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-'],
};

const PLASMA_COMPATIBILITY: Record<BloodGroup, readonly BloodGroup[]> = {
  'AB+': ['AB+', 'AB-'],
  'AB-': ['AB-', 'AB+'],
  'A+': ['A+', 'A-', 'AB+', 'AB-'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'B+': ['B+', 'B-', 'AB+', 'AB-'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

const PLATELET_COMPATIBILITY: Record<BloodGroup, readonly BloodGroup[]> = {
  'O-': ['O-', 'A-', 'B-', 'AB-'],
  'O+': ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],
  'A-': ['A-', 'AB-'],
  'A+': ['A+', 'A-', 'AB+', 'AB-'],
  'B-': ['B-', 'AB-'],
  'B+': ['B+', 'B-', 'AB+', 'AB-'],
  'AB-': ['AB-'],
  'AB+': ['AB+', 'AB-'],
};

export const DEFAULT_COMPATIBILITY_MATRIX: CompatibilityMatrix = {
  whole_blood: RBC_COMPATIBILITY,
  packed_rbc: RBC_COMPATIBILITY,
  plasma: PLASMA_COMPATIBILITY,
  platelets: PLATELET_COMPATIBILITY,
};

export interface CompatibilityLookupResult {
  recipientBloodGroup: BloodGroup;
  component: BloodComponent;
  exactMatchGroup: BloodGroup;
  donorBloodGroups: BloodGroup[];
  includesCompatible: boolean;
  disclaimer: string;
}

export function getCompatibleDonorGroups(
  recipientBloodGroup: BloodGroup,
  component: BloodComponent,
  includeCompatible = false,
  matrix: CompatibilityMatrix = DEFAULT_COMPATIBILITY_MATRIX,
): CompatibilityLookupResult {
  const donorBloodGroups: BloodGroup[] = includeCompatible
    ? [...matrix[component][recipientBloodGroup]]
    : [recipientBloodGroup];

  return {
    recipientBloodGroup,
    component,
    exactMatchGroup: recipientBloodGroup,
    donorBloodGroups,
    includesCompatible: includeCompatible,
    disclaimer: CLINICAL_COMPATIBILITY_DISCLAIMER,
  };
}

export function isDonorCompatible(
  donorBloodGroup: BloodGroup,
  recipientBloodGroup: BloodGroup,
  component: BloodComponent,
  matrix: CompatibilityMatrix = DEFAULT_COMPATIBILITY_MATRIX,
): boolean {
  return matrix[component][recipientBloodGroup].includes(donorBloodGroup);
}
