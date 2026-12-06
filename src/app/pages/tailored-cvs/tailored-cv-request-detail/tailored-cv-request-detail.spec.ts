import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { TipApi } from '../../../core/api/tip-api';
import { TailoredCvStore } from '../../../core/state/tailored-cv-store';
import { TailoredCvRequestDetail } from './tailored-cv-request-detail';

const request = {
  id: 'request-1',
  status: 'partial',
  job_ids: ['job-1', 'job-2'],
  profile_id: 'profile-123',
  cv_mode: 'general',
  cover_letter: { enabled: true, mode: 'per_job' },
  output_language: 'English',
  created_at: '',
  documents: [
    { id: 'cv-1', kind: 'cv', filename: 'cv.docx', status: 'completed', job_ids: ['job-1', 'job-2'], warning: 'CV uses source profile content.' },
    { id: 'cv-2', kind: 'cv', filename: 'failed-cv.docx', status: 'failed', job_ids: ['job-2'], error: 'CV generation failed.' },
    { id: 'letter-1', kind: 'cover_letter', filename: 'letter-1.docx', status: 'completed', job_ids: ['job-1'] },
    { id: 'letter-2', kind: 'cover_letter', filename: 'letter-2.docx', status: 'failed', job_ids: ['job-2'], error: 'Letter generation failed.' },
  ],
};

function createStoreMock() {
  return {
    sessionCoordinator: { session: { storageError: signal(null) }, warning: signal(null) },
    accepted: signal(null),
    detailLoading: signal(false),
    detailError: signal(null),
    detail: signal(request),
    process: signal(null),
    trackingWarning: signal(null),
    documentError: signal(null),
    submitting: signal(false),
    submissionUncertain: signal(false),
    trackRequest: vi.fn(),
    stopTracking: vi.fn(),
    retryFailed: vi.fn(),
    downloadDocument: vi.fn(),
  };
}

