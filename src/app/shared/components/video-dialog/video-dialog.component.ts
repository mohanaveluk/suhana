import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MaterialModule } from '../../modules/material.module';

export interface VideoDialogData {
  /** Dialog heading, e.g. "Priya's video introduction" or "How Aurora works". */
  title: string;
  url: string;
}

/** Direct media files a <video> element can play (same rule as profile-view). */
export function isPlayableVideoFile(url: string): boolean {
  return /\.(mp4|webm|ogg|ogv|mov|m4v)(\?.*)?$/i.test(url);
}

/**
 * The 11-character YouTube video id from a watch / youtu.be / shorts / embed
 * link, or null. The id is validated so the embed URL we build can only ever
 * point at youtube-nocookie.com.
 */
export function youTubeId(url: string): string | null {
  let u: URL;
  try { u = new URL(url.trim()); } catch { return null; }
  const host = u.hostname.replace(/^(www\.|m\.)/, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = u.searchParams.get('v')
      ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?#]+)/)?.[1]
      ?? null;
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

/**
 * Plays a video in a dialog: direct files in <video>, YouTube links in a
 * privacy-enhanced embed, anything else as an external link.
 * Used for member video introductions (search) and the demo video (login).
 */
@Component({
  selector: 'app-video-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule],
  template: `
    <div class="vd">
      <div class="vd__head">
        <h2 mat-dialog-title>{{ data.title }}</h2>
        <button mat-icon-button mat-dialog-close aria-label="Close video">
          <mat-icon>close</mat-icon>
        </button>
      </div>
      <mat-dialog-content>
        @if (isFile) {
          <video class="vd__frame" [src]="data.url" controls autoplay playsinline
                 [attr.aria-label]="data.title"></video>
        } @else if (ytId) {
          <iframe class="vd__frame" [src]="embedUrl()" allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowfullscreen referrerpolicy="strict-origin-when-cross-origin"
                  [title]="data.title"></iframe>
          <a class="vd__yt" [href]="'https://www.youtube.com/watch?v=' + ytId"
             target="_blank" rel="noopener noreferrer">
            <mat-icon>open_in_new</mat-icon> Open on YouTube
          </a>
        } @else {
          <div class="vd__external">
            <mat-icon>smart_display</mat-icon>
            <p>This video is hosted on another website.</p>
            <a mat-raised-button class="suhana-btn-primary" [href]="data.url"
               target="_blank" rel="noopener noreferrer">
              <mat-icon>open_in_new</mat-icon> Watch video
            </a>
          </div>
        }
      </mat-dialog-content>
    </div>
  `,
  styles: [`
    .vd__head { display: flex; align-items: center; justify-content: space-between; padding-right: 8px; }
    .vd__head h2 { margin: 0; }
    .vd__frame { display: block; width: 100%; aspect-ratio: 16 / 9; border: 0; border-radius: 12px; background: #000; }
    .vd__yt { display: inline-flex; align-items: center; gap: 4px; margin-top: 10px; font-size: 0.875rem;
              color: var(--suhana-maroon); text-decoration: none; }
    .vd__yt:hover, .vd__yt:focus-visible { text-decoration: underline; }
    .vd__yt mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .vd__external { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 24px 8px; text-align: center; color: var(--suhana-text-secondary); }
    .vd__external > mat-icon { font-size: 48px; width: 48px; height: 48px; color: var(--suhana-rose-gold); }
  `],
})
export class VideoDialogComponent {
  protected readonly data = inject<VideoDialogData>(MAT_DIALOG_DATA);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly isFile = isPlayableVideoFile(this.data.url);
  protected readonly ytId = this.isFile ? null : youTubeId(this.data.url);

  /** Built only from a validated id, so trusting it is safe. */
  protected readonly embedUrl = computed<SafeResourceUrl | null>(() =>
    this.ytId
      ? this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.youtube-nocookie.com/embed/${this.ytId}?autoplay=1&rel=0`)
      : null);
}
