import { describe, expect, it } from 'vitest';
import {
  CRITERION_CATEGORIES,
  EMPLOYMENT_TYPES,
  SALARY_PERIODS,
  SENIORITIES,
  WORK_MODES,
} from '../models/normalized-job';
import { describeNormalizationError } from '../models/normalization';
import { JOB_LABELS, resolveJobLabelLanguage } from './job-labels';

describe('job labels', () => {
  it('resolves French for any French locale and English otherwise', () => {
    expect(resolveJobLabelLanguage('fr')).toBe('fr');
    expect(resolveJobLabelLanguage('fr-CA')).toBe('fr');
    expect(resolveJobLabelLanguage('en-US')).toBe('en');
    expect(resolveJobLabelLanguage('de-DE')).toBe('en');
    expect(resolveJobLabelLanguage(null)).toBe('en');
  });

  it.each(['en', 'fr'] as const)('has a non-empty %s label for every API value', (language) => {
    const labels = JOB_LABELS[language];
    const specified = <T extends string>(values: readonly T[]) =>
      values.filter((value): value is Exclude<T, 'unspecified'> => value !== 'unspecified');

    for (const category of CRITERION_CATEGORIES) expect(labels.categories[category]).toBeTruthy();
    for (const value of specified(SENIORITIES)) expect(labels.seniorities[value]).toBeTruthy();
    for (const value of specified(EMPLOYMENT_TYPES))
      expect(labels.employmentTypes[value]).toBeTruthy();
    for (const value of specified(WORK_MODES)) expect(labels.workModes[value]).toBeTruthy();
    for (const value of specified(SALARY_PERIODS)) expect(labels.salaryPeriods[value]).toBeTruthy();
  });

  it('pluralizes minimum years', () => {
    expect(JOB_LABELS.en.minYears(1)).toBe('1+ year');
    expect(JOB_LABELS.en.minYears(5)).toBe('5+ years');
    expect(JOB_LABELS.fr.minYears(1)).toBe('1+ an');
    expect(JOB_LABELS.fr.minYears(5)).toBe('5+ ans');
  });
});

describe('describeNormalizationError', () => {
  it('extracts the reason of a "not a single job posting" rejection', () => {
    expect(describeNormalizationError('Not a single job posting: expired ad.')).toEqual({
      kind: 'not-a-job-posting',
      reason: 'expired ad',
    });
  });

  it('treats any other error as generic', () => {
    expect(describeNormalizationError('Job normalization failed')).toEqual({
      kind: 'generic',
      message: 'Job normalization failed',
    });
    expect(describeNormalizationError(null)).toEqual({ kind: 'generic', message: null });
  });
});
