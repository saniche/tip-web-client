import { JobLabelSet } from '../i18n/job-labels';
import { SalaryDetails } from '../models/normalized-job';

const EMPTY = '—';

/**
 * Formats structured salary details ("45–52 CAD / hour"), falling back to the raw salary text.
 */
export function formatSalary(
  details: SalaryDetails | null,
  rawSalary: string | number | null,
  locale: string,
  labels: JobLabelSet,
): string {
  if (details && (details.min !== null || details.max !== null)) {
    const format = (value: number): string => {
      try {
        return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
      } catch {
        return String(value);
      }
    };
    const { min, max } = details;
    const amount =
      min !== null && max !== null && min !== max
        ? `${format(Math.min(min, max))}–${format(Math.max(min, max))}`
        : format((min ?? max) as number);
    const currency = details.currency ? ` ${details.currency}` : '';
    const period =
      details.period === 'unspecified' ? '' : ` / ${labels.salaryPeriods[details.period]}`;
    return `${amount}${currency}${period}`;
  }

  if (typeof rawSalary === 'number') {
    return String(rawSalary);
  }
  return rawSalary?.trim() || EMPTY;
}
