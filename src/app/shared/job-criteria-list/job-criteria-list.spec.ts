import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { JOB_LABELS, JobLabels } from '../../core/i18n/job-labels';
import { JobCriterion } from '../../core/models/normalized-job';
import { JobCriteriaList } from './job-criteria-list';

const criteria: JobCriterion[] = [
  {
    text: 'Valid nursing licence',
    category: 'certification_licence',
    minYears: null,
    hardConstraint: true,
  },
  { text: 'Acute care', category: 'experience', minYears: 3, hardConstraint: false },
  { text: 'Team player', category: 'other', minYears: null, hardConstraint: false },
];

function render(items: JobCriterion[], showMandatory = true, language: 'en' | 'fr' = 'en') {
  TestBed.configureTestingModule({
    imports: [JobCriteriaList],
    providers: [
      {
        provide: JobLabels,
        useValue: { language, locale: language, labels: JOB_LABELS[language] },
      },
    ],
  });
  const fixture = TestBed.createComponent(JobCriteriaList);
  fixture.componentRef.setInput('criteria', items);
  fixture.componentRef.setInput('showMandatory', showMandatory);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

function badge(item: Element, kind: string): string | undefined {
  return item
    .querySelector(`[data-testid="criterion-${kind}"]`)
    ?.textContent?.replace(/\s+/g, ' ')
    .trim();
}

describe('JobCriteriaList', () => {
  it('renders the mandatory badge, years and category label as text', () => {
    const items = render(criteria).querySelectorAll('[data-testid="criterion"]');

    expect(items).toHaveLength(3);
    expect(badge(items[0], 'mandatory')).toBe('Mandatory');
    expect(badge(items[0], 'category')).toBe('Category: Certification or licence');
    expect(badge(items[1], 'mandatory')).toBeUndefined();
    expect(badge(items[1], 'years')).toBe('3+ years');
    expect(badge(items[1], 'category')).toBe('Category: Experience');
    expect(badge(items[2], 'category')).toBeUndefined();
  });

  it('never shows a mandatory badge when showMandatory is false', () => {
    const root = render(criteria, false);

    expect(root.querySelector('[data-testid="criterion-mandatory"]')).toBeNull();
    expect(root.querySelector('[data-testid="criterion-years"]')).toBeTruthy();
  });

  it('renders French labels', () => {
    const items = render(criteria, true, 'fr').querySelectorAll('[data-testid="criterion"]');

    expect(badge(items[0], 'mandatory')).toBe('Obligatoire');
    expect(badge(items[0], 'category')).toBe('Catégorie: Certification ou permis');
    expect(badge(items[1], 'years')).toBe('3+ ans');
  });

  it('shows an explicit empty state', () => {
    expect(render([]).textContent).toContain('None listed.');
  });
});
