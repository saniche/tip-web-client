import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TipApi } from '../../core/api/tip-api';
import { NormalizedJobDetail as JobDetail } from '../../core/models/normalized-job';
import { MatchingStore } from '../../core/state/matching-store';
import { TailoredCvStore } from '../../core/state/tailored-cv-store';
import { NormalizedJobDetail } from './normalized-job-detail';

const detail: JobDetail = {
  id: 'job-1',
  url: 'https://example.com/job-1',
  title: 'Senior Engineer',
  company: 'Northwind',
  location: 'Remote',
  salary: '$150,000',
  source: 'career-site',
  postingDate: '2026-10-13',
  summary: 'A short summary of the role.',
  keyResponsibilities: 'First responsibility\n\nSecond responsibility',
  requirements: ['Registration with the CNO', '2+ years of acute care experience'],
  desirables: ['Bilingual (English/French)'],
  requirementCriteria: [
    {
      text: 'Registration with the CNO',
      category: 'certification_licence',
      minYears: null,
      hardConstraint: true,
    },
    {
      text: '2+ years of acute care experience',
      category: 'experience',
      minYears: 2,
      hardConstraint: false,
    },
  ],
  desirableCriteria: [
    {
      text: 'Bilingual (English/French)',
      category: 'language',
      minYears: null,
      hardConstraint: false,
    },
  ],
  salaryDetails: { min: 45, max: 52, currency: 'CAD', period: 'hour' },
  postingLanguage: 'en',
  seniority: 'intermediate',
  employmentType: 'full_time',
  workMode: 'onsite',
  toolsAndTechnologies: ['TypeScript'],
  additionals: ['Remote'],
  status: 'completed',
  submitterId: 'user-1',
  createdAt: '2026-10-13T12:00:00Z',
  hasWriteAccess: true,
  isInterested: false,
  isApplied: false,
};

