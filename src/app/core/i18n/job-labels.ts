import { Injectable } from '@angular/core';
import {
  CriterionCategory,
  EmploymentType,
  SalaryPeriod,
  Seniority,
  WorkMode,
} from '../models/normalized-job';

export type JobLabelLanguage = 'en' | 'fr';

export interface JobLabelSet {
  summary: string;
  noSummary: string;
  viewOriginalPosting: string;
  requirements: string;
  desirables: string;
  toolsAndEquipment: string;
  noCriteria: string;
  mandatory: string;
  minYears: (years: number) => string;
  categoryPrefix: string;
  jobDetails: string;
  seniorityPrefix: string;
  employmentTypePrefix: string;
  workModePrefix: string;
  postingLanguagePrefix: string;
  categories: Record<CriterionCategory, string>;
  seniorities: Record<Exclude<Seniority, 'unspecified'>, string>;
  employmentTypes: Record<Exclude<EmploymentType, 'unspecified'>, string>;
  workModes: Record<Exclude<WorkMode, 'unspecified'>, string>;
  salaryPeriods: Record<Exclude<SalaryPeriod, 'unspecified'>, string>;
  notAJobPosting: (reason: string) => string;
  normalizationFailed: string;
  failedJobNotice: string;
}

export const JOB_LABELS: Record<JobLabelLanguage, JobLabelSet> = {
  en: {
    summary: 'Summary',
    noSummary: 'No summary available - re-submit the posting to refresh it.',
    viewOriginalPosting: 'View the original posting',
    requirements: 'Requirements',
    desirables: 'Desirables',
    toolsAndEquipment: 'Tools and equipment',
    noCriteria: 'None listed.',
    mandatory: 'Mandatory',
    minYears: (years) => `${years}+ ${years === 1 ? 'year' : 'years'}`,
    categoryPrefix: 'Category',
    jobDetails: 'Job details',
    seniorityPrefix: 'Seniority',
    employmentTypePrefix: 'Employment type',
    workModePrefix: 'Work mode',
    postingLanguagePrefix: 'Posting language',
    categories: {
      education: 'Education',
      certification_licence: 'Certification or licence',
      experience: 'Experience',
      skill: 'Skill',
      language: 'Language',
      work_authorization: 'Work authorization',
      clearance: 'Security clearance',
      availability: 'Availability',
      other: 'Other',
    },
    seniorities: {
      intern: 'Intern',
      junior: 'Junior',
      intermediate: 'Intermediate',
      senior: 'Senior',
      lead: 'Lead',
      manager: 'Manager',
      director: 'Director',
      executive: 'Executive',
    },
    employmentTypes: {
      full_time: 'Full-time',
      part_time: 'Part-time',
      contract: 'Contract',
      temporary: 'Temporary',
      internship: 'Internship',
      freelance: 'Freelance',
    },
    workModes: { onsite: 'On-site', hybrid: 'Hybrid', remote: 'Remote' },
    salaryPeriods: { hour: 'hour', day: 'day', week: 'week', month: 'month', year: 'year' },
    notAJobPosting: (reason) =>
      `This page doesn't look like a single job posting: ${reason}. Submit the page of one specific job ad and try again.`,
    normalizationFailed: 'Normalization failed.',
    failedJobNotice: "This job failed normalization, so it can't be matched or tailored.",
  },
  fr: {
    summary: 'Résumé',
    noSummary: "Aucun résumé disponible - soumettez à nouveau l'offre pour l'actualiser.",
    viewOriginalPosting: "Voir l'offre d'origine",
    requirements: 'Exigences',
    desirables: 'Atouts',
    toolsAndEquipment: 'Outils et équipements',
    noCriteria: 'Aucun élément.',
    mandatory: 'Obligatoire',
    minYears: (years) => `${years}+ ${years === 1 ? 'an' : 'ans'}`,
    categoryPrefix: 'Catégorie',
    jobDetails: 'Détails du poste',
    seniorityPrefix: 'Niveau',
    employmentTypePrefix: "Type d'emploi",
    workModePrefix: 'Mode de travail',
    postingLanguagePrefix: "Langue de l'offre",
    categories: {
      education: 'Formation',
      certification_licence: 'Certification ou permis',
      experience: 'Expérience',
      skill: 'Compétence',
      language: 'Langue',
      work_authorization: 'Autorisation de travail',
      clearance: 'Habilitation de sécurité',
      availability: 'Disponibilité',
      other: 'Autre',
    },
    seniorities: {
      intern: 'Stagiaire',
      junior: 'Junior',
      intermediate: 'Intermédiaire',
      senior: 'Sénior',
      lead: "Chef d'équipe",
      manager: 'Gestionnaire',
      director: 'Direction',
      executive: 'Haute direction',
    },
    employmentTypes: {
      full_time: 'Temps plein',
      part_time: 'Temps partiel',
      contract: 'Contrat',
      temporary: 'Temporaire',
      internship: 'Stage',
      freelance: 'Travail autonome',
    },
    workModes: { onsite: 'Sur place', hybrid: 'Hybride', remote: 'Télétravail' },
    salaryPeriods: { hour: 'heure', day: 'jour', week: 'semaine', month: 'mois', year: 'an' },
    notAJobPosting: (reason) =>
      `Cette page ne semble pas être une offre d'emploi unique : ${reason}. Soumettez la page d'une offre précise et réessayez.`,
    normalizationFailed: 'La normalisation a échoué.',
    failedJobNotice:
      "La normalisation de cette offre a échoué : elle ne peut pas être utilisée pour le jumelage ou l'adaptation.",
  },
};

export function resolveJobLabelLanguage(locale: string | null | undefined): JobLabelLanguage {
  return locale?.trim().toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

function browserLocale(): string {
  return typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en';
}

/** Labels for the job pages, in the browser's language (English or French). */
@Injectable({ providedIn: 'root' })
export class JobLabels {
  readonly locale: string = browserLocale();
  readonly language: JobLabelLanguage = resolveJobLabelLanguage(this.locale);
  readonly labels: JobLabelSet = JOB_LABELS[this.language];
}
