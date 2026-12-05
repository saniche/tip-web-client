import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { of, Subject, throwError } from 'rxjs';
import { TipApi } from '../api/tip-api';
import { ProfileSession, UserProfile } from '../models/profile.models';
import { PROFILE_POLLING_TIMEOUT_MS, ProfileStore } from './profile-store';

describe('ProfileStore', () => {
  let store: ProfileStore;
  let api: {
    createProfileSession: ReturnType<typeof vi.fn>;
    uploadProfileFile: ReturnType<typeof vi.fn>;
    getProfileSession: ReturnType<typeof vi.fn>;
    getProfile: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    api = {
      createProfileSession: vi.fn(() => of(makeSession([]))),
      uploadProfileFile: vi.fn(() => of({})),
      getProfileSession: vi.fn(),
      getProfile: vi.fn(() => of(makeProfile())),
    };
    TestBed.configureTestingModule({
      providers: [ProfileStore, { provide: TipApi, useValue: api }],
    });
    store = TestBed.inject(ProfileStore);
  });

  afterEach(() => {
    store.stopPolling();
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  it('continues until every file is terminal regardless of session status', async () => {
    api.getProfileSession
      .mockReturnValueOnce(of(makeSession([], 'completed')))
      .mockReturnValueOnce(
        of(makeSession([{ id: '1', status: 'completed' }, { id: '2', status: 'processing' }], 'completed')),
      )
      .mockReturnValueOnce(
        of(
          makeSession(
            [
              { id: '1', status: 'COMPLETED' },
              { id: '2', status: 'failed' },
              { id: '3', status: 'cancel' },
            ],
            'processing',
          ),
        ),
      );

    store.uploadFiles([new File(['resume'], 'resume.md')], 'English');

    expect(api.getProfile).not.toHaveBeenCalled();
    expect(store.session()?.files[1].status).toBe('processing');

    await vi.advanceTimersByTimeAsync(2000);

    expect(store.session()?.files.map((file) => file.status)).toEqual(['COMPLETED', 'failed', 'cancel']);
    expect(api.getProfile).toHaveBeenCalledOnce();
    expect(store.processingNotice()).toBeNull();
  });

  it('continues polling when the file list is empty', async () => {
    api.getProfileSession
      .mockReturnValueOnce(of(makeSession([], 'completed')))
      .mockReturnValueOnce(of(makeSession([], 'completed')))
      .mockReturnValueOnce(of(makeSession([{ id: '1', status: 'completed' }], 'processing')));

    store.uploadFiles([new File(['resume'], 'resume.md')], 'English');

    expect(api.getProfile).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
    expect(api.getProfile).toHaveBeenCalledOnce();
  });

  it('stops after 15 minutes and informs the user that processing may continue', async () => {
    api.getProfileSession.mockReturnValue(of(makeSession([{ id: '1', status: 'processing' }], 'completed')));

    store.uploadFiles([new File(['resume'], 'resume.md')], 'English');
    await vi.advanceTimersByTimeAsync(PROFILE_POLLING_TIMEOUT_MS);

    expect(store.processingNotice()).toContain('Processing may still be ongoing');
    expect(store.session()?.files[0].status).toBe('processing');
    expect(api.getProfile).not.toHaveBeenCalled();

    const callsAtTimeout = api.getProfileSession.mock.calls.length;
    await vi.advanceTimersByTimeAsync(4000);
    expect(api.getProfileSession).toHaveBeenCalledTimes(callsAtTimeout);
  });

  it('creates one session with the selected language and uploads all files to it', () => {
    api.getProfileSession.mockReturnValue(of(makeSession([{ id: '1', status: 'processing' }])));
    const files = [new File(['one'], 'one.md'), new File(['two'], 'two.pdf')];

    store.uploadFiles(files, 'French');

    expect(api.createProfileSession).toHaveBeenCalledWith('French');
    expect(api.uploadProfileFile).toHaveBeenNthCalledWith(1, 'session-1', files[0]);
    expect(api.uploadProfileFile).toHaveBeenNthCalledWith(2, 'session-1', files[1]);
  });

  it('does not create a processing session for an empty file list', () => {
    store.uploadFiles([], 'English');

    expect(api.createProfileSession).not.toHaveBeenCalled();
    expect(api.uploadProfileFile).not.toHaveBeenCalled();
    expect(store.isUploading()).toBe(false);
    expect(store.error()).toBe('Select at least one file to upload.');
  });

  it('reports a session creation failure without uploading files', () => {
    api.createProfileSession.mockReturnValue(throwError(() => new Error('Unsupported language')));

    store.uploadFiles([new File(['resume'], 'resume.md')], 'French');

    expect(api.uploadProfileFile).not.toHaveBeenCalled();
    expect(store.error()).toBe('Unsupported language');
    expect(store.isUploading()).toBe(false);
  });

  it('does not restart polling when an upload completes after leaving the page', async () => {
    const upload = new Subject<unknown>();
    api.uploadProfileFile.mockReturnValue(upload);
    api.getProfileSession.mockReturnValue(of(makeSession([{ id: '1', status: 'processing' }])));

    store.uploadFiles([new File(['resume'], 'resume.md')], 'English');
    store.stopPolling();
    upload.next({});
    upload.complete();

    expect(store.isUploading()).toBe(false);
    expect(api.getProfileSession).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(4000);
    expect(api.getProfileSession).toHaveBeenCalledOnce();
  });
});

function makeSession(
  files: { id: string; status: string }[],
  status = 'processing',
): ProfileSession {
  return {
    id: 'session-1',
    status,
    files: files.map((file) => ({ ...file, error: null })),
  };
}

function makeProfile(): UserProfile {
  return {
    id: 'profile-1',
    user_id: 'user-1',
    data: {},
    output_language: 'English',
    label: 'Default profile',
  };
}
