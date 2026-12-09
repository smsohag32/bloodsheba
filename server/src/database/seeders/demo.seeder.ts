import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Transaction } from 'sequelize';
import type { BloodGroup } from '../../shared/domain.js';
import { toPoint, type LatLng } from '../geo.js';
import type { Models } from '../models.js';
import { PASSWORD_HASH_ROUNDS } from './admin.seeder.js';

/**
 * Development-only sample data so the UI and API have something to show.
 * Every record is labelled "Demo" and uses fictional names and phone numbers.
 * Locations are generic Dhaka neighbourhoods; no real hospital is impersonated.
 * Runs once: it is skipped if the demo organization already exists.
 */

const DEMO_ORG_SLUG = 'demo-university-blood-club';

const DEMO_DONORS: { name: string; group: BloodGroup; at: LatLng }[] = [
  { name: 'Demo Donor Dhanmondi', group: 'A+', at: { lat: 23.7465, lng: 90.376 } },
  { name: 'Demo Donor Mirpur', group: 'B+', at: { lat: 23.8223, lng: 90.3654 } },
  { name: 'Demo Donor Uttara', group: 'O+', at: { lat: 23.8759, lng: 90.3795 } },
  { name: 'Demo Donor Gulshan', group: 'AB+', at: { lat: 23.7925, lng: 90.4078 } },
  { name: 'Demo Donor Mohammadpur', group: 'O-', at: { lat: 23.7662, lng: 90.3589 } },
  { name: 'Demo Donor Motijheel', group: 'A-', at: { lat: 23.733, lng: 90.4172 } },
  { name: 'Demo Donor Badda', group: 'B-', at: { lat: 23.7806, lng: 90.4261 } },
  { name: 'Demo Donor Banani', group: 'AB-', at: { lat: 23.7937, lng: 90.4066 } },
];

const HOSPITAL_LOCATION: LatLng = { lat: 23.7516, lng: 90.3933 };

const nullUserFields = {
  email: null,
  emailVerifiedAt: null,
  idVerifiedAt: null,
  lastLoginAt: null,
  suspendedAt: null,
  suspensionReason: null,
  deletedAt: null,
} as const;

export async function seedDemo(models: Models, transaction: Transaction): Promise<string> {
  const { Organization, OrganizationMember, User, DonorProfile, BloodBank, BloodInventory, BloodRequest } =
    models;

  if (await Organization.findOne({ where: { slug: DEMO_ORG_SLUG }, paranoid: false, transaction })) {
    return 'skipped (demo data already present)';
  }

  const division = await models.Division.findOne({ where: { nameEn: 'Dhaka' }, transaction });
  const district = await models.District.findOne({ where: { nameEn: 'Dhaka' }, transaction });
  if (!division || !district) throw new Error('Run the geo seeder before demo data.');
  const area = { divisionId: division.id, districtId: district.id, upazilaId: null };

  const password = process.env.SEED_DEMO_PASSWORD || randomBytes(9).toString('base64url');
  const passwordHash = await bcrypt.hash(password, PASSWORD_HASH_ROUNDS);
  const now = new Date();

  const donors: InstanceType<Models['User']>[] = [];
  for (const [index, donor] of DEMO_DONORS.entries()) {
    const user = await User.create(
      {
        ...nullUserFields,
        fullName: donor.name,
        // +8801700000xxx: a fictional block used only for demo accounts.
        phone: `+8801700000${String(index + 1).padStart(3, '0')}`,
        passwordHash,
        phoneVerifiedAt: now,
      },
      { transaction },
    );
    await DonorProfile.create(
      {
        ...area,
        userId: user.id,
        bloodGroup: donor.group,
        gender: null,
        dateOfBirth: null,
        weightKg: null,
        addressLine: null,
        location: toPoint(donor.at),
        lastDonatedAt: null,
        nextEligibleAt: null,
        deferralReason: null,
        deferralUntil: null,
        regularDonorVerifiedAt: null,
        deletedAt: null,
      },
      { transaction },
    );
    donors.push(user);
  }

  const club = await Organization.create(
    {
      ...area,
      slug: DEMO_ORG_SLUG,
      name: 'Demo University Blood Club',
      type: 'university_club',
      description: 'Sample organization for development.',
      email: null,
      phone: null,
      website: null,
      logoKey: null,
      address: null,
      status: 'active',
      verifiedAt: now,
      createdById: donors[0]!.id,
      deletedAt: null,
    },
    { transaction },
  );
  await OrganizationMember.bulkCreate(
    donors.map((user, index) => ({
      organizationId: club.id,
      userId: user.id,
      role: index === 0 ? ('owner' as const) : ('member' as const),
      memberCode: null,
      joinedAt: now,
      endorsedAt: index === 0 ? null : now,
      endorsedById: index === 0 ? null : donors[0]!.id,
    })),
    { transaction },
  );

  const hospitalOrg = await Organization.create(
    {
      ...area,
      slug: 'demo-general-hospital',
      name: 'Demo General Hospital',
      type: 'hospital',
      description: 'Sample hospital for development.',
      email: null,
      phone: null,
      website: null,
      logoKey: null,
      address: 'Demo Road, Dhaka',
      status: 'active',
      verifiedAt: now,
      createdById: null,
      deletedAt: null,
    },
    { transaction },
  );
  const bank = await BloodBank.create(
    {
      ...area,
      organizationId: hospitalOrg.id,
      name: 'Demo General Hospital Blood Bank',
      licenseNumber: null,
      phone: null,
      email: null,
      address: 'Demo Road, Dhaka',
      location: toPoint(HOSPITAL_LOCATION),
      isOpen24h: true,
      deletedAt: null,
    },
    { transaction },
  );

  const day = 24 * 60 * 60 * 1000;
  await BloodInventory.bulkCreate(
    (['A+', 'B+', 'O+', 'O-'] as const).map((group, index) => ({
      bloodBankId: bank.id,
      donationLogId: null,
      bagNumber: `DEMO-${group.replace('+', 'P').replace('-', 'N')}-${index + 1}`,
      bloodGroup: group,
      component: 'packed_rbc' as const,
      quantity: index + 1,
      volumeMl: null,
      collectedAt: new Date(now.getTime() - 5 * day),
      expiresAt: new Date(now.getTime() + (30 + index * 5) * day),
      notes: 'Demo stock',
    })),
    { transaction },
  );

  await BloodRequest.create(
    {
      ...area,
      requesterId: donors[1]!.id,
      patientName: 'Demo Patient',
      patientAge: null,
      patientGender: null,
      medicalCondition: null,
      bloodGroup: 'O-',
      component: 'whole_blood',
      unitsRequired: 2,
      hospitalName: 'Demo General Hospital',
      bloodBankId: bank.id,
      hospitalAddress: 'Demo Road, Dhaka',
      location: toPoint(HOSPITAL_LOCATION),
      urgency: 'urgent',
      requiredBy: new Date(now.getTime() + day),
      contactPhone: donors[1]!.phone,
      prescriptionFileKey: null,
      lastEscalatedAt: null,
      fulfilledAt: null,
      expiredAt: null,
      cancelledAt: null,
      cancellationReason: null,
      chatArchivedAt: null,
      idempotencyKey: null,
      deletedAt: null,
    },
    { transaction },
  );

  const passwordNote = process.env.SEED_DEMO_PASSWORD
    ? 'password from SEED_DEMO_PASSWORD'
    : `generated password: ${password}`;
  return `${donors.length} demo donors (+8801700000001…008, ${passwordNote}), 2 organizations, 1 blood bank, 1 open request`;
}
