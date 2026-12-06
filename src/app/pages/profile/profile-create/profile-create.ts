import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProfileStore } from '../../../core/state/profile-store';
import { mergeProfileFiles } from '../../../core/utils/profile-file-merge';

@Component({
  imports: [RouterLink],
  selector: 'app-profile-create',
  styleUrl: '../profile.component.scss',
  templateUrl: './profile-create.html',
})
export class ProfileCreate {
  private readonly profileStore = inject(ProfileStore);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly session = this.profileStore.session;
  protected readonly isUploading = this.profileStore.isUploading;
  protected readonly error = this.profileStore.error;
  protected readonly uploadErrors = this.profileStore.uploadErrors;
  protected readonly processingNotice = this.profileStore.processingNotice;
  protected readonly selectedFiles = signal<File[]>([]);
  protected readonly mergeEnabled = signal(true);
  protected readonly isPreparingMerge = signal(false);
  protected readonly uploadPreparationError = signal<string | null>(null);
  protected readonly importLanguage = signal('English');
  protected readonly importLanguages = [
    'English', 'French', 'Spanish', 'Mandarin Chinese', 'Hindi', 'Arabic',
    'Portuguese', 'Bengali', 'Russian', 'Japanese', 'German',
  ];

  constructor() {
    this.destroyRef.onDestroy(() => this.profileStore.stopPolling());
  }

  protected onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    if (files.length > 0 && !this.isPreparingMerge() && !this.isUploading()) {
      this.selectedFiles.update((selected) => [...selected, ...files]);
      this.uploadPreparationError.set(null);
    }
    input.value = '';
  }

  protected removeFile(index: number): void {
    if (this.isPreparingMerge() || this.isUploading()) {
      return;
    }
    this.selectedFiles.update((files) => files.filter((_, fileIndex) => fileIndex !== index));
    this.uploadPreparationError.set(null);
  }

  protected upload(): Promise<void> | void {
    const files = this.selectedFiles();
    if (files.length === 0 || this.isPreparingMerge() || this.isUploading()) {
      return;
    }
    const outputLanguage = this.importLanguage();
    this.uploadPreparationError.set(null);

    if (this.mergeEnabled()) {
      this.isPreparingMerge.set(true);
      return mergeProfileFiles(files)
        .then((mergedFile) => {
          if (!this.destroyRef.destroyed) {
            this.profileStore.uploadFiles([mergedFile], outputLanguage);
          }
        })
        .catch((error: unknown) => {
          if (!this.destroyRef.destroyed) {
            this.uploadPreparationError.set(
              error instanceof Error ? error.message : 'Unable to prepare the merged document.',
            );
          }
        })
        .finally(() => this.isPreparingMerge.set(false));
    } else {
      this.profileStore.uploadFiles(files, outputLanguage);
    }
  }

  protected onMergeToggle(event: Event): void {
    this.mergeEnabled.set((event.target as HTMLInputElement).checked);
  }

  protected onImportLanguageChange(event: Event): void {
    this.importLanguage.set((event.target as HTMLSelectElement).value);
  }
}
