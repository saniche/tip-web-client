import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileStore } from '../../../core/state/profile-store';
import { ProfileCreate } from './profile-create';

describe('ProfileCreate', () => {
  let fixture: ComponentFixture<ProfileCreate>;
  let store: {
    session: ReturnType<typeof signal>;
    isUploading: ReturnType<typeof signal>;
    error: ReturnType<typeof signal>;
    uploadErrors: ReturnType<typeof signal>;
    processingNotice: ReturnType<typeof signal>;
    uploadFiles: ReturnType<typeof vi.fn>;
    stopPolling: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    store = {
      session: signal(null),
      isUploading: signal(false),
      error: signal(null),
      uploadErrors: signal([]),
      processingNotice: signal(null),
      uploadFiles: vi.fn(),
      stopPolling: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [ProfileCreate],
      providers: [provideRouter([]), { provide: ProfileStore, useValue: store }],
    }).compileComponents();
    fixture = TestBed.createComponent(ProfileCreate);
    fixture.detectChanges();
  });

  const selectFiles = (files: File[]) => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input[type="file"]');
    Object.defineProperty(input, 'files', { configurable: true, value: files });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  const selectLanguage = (value: string) => {
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('.profile-import-language select');
    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  const uploadButton = () =>
    fixture.nativeElement.querySelector('.profile-upload') as HTMLButtonElement;
  const upload = () => {
    uploadButton().click();
    fixture.detectChanges();
  };

  it('stages files across selections, removes individual entries, and sends only the remaining files', () => {
    const first = new File(['first'], 'same.md');
    const second = new File(['second'], 'same.md');
    const third = new File(['third'], 'other.pdf');
    selectFiles([first, second]);
    selectFiles([third]);
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('.profile-files__list li')).toHaveLength(3);
    expect(store.uploadFiles).not.toHaveBeenCalled();

    root.querySelectorAll<HTMLButtonElement>('.profile-files__list button')[1].click();
    fixture.detectChanges();
    expect(root.querySelectorAll('.profile-files__list li')).toHaveLength(2);
    expect(root.textContent).toContain('other.pdf');
    const toggle: HTMLInputElement = root.querySelector('.profile-merge-toggle input')!;
    toggle.checked = false;
    toggle.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    upload();
    expect(store.uploadFiles).toHaveBeenCalledExactlyOnceWith([first, third], 'English');
  });

  it('disables uploading when the list is empty, including after removing the last file', () => {
    expect(uploadButton().disabled).toBe(true);
    upload();
    selectFiles([new File(['one'], 'resume.md')]);
    expect(uploadButton().disabled).toBe(false);
    (fixture.nativeElement.querySelector('.profile-files__list button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(uploadButton().disabled).toBe(true);
    upload();
    expect(store.uploadFiles).not.toHaveBeenCalled();
  });

  it('merges files by default and uploads the merged document in English', async () => {
    const language: HTMLSelectElement = fixture.nativeElement.querySelector('.profile-import-language select');
    expect(language.value).toBe('English');
    expect(Array.from(language.options, (option) => option.value)).toEqual([
      'English', 'French', 'Spanish', 'Mandarin Chinese', 'Hindi', 'Arabic',
      'Portuguese', 'Bengali', 'Russian', 'Japanese', 'German',
    ]);
    expect(fixture.nativeElement.querySelector('.profile-merge-toggle input').checked).toBe(true);
    const markdown = new File(['placeholder'], 'resume.md');
    Object.defineProperty(markdown, 'text', { value: () => Promise.resolve('Resume content') });
    selectFiles([markdown]);
    expect(store.uploadFiles).not.toHaveBeenCalled();
    upload();

    await vi.waitFor(() => expect(store.uploadFiles).toHaveBeenCalledOnce());
    const files = store.uploadFiles.mock.calls[0][0] as File[];
    expect(store.uploadFiles.mock.calls[0][1]).toBe('English');
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe('merged-profile.md');
    expect(await files[0].text()).toContain('## resume.md\n\nResume content');
  });

  it('uploads originals separately in the selected language when merge is disabled', () => {
    selectLanguage('French');
    const toggle: HTMLInputElement = fixture.nativeElement.querySelector('.profile-merge-toggle input');
    toggle.checked = false;
    toggle.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const files = [new File(['one'], 'one.md'), new File(['two'], 'two.pdf')];
    selectFiles(files);
    upload();
    expect(store.uploadFiles).toHaveBeenCalledWith(files, 'French');
  });

  it('captures the language and disables controls during preparation and upload', async () => {
    selectLanguage('French');
    let resolveText!: (value: string) => void;
    const markdown = new File(['placeholder'], 'resume.md');
    Object.defineProperty(markdown, 'text', {
      value: () => new Promise<string>((resolve) => { resolveText = resolve; }),
    });
    selectFiles([markdown]);
    upload();
    const language: HTMLSelectElement = fixture.nativeElement.querySelector('.profile-import-language select');
    expect(language.disabled).toBe(true);
    expect(uploadButton().disabled).toBe(true);
    expect((fixture.nativeElement.querySelector('.profile-files__list button') as HTMLButtonElement).disabled).toBe(true);
    expect((fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement).disabled).toBe(true);
    selectLanguage('Spanish');
    resolveText('Resume content');
    await vi.waitFor(() => expect(store.uploadFiles).toHaveBeenCalledOnce());
    expect(store.uploadFiles.mock.calls[0][1]).toBe('French');
    store.isUploading.set(true);
    fixture.detectChanges();
    expect(language.disabled).toBe(true);
    expect(uploadButton().disabled).toBe(true);
  });

  it('shows extraction errors without uploading', async () => {
    const markdown = new File(['placeholder'], 'empty.md');
    Object.defineProperty(markdown, 'text', { value: () => Promise.resolve('   ') });
    selectFiles([markdown]);
    upload();
    await vi.waitFor(() =>
      expect(fixture.nativeElement.textContent).toContain('No readable text was found in "empty.md"'),
    );
    expect(store.uploadFiles).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Disable merge mode');
    expect(fixture.nativeElement.textContent).toContain('empty.md');
  });

  it('shows session status and errors with a link to profiles', () => {
    store.session.set({ id: 's1', status: 'processing', files: [{ id: 'f1', status: 'failed', error: 'Invalid file' }] });
    store.uploadErrors.set([{ fileName: 'resume.pdf', message: 'Upload failed' }]);
    store.processingNotice.set('Processing may still be ongoing');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Session status: processing');
    expect(fixture.nativeElement.textContent).toContain('Invalid file');
    expect(fixture.nativeElement.textContent).toContain('resume.pdf: Upload failed');
    expect(fixture.nativeElement.textContent).toContain('Processing may still be ongoing');
    expect(fixture.nativeElement.querySelector('a[href="/profiles"]')).not.toBeNull();
  });

  it('does not start an upload when the page is destroyed during merging', async () => {
    let resolveText!: (value: string) => void;
    const markdown = new File(['placeholder'], 'resume.md');
    Object.defineProperty(markdown, 'text', {
      value: () => new Promise<string>((resolve) => { resolveText = resolve; }),
    });
    selectFiles([markdown]);
    vi.useFakeTimers();
    try {
      const preparation = fixture.componentInstance['upload']();
      expect(preparation).toBeInstanceOf(Promise);
      fixture.destroy();
      expect(store.stopPolling).toHaveBeenCalledOnce();
      resolveText('Resume content');
      await preparation;
      expect(store.uploadFiles).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
