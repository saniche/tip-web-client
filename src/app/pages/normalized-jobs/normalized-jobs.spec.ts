import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TipApi } from '../../core/api/tip-api';
import { NormalizedJob, NormalizedJobsPage } from '../../core/models/normalized-job';
import { MatchingStore } from '../../core/state/matching-store';
import { AuthStore } from '../../core/state/auth-store';
import { NormalizedJobs } from './normalized-jobs';

const jobs: NormalizedJob[] = [
  {
    id: 'job-1',
    title: 'Senior Engineer',
    company: 'Northwind',
    location: 'Remote',
    postingDate: '2026-10-13',
    source: 'Acme',
  },
  {
    id: 'job-2',
    title: null,
    company: 'Contoso',
    location: '',
    postingDate: null,
    source: 'Example',
  },
];

const jobsPage: NormalizedJobsPage = {
  items: jobs,
  limit: 20,
  total: 2,
  page: 1,
};

describe('NormalizedJobs', () => {
  let fixture: ComponentFixture<NormalizedJobs>;
  let api: { listNormalizedJobs: ReturnType<typeof vi.fn> };
  let router: { navigate: ReturnType<typeof vi.fn> };
  let matchingStore: MatchingStore;
  let queryParams: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(async () => {
    const records = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => records.get(key) ?? null,
      setItem: (key: string, value: string) => records.set(key, value),
      removeItem: (key: string) => records.delete(key),
    });
    api = { listNormalizedJobs: vi.fn(() => of(jobsPage)) };
    router = { navigate: vi.fn().mockResolvedValue(true) };
    queryParams = new BehaviorSubject(convertToParamMap({}));

    await TestBed.configureTestingModule({
      imports: [NormalizedJobs],
      providers: [
        { provide: TipApi, useValue: api },
        { provide: AuthStore, useValue: { authSession: () => ({ sessionKey: 'token', user: { email: 'test@example.test' } }) } },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: queryParams.asObservable(),
            get snapshot() {
              return { queryParamMap: queryParams.value };
            },
          },
        },
        { provide: Router, useValue: router },
      ],
    }).compileComponents();
    matchingStore = TestBed.inject(MatchingStore);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function render(): ComponentFixture<NormalizedJobs> {
    fixture = TestBed.createComponent(NormalizedJobs);
    fixture.detectChanges();
    return fixture;
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function buttonContaining(text: string): HTMLButtonElement {
    return Array.from(root().querySelectorAll('button')).find((button) =>
      button.textContent?.includes(text),
    )!;
  }

  it('links to the normalize job page', () => {
    render();

    const link = root().querySelector<HTMLAnchorElement>('[data-testid="normalize-link"]');
    expect(link).toBeTruthy();
  });

  it('adds a selected normalized job to a matching session without an API call', () => {
    render();

    const button = root().querySelector<HTMLButtonElement>(
      '[data-testid="add-to-matching-job-1"]',
    );
    button?.click();

    expect(matchingStore.session()?.selectedJobs).toEqual([
      {
        jobId: 'job-1',
        title: 'Senior Engineer',
        company: 'Northwind',
        location: 'Remote',
        source: 'Acme',
        entrySources: ['normalized-jobs'],
        interestState: 'unknown',
      },
    ]);
    expect(api.listNormalizedJobs).toHaveBeenCalledTimes(1);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('marks a job as in session after it is added and prevents adding it twice', () => {
    render();
    const selector = '[data-testid="add-to-matching-job-1"]';
    root().querySelector<HTMLButtonElement>(selector)!.click();
    fixture.detectChanges();

    const button = root().querySelector<HTMLButtonElement>(selector)!;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('In matching');
    expect(root().querySelector('.job-card--in-session .job-card__title')!.textContent).toContain('Senior Engineer');
    expect(root().querySelectorAll('.job-card--in-session')).toHaveLength(1);
  });

  it('loads the default page and renders each job field in service order', () => {
    render();

    expect(api.listNormalizedJobs).toHaveBeenCalledWith({ page: 1, limit: 20 });
    const rows = root().querySelectorAll<HTMLElement>('.job-card');
    expect(Array.from(rows).map((row) => row.querySelector('.job-card__title')!.textContent!.trim())).toEqual([
      'Senior Engineer',
      '—',
    ]);
    expect(rows[0].textContent).toContain('Senior Engineer');
    expect(rows[0].textContent).toContain('Northwind');
    expect(rows[0].textContent).toContain('Remote');
    expect(rows[0].textContent).toContain('2026-10-13');
    expect(rows[0].textContent).toContain('Acme');
    expect(rows[1].textContent).toContain('—');
  });

  it('submits trimmed filters and resets the requested page', () => {
    render();
    const title = root().querySelector<HTMLInputElement>('#job-title-filter')!;
    title.value = ' Senior Engineer ';
    title.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    root()
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    expect(router.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: {
          title: 'Senior Engineer',
          company: null,
          location: null,
          source: null,
          page: 1,
        },
        queryParamsHandling: 'merge',
      }),
    );
  });

  it('restores filters and pagination from the URL', () => {
    queryParams.next(convertToParamMap({ title: 'Engineer', page: '3', limit: '5' }));

    render();

    expect(api.listNormalizedJobs).toHaveBeenCalledWith({
      title: 'Engineer',
      page: 3,
      limit: 5,
    });
  });

  it('shows a correction path for invalid pagination input', () => {
    render();
    const pageInput = root().querySelector<HTMLInputElement>('#job-page-number')!;
    pageInput.value = '0';
    pageInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    buttonContaining('Go to page').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Page must be a positive whole number.');
    expect(buttonContaining('Reset pagination')).toBeTruthy();
    expect(api.listNormalizedJobs).toHaveBeenCalledTimes(1);
  });

  it('shows an empty state and provides a path back from an out-of-range page', () => {
    api.listNormalizedJobs.mockReturnValue(of({ items: [], limit: 10, total: 25, page: 4 }));
    queryParams.next(convertToParamMap({ page: '4', limit: '10' }));

    render();
    expect(fixture.nativeElement.textContent).toContain(
      'This page is outside the available results.',
    );

    buttonContaining('Go to the last available page').click();

    expect(router.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { page: 3, limit: 10 } }),
    );
  });

  it('retries a failed request for the current query', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    api.listNormalizedJobs
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValueOnce(of(jobsPage));

    render();
    expect(fixture.nativeElement.textContent).toContain('Unable to load normalized jobs.');

    buttonContaining('Retry').click();
    fixture.detectChanges();

    expect(api.listNormalizedJobs).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelectorAll('.job-card')).toHaveLength(2);
  });

  it('does not present results from a superseded request', () => {
    const pendingResponses: Subject<NormalizedJobsPage>[] = [];
    api.listNormalizedJobs.mockImplementation(() => {
      const response = new Subject<NormalizedJobsPage>();
      pendingResponses.push(response);
      return response;
    });

    render();
    queryParams.next(convertToParamMap({ title: 'new query' }));
    expect(pendingResponses).toHaveLength(2);

    pendingResponses[0].next({
      items: [{ ...jobs[0], id: 'stale-job', title: 'Stale result' }],
      limit: 20,
      total: 1,
      page: 1,
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Stale result');

    pendingResponses[1].next({
      items: [{ ...jobs[0], id: 'current-job', title: 'Current result' }],
      limit: 20,
      total: 1,
      page: 1,
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Current result');
  });

  it('rejects results with a missing job identifier', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    api.listNormalizedJobs.mockReturnValue(
      of({
        ...jobsPage,
        items: [{ ...jobs[0], id: ' ' }],
      }),
    );

    render();

    expect(fixture.nativeElement.textContent).toContain(
      'The service returned a job without a valid identifier.',
    );
    expect(fixture.nativeElement.querySelectorAll('.job-card')).toHaveLength(0);
  });
});
