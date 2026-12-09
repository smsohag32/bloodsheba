import type { Transaction } from 'sequelize';
import type { Models } from '../models.js';
import { BANGLADESH_DIVISIONS } from './data/bangladesh-geo.js';

/** Upserts divisions and districts. Safe to run repeatedly. */
export async function seedGeo({ Division, District }: Models, transaction: Transaction): Promise<string> {
  await Division.bulkCreate(
    BANGLADESH_DIVISIONS.map((d) => ({ nameEn: d.en, nameBn: d.bn })),
    { updateOnDuplicate: ['nameBn', 'updatedAt'], transaction },
  );

  const divisions = await Division.findAll({ transaction });
  const divisionIdByName = new Map(divisions.map((d) => [d.nameEn, d.id]));

  const districtRows = BANGLADESH_DIVISIONS.flatMap((division) => {
    const divisionId = divisionIdByName.get(division.en);
    if (divisionId === undefined) throw new Error(`Division not found after upsert: ${division.en}`);
    return division.districts.map((district) => ({
      divisionId,
      nameEn: district.en,
      nameBn: district.bn,
    }));
  });
  await District.bulkCreate(districtRows, { updateOnDuplicate: ['nameBn', 'updatedAt'], transaction });

  return `${divisions.length} divisions, ${districtRows.length} districts`;
}
