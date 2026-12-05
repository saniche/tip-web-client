import { Component, DestroyRef, OnDestroy, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { TipApi } from '../../../core/api/tip-api';
import { ProfileVersionDetail, TailoredDocument, TailoringRequest } from '../../../core/models/tailored-cv';
import { TailoredCvStore } from '../../../core/state/tailored-cv-store';
import { TailoredCvStatus } from '../tailored-cv-status/tailored-cv-status';
import { TailoredCvConfirmation } from '../tailored-cv-confirmation/tailored-cv-confirmation';

@Component({
  selector: 'app-tailored-cv-request-detail',
  imports: [RouterLink, TailoredCvStatus, TailoredCvConfirmation],
  templateUrl: './tailored-cv-request-detail.html',
  styleUrl: './tailored-cv-request-detail.scss',
})
export class TailoredCvRequestDetail implements OnDestroy {
  protected readonly store = inject(TailoredCvStore);
  private readonly api = inject(TipApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly requestId = signal('');
  protected readonly reviewingRetry = signal(false);
  protected readonly retryJobIds = signal<string[]>([]);
  protected readonly retryJobLabels = signal<Record<string, string>>({});
  protected readonly retryJobWarning = signal(false);
  protected readonly jobDetails = signal<Record<string, { label: string; unavailable: boolean }>>({});
  protected readonly profileDetail = signal<ProfileVersionDetail | null>(null);
  protected readonly profileUnavailable = signal(false);
  private readonly requestedJobs = new Set<string>();
  private requestedProfile = '';
  private profileGeneration = 0;
  private metadataGeneration = 0;
  protected readonly profileLabel = computed(() => {
    const request = this.store.detail();
    const profile = this.profileDetail();
    if (!request) return '';
    if (!profile) return request.profile_id;
    return [profile.label?.trim() || profile.id, ...(!profile.label?.trim() ? [profile.created_at?.trim()] : []), profile.output_language?.trim()]
      .filter(Boolean).join(' — ');
  });
  protected readonly metadataWarning = computed(() => {
    const request = this.store.detail();
    if (!request) return false;
    const jobIds = [...request.job_ids, ...(request.documents || []).flatMap((document) => document.job_ids || [])];
    return this.profileUnavailable() || jobIds.some((id) => this.jobDetails()[id]?.unavailable);
  });
  protected readonly documentGroups = computed(() => {
    const request = this.store.detail();
    if (!request) return [];
    const groups = new Map<string, { key: string; jobIds: string[]; documents: TailoredDocument[] }>();
    for (const document of request.documents || []) {
      const jobIds = document.job_ids?.length ? document.job_ids : request.job_ids;
      const key = JSON.stringify([...new Set(jobIds)].sort());
      let group = groups.get(key);
      if (!group) {
        group = { key, jobIds: [...new Set(jobIds)], documents: [] };
        groups.set(key, group);
      }
      group.documents.push(document);
    }
    return [...groups.values()];
  });
  protected readonly retryJobs = computed(() =>
    this.retryJobIds().map((id) => ({ id, label: this.retryJobLabels()[id] || id })),
  );

  constructor() {
    this.store.accepted.set(null);
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const id = params.get('id') ?? '';
      this.reviewingRetry.set(false);
      this.retryJobIds.set([]);
      this.retryJobLabels.set({});
      this.retryJobWarning.set(false);
      this.metadataGeneration++;
      this.requestedJobs.clear();
      this.requestedProfile = '';
      this.jobDetails.set({});
      this.profileDetail.set(null);
      this.profileUnavailable.set(false);
      this.requestId.set(id);
      this.store.trackRequest(id);
    });
    effect(() => {
      const request = this.store.detail();
      const requestId = this.requestId();
      if (request && request.id === requestId) {
        untracked(() => this.loadMetadata(request));
      }
    });
    effect(() => {
      const accepted = this.store.accepted();
      if (accepted?.result_id && accepted.result_id !== this.requestId()) {
        const requestId = accepted.result_id;
        void this.router.navigate(['/tailored-cvs', requestId]).then((navigated) => {
          if (navigated && this.store.accepted()?.result_id === requestId) {
            this.store.accepted.set(null);
          }
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.store.stopTracking();
  }

  private loadMetadata(request: TailoringRequest): void {
    const generation = this.metadataGeneration;
    if (this.requestedProfile !== request.profile_id) {
      this.requestedProfile = request.profile_id;
      const profileGeneration = ++this.profileGeneration;
      this.profileDetail.set(null);
      this.profileUnavailable.set(false);
      this.api.getProfileVersion(request.profile_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (profile) => {
          if (generation !== this.metadataGeneration || profileGeneration !== this.profileGeneration) return;
          if (!profile || profile.id !== request.profile_id) {
            this.profileUnavailable.set(true);
            return;
          }
          this.profileDetail.set(profile);
          this.profileUnavailable.set(!profile.output_language?.trim() || (!profile.label?.trim() && !profile.created_at?.trim()));
        },
        error: (error: unknown) => {
          if (generation !== this.metadataGeneration || profileGeneration !== this.profileGeneration) return;
          console.error('Unable to load tailoring profile details', error);
          this.profileUnavailable.set(true);
        },
      });
    }
    const jobIds = new Set([
      ...request.job_ids,
      ...(request.documents || []).flatMap((document) => document.job_ids || []),
    ]);
    for (const id of jobIds) {
      if (this.requestedJobs.has(id)) continue;
      this.requestedJobs.add(id);
      this.api.getNormalizedJob(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (job) => {
          if (generation !== this.metadataGeneration) return;
          const company = job?.id === id ? job.company?.trim() : '';
          const title = job?.id === id ? job.title?.trim() : '';
          this.jobDetails.update((details) => ({
            ...details,
            [id]: { label: [company, title].filter(Boolean).join(' — ') || id, unavailable: !company || !title },
          }));
        },
        error: (error: unknown) => {
          if (generation !== this.metadataGeneration) return;
          console.error('Unable to load tailoring job details', error);
          this.jobDetails.update((details) => ({ ...details, [id]: { label: id, unavailable: true } }));
        },
      });
    }
  }

  protected reviewRetry(): void {
    const request = this.store.detail();
    if (!request || request.status !== 'failed') return;
    this.retryJobIds.set([...request.job_ids]);
    this.retryJobLabels.set({});
    this.retryJobWarning.set(false);
    this.reviewingRetry.set(true);
    if (!request.job_ids.length) return;
    forkJoin(request.job_ids.map((id) => this.api.getNormalizedJob(id).pipe(
      map((job) => ({
        id,
        label: job.id === id && job.title
          ? `${[job.title, job.company].filter(Boolean).join(' — ')} (${id})`
          : id,
        unavailable: job.id !== id,
      })),
      catchError((error: unknown) => {
        console.error('Unable to load retry job details', error);
        return of({ id, label: id, unavailable: true });
      }),
    ))).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((jobs) => {
      if (this.requestId() !== request.id || !this.reviewingRetry()) return;
      this.retryJobLabels.set(Object.fromEntries(jobs.map((job) => [job.id, job.label])));
      this.retryJobWarning.set(jobs.some((job) => job.unavailable));
    });
  }

  protected removeRetryJob(id: string): void {
    this.retryJobIds.update((ids) => ids.filter((item) => item !== id));
  }

  protected confirmRetry(): void {
    if (!this.reviewingRetry() || this.store.detail()?.id !== this.requestId()) return;
    this.store.retryFailed(this.retryJobIds());
  }
}