describe('NormalizedJobDetail', () => {
  let fixture: ComponentFixture<NormalizedJobDetail>;
  let api: {
    getNormalizedJob: ReturnType<typeof vi.fn>;
    updateNormalizedJob: ReturnType<typeof vi.fn>;
    deleteNormalizedJob: ReturnType<typeof vi.fn>;
    addInterest: ReturnType<typeof vi.fn>;
    removeInterest: ReturnType<typeof vi.fn>;
    createApplication: ReturnType<typeof vi.fn>;
    updateApplicationStatus: ReturnType<typeof vi.fn>;
  };
  let matchingStore: { addJob: ReturnType<typeof vi.fn> };
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(async () => {
    api = {
      getNormalizedJob: vi.fn(() => of(detail)),
      updateNormalizedJob: vi.fn(() => of(detail)),
      deleteNormalizedJob: vi.fn(() => of(undefined)),
      addInterest: vi.fn(() => of(undefined)),
      removeInterest: vi.fn(() => of(undefined)),
      createApplication: vi.fn(() => of({ id: 'application-1', status: 'NotStarted' })),
      updateApplicationStatus: vi.fn(() => of(undefined)),
    };
    matchingStore = { addJob: vi.fn(() => true) };
    router = { navigateByUrl: vi.fn().mockResolvedValue(true) };
    params = new BehaviorSubject(convertToParamMap({ id: 'job-1' }));

    await TestBed.configureTestingModule({
      imports: [NormalizedJobDetail],
      providers: [
        { provide: TipApi, useValue: api },
        { provide: TailoredCvStore, useValue: { addJobFromDetail: vi.fn(() => 'added') } },
        { provide: MatchingStore, useValue: matchingStore },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { paramMap: params.asObservable() } },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function render(): void {
    fixture = TestBed.createComponent(NormalizedJobDetail);
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function button(text: string): HTMLButtonElement {
    return Array.from(root().querySelectorAll('button')).find((item) =>
      item.textContent?.includes(text),
    )!;
  }

  it('loads and renders all detail fields with a clickable non-email source', () => {
    render();

    expect(api.getNormalizedJob).toHaveBeenCalledWith('job-1');
    expect(root().textContent).toContain('Senior Engineer');
    expect(root().textContent).toContain('First responsibility');
    expect(root().textContent).toContain('TypeScript');
    expect(root().textContent).toContain('Completed');
    expect(root().querySelector('a[href="https://example.com/job-1"]')).toBeTruthy();
  }, 10_000);

  function article(heading: string): HTMLElement | undefined {
    return Array.from(root().querySelectorAll<HTMLElement>('article')).find((item) =>
      item.querySelector('h2')?.textContent?.includes(heading),
    );
  }

  function text(selector: string, scope: ParentNode = root()): string | undefined {
    return scope.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  it('renders the summary as a visible paragraph and text sections as line-item lists', () => {
    render();

    expect(root().querySelector('details')).toBeNull();
    expect(text('[data-testid="job-summary"] p')).toBe('A short summary of the role.');
    expect(root().querySelector('[data-testid="job-summary-placeholder"]')).toBeNull();

    expect(
      Array.from(article('Key responsibilities')?.querySelectorAll('li') ?? []).map((item) =>
        item.textContent?.trim(),
      ),
    ).toEqual(['First responsibility', 'Second responsibility']);

    expect(
      Array.from(article('Additional details')?.querySelectorAll('li') ?? []).map((item) =>
        item.textContent?.trim(),
      ),
    ).toEqual(['Remote']);
  });

  it('renders typed requirements with mandatory, years and category badges', () => {
    render();

    const items = root().querySelectorAll(
      '[data-testid="job-requirements"] [data-testid="criterion"]',
    );
    expect(items).toHaveLength(2);

    expect(items[0].textContent).toContain('Registration with the CNO');
    expect(text('[data-testid="criterion-mandatory"]', items[0])).toBe('Mandatory');
    expect(items[0].querySelector('[data-testid="criterion-years"]')).toBeNull();
    expect(text('[data-testid="criterion-category"]', items[0])).toBe(
      'Category: Certification or licence',
    );

    expect(items[1].querySelector('[data-testid="criterion-mandatory"]')).toBeNull();
    expect(text('[data-testid="criterion-years"]', items[1])).toBe('2+ years');
    expect(text('[data-testid="criterion-category"]', items[1])).toBe('Category: Experience');
  });

  it('renders desirables without a mandatory badge', () => {
    api.getNormalizedJob.mockReturnValue(
      of({
        ...detail,
        desirableCriteria: [
          { text: 'Bilingual', category: 'language', minYears: 3, hardConstraint: true },
        ],
      }),
    );
    render();

    const desirables = root().querySelector('[data-testid="job-desirables"]')!;
    expect(desirables.textContent).toContain('Bilingual');
    expect(desirables.querySelector('[data-testid="criterion-mandatory"]')).toBeNull();
    expect(text('[data-testid="criterion-years"]', desirables)).toBe('3+ years');
    expect(text('[data-testid="criterion-category"]', desirables)).toBe('Category: Language');
  });

  it('renders metadata chips with text labels and a formatted salary', () => {
    render();

    expect(text('[data-testid="chip-seniority"]')).toBe('Seniority: Intermediate');
    expect(text('[data-testid="chip-employment-type"]')).toBe('Employment type: Full-time');
    expect(text('[data-testid="chip-work-mode"]')).toBe('Work mode: On-site');
    expect(text('[data-testid="chip-posting-language"]')).toBe('Posting language: English');
    expect(text('[data-testid="job-salary"]')).toBe('45–52 CAD / hour');
  });

  it('hides chips whose value is unspecified', () => {
    api.getNormalizedJob.mockReturnValue(
      of({ ...detail, seniority: 'unspecified', workMode: 'unspecified' }),
    );
    render();

    expect(root().querySelector('[data-testid="chip-seniority"]')).toBeNull();
    expect(root().querySelector('[data-testid="chip-work-mode"]')).toBeNull();
    expect(root().querySelector('[data-testid="chip-employment-type"]')).toBeTruthy();
  });

  it('shows a placeholder and the original posting link when the summary is null', () => {
    api.getNormalizedJob.mockReturnValue(of({ ...detail, summary: null }));
    render();

    const placeholder = root().querySelector('[data-testid="job-summary-placeholder"]');
    expect(placeholder?.textContent).toContain(
      'No summary available - re-submit the posting to refresh it.',
    );
    expect(placeholder?.querySelector('a')?.getAttribute('href')).toBe('https://example.com/job-1');
  });

  it('renders a pre-v2 job without chips or empty badges', () => {
    api.getNormalizedJob.mockReturnValue(
      of({
        ...detail,
        summary: null,
        salary: '$40 an hour',
        requirementCriteria: [
          { text: 'BSc Nursing', category: 'other', minYears: null, hardConstraint: true },
          { text: 'Patient care', category: 'other', minYears: null, hardConstraint: false },
        ],
        desirableCriteria: [],
        salaryDetails: null,
        postingLanguage: null,
        seniority: null,
        employmentType: null,
        workMode: null,
      }),
    );
    render();

    expect(root().querySelector('.normalized-job-detail__chips')).toBeNull();
    expect(root().querySelector('[data-testid="criterion-category"]')).toBeNull();
    expect(root().querySelector('[data-testid="criterion-years"]')).toBeNull();
    expect(root().querySelectorAll('[data-testid="criterion-mandatory"]')).toHaveLength(1);
    root()
      .querySelectorAll('.badge')
      .forEach((badge) => expect(badge.textContent?.trim()).not.toBe(''));
    expect(text('[data-testid="job-desirables"]')).toContain('None listed.');
    expect(text('[data-testid="job-salary"]')).toBe('$40 an hour');
    expect(root().querySelector('[data-testid="job-summary-placeholder"]')).toBeTruthy();
  });

  it('does not make an email source URL clickable', () => {
    api.getNormalizedJob.mockReturnValue(
      of({ ...detail, source: 'EMAIL', url: 'https://example.com/email-job' }),
    );

    render();

    expect(root().querySelector('a[href="https://example.com/email-job"]')).toBeNull();
  });

  it('renders numeric detail values without calling string methods on them', () => {
    api.getNormalizedJob.mockReturnValue(of({ ...detail, salary: 150000, salaryDetails: null }));

    render();

    expect(root().textContent).toContain('150000');
  });

  it('hides write controls when the server denies write access', () => {
    api.getNormalizedJob.mockReturnValue(of({ ...detail, hasWriteAccess: false }));

    render();

    expect(root().textContent).not.toContain('Edit header');
    expect(root().textContent).not.toContain('Delete job');
  });

  it('updates only the editable header values and shows the saved result', () => {
    api.updateNormalizedJob.mockReturnValue(of({ ...detail, company: 'Fabrikam' }));
    render();
    button('Edit header').click();
    fixture.detectChanges();

    const company = root().querySelector<HTMLInputElement>('#job-detail-company')!;
    company.value = 'Fabrikam';
    company.dispatchEvent(new Event('input'));
    button('Save changes').click();
    fixture.detectChanges();

    expect(api.updateNormalizedJob).toHaveBeenCalledWith('job-1', {
      company: 'Fabrikam',
      location: 'Remote',
      salary: '$150,000',
      source: 'career-site',
    });
    expect(root().textContent).toContain('Fabrikam');
  });

  it('confirms deletion and returns to the normalized listing', () => {
    render();
    button('Delete job').click();
    fixture.detectChanges();
    button('Confirm deletion').click();

    expect(api.deleteNormalizedJob).toHaveBeenCalledWith('job-1');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/normalized-jobs');
  });

  it('keeps entered values and reports a failed update', () => {
    api.updateNormalizedJob.mockReturnValue(throwError(() => new Error('offline')));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render();
    button('Edit header').click();
    fixture.detectChanges();

    const company = root().querySelector<HTMLInputElement>('#job-detail-company')!;
    company.value = 'Fabrikam';
    company.dispatchEvent(new Event('input'));
    button('Save changes').click();
    fixture.detectChanges();

    expect(root().textContent).toContain('Unable to save these changes.');
    expect(root().querySelector<HTMLInputElement>('#job-detail-company')?.value).toBe('Fabrikam');
  });

  it('toggles interest status by adding and removing interest', () => {
    render();

    // Initial state: not interested -> button shows 'Add to interests'
    const addBtn = button('Add to interests');
    expect(addBtn).toBeTruthy();

    addBtn.click();
    fixture.detectChanges();

    expect(api.addInterest).toHaveBeenCalledWith('job-1');

    // State updated to interested -> button shows 'Remove from interests'
    const removeBtn = button('Remove from interests');
    expect(removeBtn).toBeTruthy();

    removeBtn.click();
    fixture.detectChanges();

    expect(api.removeInterest).toHaveBeenCalledWith('job-1');
  });

  it('initializes the toggle from the loaded interest status', () => {
    api.getNormalizedJob.mockReturnValue(of({ ...detail, isInterested: true }));
    render();

    expect(button('Remove from interests')).toBeTruthy();
    button('Remove from interests').click();

    expect(api.removeInterest).toHaveBeenCalledWith('job-1');
    expect(api.addInterest).not.toHaveBeenCalled();
  });

  it('does not offer an add action when the backend omits interest status', () => {
    api.getNormalizedJob.mockReturnValue(of({ ...detail, isInterested: null }));
    render();

    expect(button('Interest status unavailable').disabled).toBe(true);
    expect(root().textContent).toContain("Unable to determine this job's interest status");

    button('Interest status unavailable').click();
    expect(api.addInterest).not.toHaveBeenCalled();
    expect(api.removeInterest).not.toHaveBeenCalled();
  });

  it('renders the Management and Process action groups', () => {
    render();

    expect(
      root().querySelector('[aria-labelledby="job-management-actions"]')?.textContent,
    ).toContain('Management');
    expect(root().querySelector('[aria-labelledby="job-process-actions"]')?.textContent).toContain(
      'Process',
    );
  });

  it('displays an error message when interest toggle fails', () => {
    api.addInterest.mockReturnValue(throwError(() => new Error('Server error')));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render();
    button('Add to interests').click();
    fixture.detectChanges();

    expect(root().textContent).toContain('Unable to add interest');
  });
});
