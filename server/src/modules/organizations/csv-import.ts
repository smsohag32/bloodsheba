import { z } from 'zod';
import { normalizePhone } from '../../common/phone.js';
import { BLOOD_GROUPS, type BloodGroup } from '../../shared/domain.js';

export interface ParsedDonorCsvRow {
  rowNumber: number;
  fullName: string;
  phone: string;
  bloodGroup: BloodGroup;
  email: string | null;
  memberCode: string | null;
}

export interface CsvRowError {
  rowNumber: number;
  errors: string[];
}

export interface CsvImportParseResult {
  validRows: ParsedDonorCsvRow[];
  errors: CsvRowError[];
  duplicateRows: Array<{ rowNumber: number; phone: string; reason: string }>;
  totalRows: number;
}

const csvRowSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().min(8, 'Phone number is required'),
  bloodGroup: z.enum(BLOOD_GROUPS, { message: 'Invalid blood group' }),
  email: z.string().trim().toLowerCase().email('Invalid email').optional().or(z.literal('')),
  memberCode: z.string().trim().max(50).optional().or(z.literal('')),
});

function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

const HEADER_ALIASES: Record<string, string> = {
  fullname: 'fullName',
  full_name: 'fullName',
  name: 'fullName',
  phone: 'phone',
  mobile: 'phone',
  bloodgroup: 'bloodGroup',
  blood_group: 'bloodGroup',
  email: 'email',
  membercode: 'memberCode',
  member_code: 'memberCode',
  studentid: 'memberCode',
  student_id: 'memberCode',
};

export function parseDonorCsv(
  csvText: string,
  existingPhones: ReadonlySet<string> = new Set(),
): CsvImportParseResult {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      validRows: [],
      errors: [{ rowNumber: 1, errors: ['CSV must contain a header row and at least one data row'] }],
      duplicateRows: [],
      totalRows: 0,
    };
  }

  const rawHeaders = splitCsvLine(lines[0]!);
  const headers = rawHeaders.map((h) => HEADER_ALIASES[h.toLowerCase().replace(/\s+/g, '')] ?? h);

  const validRows: ParsedDonorCsvRow[] = [];
  const errors: CsvRowError[] = [];
  const duplicateRows: Array<{ rowNumber: number; phone: string; reason: string }> = [];
  const seenInFile = new Set<string>();

  for (let i = 1; i < lines.length; i += 1) {
    const rowNumber = i + 1;
    const cols = splitCsvLine(lines[i]!);
    const rawObj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      rawObj[header] = cols[idx] ?? '';
    });

    const parsed = csvRowSchema.safeParse(rawObj);
    if (!parsed.success) {
      errors.push({
        rowNumber,
        errors: parsed.error.issues.map((issue) => `${issue.path.join('.') || 'row'}: ${issue.message}`),
      });
      continue;
    }

    const normalizedPhone = normalizePhone(parsed.data.phone);
    if (!normalizedPhone) {
      errors.push({ rowNumber, errors: ['phone: Invalid Bangladesh or E.164 phone number'] });
      continue;
    }

    if (seenInFile.has(normalizedPhone)) {
      duplicateRows.push({
        rowNumber,
        phone: normalizedPhone,
        reason: 'Duplicate phone number in CSV file',
      });
      continue;
    }

    if (existingPhones.has(normalizedPhone)) {
      duplicateRows.push({
        rowNumber,
        phone: normalizedPhone,
        reason: 'Already exists in organization roster',
      });
      continue;
    }

    seenInFile.add(normalizedPhone);
    validRows.push({
      rowNumber,
      fullName: parsed.data.fullName,
      phone: normalizedPhone,
      bloodGroup: parsed.data.bloodGroup,
      email: parsed.data.email || null,
      memberCode: parsed.data.memberCode || null,
    });
  }

  return {
    validRows,
    errors,
    duplicateRows,
    totalRows: lines.length - 1,
  };
}
