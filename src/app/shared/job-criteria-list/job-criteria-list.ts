import { Component, inject, input } from '@angular/core';
import { JobLabels } from '../../core/i18n/job-labels';
import { JobCriterion } from '../../core/models/normalized-job';

/**
 * Lists a job's requirements or desirables with their mandatory, years and category badges.
 * Every badge carries text, so meaning never depends on color.
 */
@Component({
  selector: 'app-job-criteria-list',
  templateUrl: './job-criteria-list.html',
  styleUrl: './job-criteria-list.scss',
})
export class JobCriteriaList {
  readonly criteria = input.required<JobCriterion[]>();
  /** False for desirables: they are never mandatory. */
  readonly showMandatory = input(true);

  protected readonly labels = inject(JobLabels).labels;
}
