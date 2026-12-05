import { describe, expect, it } from 'vitest';
import { JOB_LABELS } from '../i18n/job-labels';
import { SalaryDetails } from '../models/normalized-job';
import { formatSalary } from './salary-format';

const en = JOB_LABELS.en;
const fr = JOB_LABELS.fr;

function details(overrides: Partial<SalaryDetails>): SalaryDetails {
  return { min: 45, max: 52, currency: 'CAD', period: 'hour', ...overrides };
}

/** Intl may use narrow or regular no-break spaces as group separators. */
function normalizeSpaces(value: string): string {
  return value.replace(/[  ]/g, ' ');
}

describe('formatSalary', () => {
  it('formats a range with currency and period', () => {
    expect(formatSalary(details({}), null, 'en-CA', en)).toBe('45–52 CAD / hour');
  });

  it('shows a single value when min equals max', () => {
    expect(
      formatSalary(details({ min: 60000, max: 60000, period: 'year' }), null, 'en-US', en),
    ).toBe('60,000 CAD / year');
  });

  it('shows a single value when only one bound is known', () => {
    expect(formatSalary(details({ min: null, max: 30 }), null, 'en-US', en)).toBe('30 CAD / hour');
    expect(formatSalary(details({ min: 25, max: null }), null, 'en-US', en)).toBe('25 CAD / hour');
  });

  it('orders a reversed range', () => {
    expect(formatSalary(details({ min: 52, max: 45 }), null, 'en-US', en)).toBe('45–52 CAD / hour');
  });

  it('omits the period when it is unspecified and the currency when it is unknown', () => {
    expect(
      formatSalary(details({ currency: null, period: 'unspecified' }), null, 'en-US', en),
    ).toBe('45–52');
  });

  it('uses locale-aware numbers and translated periods', () => {
    expect(
      normalizeSpaces(
        formatSalary(
          details({ min: 55000.5, max: 70000, currency: 'EUR', period: 'year' }),
          null,
          'fr-FR',
          fr,
        ),
      ),
    ).toBe('55 000,5–70 000 EUR / an');
    expect(formatSalary(details({ period: 'month' }), null, 'fr-CA', fr)).toBe('45–52 CAD / mois');
  });

  it('falls back to the raw salary text', () => {
    expect(formatSalary(null, ' $40 an hour ', 'en-US', en)).toBe('$40 an hour');
    expect(formatSalary(null, 150000, 'en-US', en)).toBe('150000');
    expect(
      formatSalary({ min: null, max: null, currency: 'CAD', period: 'hour' }, 'DOE', 'en-US', en),
    ).toBe('DOE');
  });

  it('shows a dash when no salary is known', () => {
    expect(formatSalary(null, null, 'en-US', en)).toBe('—');
    expect(formatSalary(null, '   ', 'en-US', en)).toBe('—');
  });
});
