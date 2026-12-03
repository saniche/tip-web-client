export interface NormalizedJob {
  id: string;
  title: string | null;
  company: string | null;
  location: string | null;
  postingDate: string | null;
  source: string | null;
}

export interface NormalizedJobFilters {
  title?: string;
  company?: string;
  location?: string;
  source?: string;
}

export interface NormalizedJobQuery extends NormalizedJobFilters {
  page: number;
  limit: number;
}

export interface NormalizedJobsResponse {
  items: NormalizedJob[];
  limit: number;
  total: number;
  page: number;
}

export interface NormalizedJobsPage {
  items: NormalizedJob[];
  limit: number;
  total: number;
  page: number;
}

export interface NormalizedJobDetail {
  id: string;
  url: string | null;
  title: string | null;
  company: string | null;
  location: string | null;
  salary: string | number | null;
  source: string | null;
  postingDate: string | null;
  summary: string | null;
  keyResponsibilities: string | string[] | null;
  requirements: string[];
  desirables: string[];
  requirementCriteria: JobCriterion[];
  desirableCriteria: JobCriterion[];
  salaryDetails: SalaryDetails | null;
  postingLanguage: string | null;
  seniority: Seniority | null;
  employmentType: EmploymentType | null;
  workMode: WorkMode | null;
  toolsAndTechnologies: string[] | null;
  additionals: string[] | null;
  status: string;
  submitterId: string | null;
  createdAt: string | null;
  hasWriteAccess: boolean;
  isInterested: boolean | null;
  isApplied: boolean | null;
}

export interface NormalizedJobHeaderUpdate {
  company: string | null;
  location: string | null;
  salary: string | null;
  source: string | null;
}

export const CRITERION_CATEGORIES = [
  'education',
  'certification_licence',
  'experience',
  'skill',
  'language',
  'work_authorization',
  'clearance',
  'availability',
  'other',
] as const;
export type CriterionCategory = (typeof CRITERION_CATEGORIES)[number];

export const SALARY_PERIODS = ['hour', 'day', 'week', 'month', 'year', 'unspecified'] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];

export const SENIORITIES = [
  'intern',
  'junior',
  'intermediate',
  'senior',
  'lead',
  'manager',
  'director',
  'executive',
  'unspecified',
] as const;
export type Seniority = (typeof SENIORITIES)[number];

export const EMPLOYMENT_TYPES = [
  'full_time',
  'part_time',
  'contract',
  'temporary',
  'internship',
  'freelance',
  'unspecified',
] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const WORK_MODES = ['onsite', 'hybrid', 'remote', 'unspecified'] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export interface JobCriterion {
  text: string;
  category: CriterionCategory;
  minYears: number | null;
  hardConstraint: boolean;
}

export interface SalaryDetails {
  min: number | null;
  max: number | null;
  currency: string | null;
  period: SalaryPeriod;
}

export function parseEnumValue<T extends string>(values: readonly T[], value: unknown): T | null {
  return typeof value === 'string' && (values as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

export function parseStringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Reads typed criteria; falls back to the flat text list (as uncategorized, optional criteria)
 * when the API omitted them.
 */
export function parseCriteria(
  value: unknown,
  flatList: string[],
  allowHardConstraint: boolean,
): JobCriterion[] {
  if (!Array.isArray(value)) {
    return flatList.map((text) => ({
      text,
      category: 'other',
      minYears: null,
      hardConstraint: false,
    }));
  }

  return value.flatMap((item: unknown): JobCriterion[] => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      return [];
    }
    const record = item as Record<string, unknown>;
    const text = typeof record['text'] === 'string' ? record['text'].trim() : '';
    if (!text) {
      return [];
    }
    const minYears = record['min_years'] ?? record['minYears'];
    const hardConstraint = record['hard_constraint'] ?? record['hardConstraint'];
    return [
      {
        text,
        category: parseEnumValue(CRITERION_CATEGORIES, record['category']) ?? 'other',
        minYears:
          typeof minYears === 'number' &&
          Number.isInteger(minYears) &&
          minYears >= 1 &&
          minYears <= 40
            ? minYears
            : null,
        hardConstraint: allowHardConstraint && hardConstraint === true,
      },
    ];
  });
}

export function parseSalaryDetails(value: unknown): SalaryDetails | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const amount = (entry: unknown): number | null =>
    typeof entry === 'number' && Number.isFinite(entry) ? entry : null;
  const min = amount(record['min']);
  const max = amount(record['max']);
  if (min === null && max === null) {
    return null;
  }
  const currency =
    typeof record['currency'] === 'string' && record['currency'].trim()
      ? record['currency'].trim().toUpperCase()
      : null;
  return {
    min,
    max,
    currency,
    period: parseEnumValue(SALARY_PERIODS, record['period']) ?? 'unspecified',
  };
}