describe('TailoredCvRequestDetail', () => {
  let fixture: ComponentFixture<TailoredCvRequestDetail>;
  let store: ReturnType<typeof createStoreMock>;
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let api: {
    getNormalizedJob: ReturnType<typeof vi.fn>;
    getProfileVersion: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    store = createStoreMock();
    params = new BehaviorSubject(convertToParamMap({ id: request.id }));
    api = {
      getNormalizedJob: vi.fn((id: string) => of({ id, company: `Company ${id}`, title: `Title ${id}` })),
      getProfileVersion: vi.fn((id: string) => of({
        id, label: 'My profile', output_language: 'French', created_at: '2025-01-02',
      })),
    };
    await TestBed.configureTestingModule({
      imports: [TailoredCvRequestDetail],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: params } },
        { provide: TailoredCvStore, useValue: store },
        { provide: TipApi, useValue: api },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(TailoredCvRequestDetail);
    fixture.detectChanges();
  });

  it('shows independent CV and letter outcomes and only offers actions for completed documents', () => {
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('article.card')).toHaveLength(3);
    expect(page.textContent).toContain('cv.docx');
    expect(page.textContent).toContain('letter-1.docx');
    expect(page.textContent).toContain('letter-2.docx');
    const cards = [...page.querySelectorAll('article.card')];
    const job2Card = cards.find((card) => card.textContent?.includes('failed-cv.docx'))!;
    expect(job2Card.textContent).toContain('letter-2.docx');
    expect(job2Card.textContent).toContain('Company job-2 — Title job-2');
    expect(page.textContent).toContain('Letter generation failed.');
    expect(page.textContent).toContain('CV generation failed.');
    expect(page.textContent).toContain('CV uses source profile content.');
    expect(page.querySelectorAll('a.btn-outline-primary')).toHaveLength(2);
    expect(page.querySelectorAll('button.btn-primary')).toHaveLength(2);

    (page.querySelector('button.btn-primary') as HTMLButtonElement).click();
    expect(store.downloadDocument).toHaveBeenCalledWith('cv-1', 'cv.docx');
  });

  it('links the profile, jobs and each document target using descriptive labels', () => {
    const page = fixture.nativeElement as HTMLElement;
    const profile = page.querySelector<HTMLAnchorElement>('a[href="/profiles/profile-123"]')!;
    expect(profile.textContent).toBe('My profile — French');
    const jobLinks = page.querySelectorAll<HTMLAnchorElement>('a[href="/normalized-jobs/job-1"]');
    expect(jobLinks).toHaveLength(3);
    expect(jobLinks[0].textContent).toBe('Company job-1 — Title job-1');
    expect(api.getNormalizedJob).toHaveBeenCalledTimes(2);
    store.detail.set({ ...request });
    fixture.detectChanges();
    expect(api.getNormalizedJob).toHaveBeenCalledTimes(2);
    expect(api.getProfileVersion).toHaveBeenCalledTimes(1);
  });

  it('groups matching target sets regardless of order and uses request jobs for empty targets', () => {
    store.detail.set({
      ...request,
      documents: [
        { ...request.documents[0], job_ids: ['job-1', 'job-2'] },
        { ...request.documents[2], job_ids: ['job-2', 'job-1'] },
        { ...request.documents[1], job_ids: [] },
        { ...request.documents[3], job_ids: ['job-2'] },
      ],
    });
    fixture.detectChanges();
    const cards = [...(fixture.nativeElement as HTMLElement).querySelectorAll('article.card')];
    expect(cards).toHaveLength(2);
    expect(cards[0].querySelectorAll('section')).toHaveLength(3);
    expect(cards[0].textContent).toContain('letter-1.docx');
    expect(cards[1].textContent).toContain('letter-2.docx');
    expect(cards[0].querySelectorAll('a.btn-outline-primary')).toHaveLength(2);
    expect(cards[0].textContent).toContain('CV generation failed.');
    expect(cards[0].querySelector('a[href="/tailored-cvs/request-1/documents/letter-1"]')).not.toBeNull();
    (cards[0].querySelectorAll('button.btn-primary')[1] as HTMLButtonElement).click();
    expect(store.downloadDocument).toHaveBeenCalledWith('letter-1', 'letter-1.docx');
  });

  it('shows profile ID, date and language when the profile has no label', () => {
    api.getProfileVersion.mockReturnValue(of({
      id: 'other-profile', label: null, created_at: '2025-01-02', output_language: 'French',
    }));
    store.detail.set({ ...request, profile_id: 'other-profile' });
    fixture.detectChanges();
    const profile = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('a[href="/profiles/other-profile"]')!;
    expect(profile.textContent).toBe('other-profile — 2025-01-02 — French');
  });

  it('retains ID links and warns when metadata is missing or fails', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    api.getProfileVersion.mockReturnValue(throwError(() => new Error('profile unavailable')));
    api.getNormalizedJob.mockImplementation((id: string) =>
      id === 'missing-job' ? throwError(() => new Error('job unavailable')) : of({ id, company: null, title: 'Engineer' }),
    );
    store.detail.set({
      ...request,
      profile_id: 'missing-profile',
      job_ids: ['missing-job', 'partial-job'],
      documents: [{ ...request.documents[0], job_ids: ['missing-job', 'partial-job'] }],
    });
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('a[href="/profiles/missing-profile"]')?.textContent).toBe('missing-profile');
    expect(page.querySelector('a[href="/normalized-jobs/missing-job"]')?.textContent).toBe('missing-job');
    expect(page.querySelector('a[href="/normalized-jobs/partial-job"]')?.textContent).toBe('Engineer');
    expect(page.querySelector('.alert-warning')?.textContent).toContain('details are unavailable');
    consoleError.mockRestore();
  });

  it('ignores stale metadata after navigation and loads newly appearing document targets', () => {
    const oldJob = new Subject<{ id: string; company: string; title: string }>();
    api.getNormalizedJob.mockReturnValueOnce(oldJob);
    store.detail.set({ ...request, job_ids: ['old-job'], documents: [] });
    fixture.detectChanges();
    params.next(convertToParamMap({ id: 'request-2' }));
    store.detail.set({
      ...request, id: 'request-2', job_ids: ['new-job'],
      documents: [{ ...request.documents[0], job_ids: ['document-only-job'] }],
    });
    fixture.detectChanges();
    oldJob.next({ id: 'old-job', company: 'Stale', title: 'Old' });
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).not.toContain('Stale');
    expect(page.querySelector('a[href="/normalized-jobs/document-only-job"]')?.textContent)
      .toBe('Company document-only-job — Title document-only-job');
  });
});
