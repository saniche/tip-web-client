import { Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../core/state/auth-store';
import { ProfileStore } from '../../core/state/profile-store';
import { EditableProfile, ProfileDraft, ProfileEditor } from './profile-editor/profile-editor';

@Component({
  imports: [ProfileEditor, RouterLink],
  selector: 'app-profile',
  styleUrl: './profile.component.scss',
  templateUrl: './profile.component.html',
})
export class ProfileComponent implements OnInit {
  private readonly profileStore = inject(ProfileStore);
  private readonly authStore = inject(AuthStore);
  protected readonly isAuthenticated = this.authStore.isAuthenticated;
  protected readonly profile = this.profileStore.profile;
  protected readonly isLoading = this.profileStore.isLoading;
  protected readonly isSaving = this.profileStore.isSaving;
  protected readonly error = this.profileStore.error;
  protected readonly saveMessage = this.profileStore.saveMessage;

  protected readonly editable = computed<EditableProfile | null>(() => {
    const profile = this.profile();
    return profile
      ? {
          label: profile.label || '',
          outputLanguage: profile.output_language || 'English',
          data: profile.data,
        }
      : null;
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    if (this.isAuthenticated()) {
      this.profileStore.loadProfile();
    }
  }

  protected saveProfile(draft: ProfileDraft): void {
    this.profileStore.saveProfile(draft.data, draft.label, draft.outputLanguage);
  }

}
