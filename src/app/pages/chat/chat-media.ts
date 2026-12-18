import {
  ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, inject, input, signal, viewChild,
} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MaterialModule } from '../../shared/modules/material.module';

/** "1:05" / "12:30" / "1:02:03". */
export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/**
 * Only one chat video or voice message plays at a time: starting one pauses the one before.
 * Shared by the inline video, the full-screen player and the audio player.
 */
class MediaFocus {
  private current: HTMLMediaElement | null = null;
  claim(el: HTMLMediaElement): void {
    if (this.current && this.current !== el && !this.current.paused) this.current.pause();
    this.current = el;
  }
  release(el: HTMLMediaElement): void {
    if (this.current === el) this.current = null;
  }
}
const mediaFocus = new MediaFocus();

/**
 * Recordings from MediaRecorder (WebM, fragmented MP4) often carry no duration, so the browser
 * reports `Infinity` until the file has played once. Seeking far past the end makes it read the
 * real length; then we jump back to the start.
 */
function resolveDuration(el: HTMLMediaElement, done: (d: number) => void): void {
  if (Number.isFinite(el.duration) && el.duration > 0) { done(el.duration); return; }
  const onChange = () => {
    if (!Number.isFinite(el.duration)) return;
    el.removeEventListener('durationchange', onChange);
    el.currentTime = 0;
    done(el.duration);
  };
  el.addEventListener('durationchange', onChange);
  try { el.currentTime = 1e101; } catch { el.removeEventListener('durationchange', onChange); }
}

// ─── File-type badge ──────────────────────────────────────────────────────

interface BadgeStyle { color: string; label: string }

const BADGES: Record<string, BadgeStyle> = {
  pdf: { color: '#D93025', label: 'PDF' },
  doc: { color: '#2B579A', label: 'DOC' }, docx: { color: '#2B579A', label: 'DOCX' },
  xls: { color: '#217346', label: 'XLS' }, xlsx: { color: '#217346', label: 'XLSX' }, csv: { color: '#217346', label: 'CSV' },
  ppt: { color: '#D24726', label: 'PPT' }, pptx: { color: '#D24726', label: 'PPTX' },
  zip: { color: '#9A7400', label: 'ZIP' }, rar: { color: '#9A7400', label: 'RAR' }, '7z': { color: '#9A7400', label: '7Z' },
  txt: { color: '#5F6368', label: 'TXT' },
  mp3: { color: '#D9822B', label: 'MP3' }, m4a: { color: '#D9822B', label: 'M4A' }, wav: { color: '#D9822B', label: 'WAV' },
  ogg: { color: '#D9822B', label: 'OGG' }, aac: { color: '#D9822B', label: 'AAC' }, flac: { color: '#D9822B', label: 'FLAC' },
  mp4: { color: '#6A3DB8', label: 'MP4' }, mov: { color: '#6A3DB8', label: 'MOV' }, webm: { color: '#6A3DB8', label: 'WEBM' },
};

export function extensionOf(name: string): string {
  const last = (name ?? '').split('?')[0].split('#')[0].split('/').pop() ?? '';
  const dot = last.lastIndexOf('.');
  return dot <= 0 ? '' : last.slice(dot + 1).toLowerCase();
}

/** A page-shaped badge in the file type's colour, with the extension on it. */
@Component({
  selector: 'app-file-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 40 48" [attr.width]="size()" [attr.height]="size() * 1.2" aria-hidden="true">
      <path d="M4 2h22l10 10v32a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" [attr.fill]="style().color" />
      <path d="M26 2v8a2 2 0 0 0 2 2h8z" fill="#fff" fill-opacity=".45" />
      <text x="19" y="36" text-anchor="middle" fill="#fff" font-family="Roboto, Arial, sans-serif"
            font-weight="700" [attr.font-size]="style().label.length > 3 ? 8.5 : 10.5">{{ style().label }}</text>
    </svg>
    <span class="sr-only">{{ style().label }} file</span>
  `,
  styles: `
    :host { display: inline-flex; flex-shrink: 0; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  `,
})
export class FileBadgeComponent {
  readonly name = input.required<string>();
  readonly size = input(36);
  protected readonly style = computed<BadgeStyle>(() => {
    const ext = extensionOf(this.name());
    return BADGES[ext] ?? { color: '#7B6F72', label: (ext || 'FILE').slice(0, 4).toUpperCase() };
  });
}

// ─── Full-screen video ────────────────────────────────────────────────────

export interface VideoFullscreenData { url: string; title: string; startAt: number }

/** Black full-screen player. Closes with the position it reached, so the chat can continue there. */
@Component({
  selector: 'app-chat-video-fullscreen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule],
  template: `
    <div class="fs-root">
      <div class="fs-top">
        <button mat-icon-button (click)="close()" aria-label="Back to chat"><mat-icon>arrow_back</mat-icon></button>
        <span class="fs-title">{{ data.title }}</span>
      </div>
      <video #v class="fs-video" [src]="data.url" playsinline (click)="toggle()"
             (loadedmetadata)="onMeta()" (timeupdate)="pos.set(v.currentTime)"
             (play)="playing.set(true); claim()" (pause)="playing.set(false)" (ended)="playing.set(false)"></video>
      <div class="fs-controls">
        <button mat-icon-button (click)="toggle()" [attr.aria-label]="playing() ? 'Pause' : 'Play'">
          <mat-icon>{{ playing() ? 'pause' : 'play_arrow' }}</mat-icon>
        </button>
        <span class="fs-time">{{ clock(pos()) }}</span>
        <input type="range" class="fs-range" min="0" [max]="duration() || 0" step="0.1" [value]="pos()"
               (input)="seek($any($event.target).valueAsNumber)" aria-label="Video position" />
        <span class="fs-time">{{ clock(duration()) }}</span>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; height: 100%; }
    .fs-root { position: relative; display: flex; flex-direction: column; height: 100%; background: #000; color: #fff; }
    .fs-top { display: flex; align-items: center; gap: 8px; padding: 6px 8px; }
    .fs-top button, .fs-controls button { color: #fff; }
    .fs-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .85; }
    .fs-video { flex: 1; min-height: 0; width: 100%; object-fit: contain; background: #000; cursor: pointer; }
    .fs-controls { display: flex; align-items: center; gap: 10px; padding: 8px 16px 14px; }
    .fs-time { font-size: 13px; font-variant-numeric: tabular-nums; min-width: 38px; }
    .fs-range { flex: 1; accent-color: var(--suhana-gold, #c9a84c); }
  `,
})
export class ChatVideoFullscreenComponent implements OnDestroy {
  protected readonly data = inject<VideoFullscreenData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ChatVideoFullscreenComponent, number>);
  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('v');
  protected readonly playing = signal(false);
  protected readonly pos = signal(0);
  protected readonly duration = signal(0);
  protected readonly clock = formatClock;

  constructor() {
    // Back / Esc / backdrop all report the position reached.
    this.ref.beforeClosed().subscribe(() => this.video().nativeElement.pause());
    this.ref.backdropClick().subscribe(() => this.close());
    this.ref.keydownEvents().subscribe(e => { if (e.key === 'Escape') { e.preventDefault(); this.close(); } });
    this.ref.disableClose = true;
  }

  protected onMeta(): void {
    const el = this.video().nativeElement;
    resolveDuration(el, d => {
      this.duration.set(d);
      el.currentTime = Math.min(this.data.startAt, Math.max(0, d - 0.25));
      void el.play().catch(() => { /* autoplay refused — the member presses play */ });
    });
  }

  protected claim(): void { mediaFocus.claim(this.video().nativeElement); }

  protected toggle(): void {
    const el = this.video().nativeElement;
    if (el.paused) void el.play().catch(() => {}); else el.pause();
  }

  protected seek(t: number): void {
    this.video().nativeElement.currentTime = t;
    this.pos.set(t);
  }

  protected close(): void {
    this.ref.close(this.video().nativeElement.currentTime);
  }

  ngOnDestroy(): void { mediaFocus.release(this.video().nativeElement); }
}

// ─── Inline video ─────────────────────────────────────────────────────────

/**
 * A chat video: first frame with a play button and its length; plays in the bubble with a
 * draggable progress bar; ⛶ opens it full screen and the bubble continues from where that stopped.
 */
@Component({
  selector: 'app-chat-video',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule],
  template: `
    @if (failed()) {
      <a class="cv-failed" [href]="url()" target="_blank" rel="noopener" (click)="$event.stopPropagation()">
        <mat-icon>movie</mat-icon> Video · tap to open
      </a>
    } @else {
      <div class="cv-surface" [style.aspect-ratio]="ratio()">
        <!-- "#t=0.1" makes browsers paint the first frame instead of a blank box. -->
        <video #v [src]="url() + '#t=0.1'" preload="metadata" playsinline
               (loadedmetadata)="onMeta()" (error)="failed.set(true)"
               (timeupdate)="pos.set(v.currentTime)"
               (play)="playing.set(true); started.set(true); claim()" (pause)="playing.set(false)"
               (ended)="onEnded()" (click)="toggle($event)"></video>
        @if (!playing()) {
          <button type="button" class="cv-play" (click)="toggle($event)" aria-label="Play video">
            <mat-icon>play_arrow</mat-icon>
          </button>
        }
        <button type="button" class="cv-full" (click)="openFullscreen($event)" aria-label="Full screen" matTooltip="Full screen">
          <mat-icon>fullscreen</mat-icon>
        </button>
        @if (started()) {
          <input type="range" class="cv-range" min="0" [max]="duration() || 0" step="0.1" [value]="pos()"
                 (click)="$event.stopPropagation()" (input)="seek($any($event.target).valueAsNumber)"
                 aria-label="Video position" />
        }
        <span class="cv-time">{{ started() ? clock(pos()) + ' / ' : '' }}{{ clock(duration()) }}</span>
      </div>
    }
  `,
  styles: `
    :host { display: block; width: 260px; max-width: 100%; margin-bottom: 4px; }
    .cv-surface { position: relative; width: 100%; max-height: 340px; border-radius: 10px; overflow: hidden; background: #000; }
    video { display: block; width: 100%; height: 100%; object-fit: cover; cursor: pointer; }
    .cv-play {
      position: absolute; inset: 0; margin: auto; width: 56px; height: 56px; border-radius: 50%;
      border: none; display: grid; place-items: center; cursor: pointer;
      background: rgba(0, 0, 0, .55); color: #fff;
      mat-icon { font-size: 36px; width: 36px; height: 36px; }
      &:hover { background: rgba(0, 0, 0, .7); }
    }
    .cv-full {
      position: absolute; top: 6px; right: 6px; width: 32px; height: 32px; border-radius: 50%;
      border: none; display: grid; place-items: center; cursor: pointer;
      background: rgba(0, 0, 0, .45); color: #fff;
      mat-icon { font-size: 20px; width: 20px; height: 20px; }
    }
    .cv-range { position: absolute; left: 8px; right: 8px; bottom: 22px; width: calc(100% - 16px); accent-color: var(--suhana-gold, #c9a84c); }
    .cv-time {
      position: absolute; left: 8px; bottom: 4px; padding: 1px 6px; border-radius: 8px;
      background: rgba(0, 0, 0, .55); color: #fff; font-size: 11px; font-variant-numeric: tabular-nums;
    }
    .cv-failed {
      display: inline-flex; align-items: center; gap: 6px; padding: 10px 12px; border-radius: 10px;
      background: rgba(0, 0, 0, .08); color: inherit; text-decoration: none; font-size: .85rem;
    }
  `,
})
export class ChatVideoComponent implements OnDestroy {
  readonly url = input.required<string>();
  readonly title = input('Video');
  private readonly dialog = inject(MatDialog);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('v');
  protected readonly playing = signal(false);
  protected readonly started = signal(false);
  protected readonly failed = signal(false);
  protected readonly pos = signal(0);
  protected readonly duration = signal(0);
  /** Width / height, clamped so very tall or wide videos stay a sensible size. */
  protected readonly ratio = signal('16 / 9');
  protected readonly clock = formatClock;

  protected onMeta(): void {
    const el = this.video()?.nativeElement;
    if (!el) return;
    if (el.videoWidth && el.videoHeight) {
      this.ratio.set(String(Math.min(1.8, Math.max(0.6, el.videoWidth / el.videoHeight))));
    }
    resolveDuration(el, d => this.duration.set(d));
  }

  protected claim(): void {
    const el = this.video()?.nativeElement;
    if (el) mediaFocus.claim(el);
  }

  protected toggle(event: Event): void {
    event.stopPropagation();
    const el = this.video()?.nativeElement;
    if (!el) return;
    if (el.paused) void el.play().catch(() => this.failed.set(true)); else el.pause();
  }

  protected seek(t: number): void {
    const el = this.video()?.nativeElement;
    if (!el) return;
    el.currentTime = t;
    this.pos.set(t);
  }

  protected onEnded(): void {
    // Rewind, so the next tap plays it again.
    const el = this.video()?.nativeElement;
    if (el) el.currentTime = 0;
    this.pos.set(0);
    this.started.set(false);
  }

  protected openFullscreen(event: Event): void {
    event.stopPropagation();
    const el = this.video()?.nativeElement;
    const startAt = el?.currentTime ?? 0;
    el?.pause();
    this.dialog.open<ChatVideoFullscreenComponent, VideoFullscreenData, number>(ChatVideoFullscreenComponent, {
      data: { url: this.url(), title: this.title(), startAt },
      width: '100vw', height: '100vh', maxWidth: '100vw', maxHeight: '100vh',
      panelClass: 'chat-video-fullscreen', autoFocus: false,
    }).afterClosed().subscribe(at => {
      if (el && typeof at === 'number') {
        // Watched to the end in full screen: rewind, as when it ends in the bubble.
        if (this.duration() && at >= this.duration() - 0.25) { this.onEnded(); return; }
        el.currentTime = at;
        this.pos.set(at);
        this.started.set(at > 0);
      }
    });
  }

  ngOnDestroy(): void {
    const el = this.video()?.nativeElement;
    if (el) { el.pause(); mediaFocus.release(el); }
  }
}

// ─── Audio / voice message ────────────────────────────────────────────────

/** Play/pause, a draggable progress bar and the time — for voice messages and audio files. */
@Component({
  selector: 'app-chat-audio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule],
  template: `
    <audio #a [src]="url()" preload="metadata" (loadedmetadata)="onMeta()" (error)="failed.set(true)"
           (timeupdate)="pos.set(a.currentTime)" (play)="playing.set(true); claim()"
           (pause)="playing.set(false)" (ended)="onEnded()"></audio>
    <button type="button" class="ca-btn" (click)="toggle($event)" [disabled]="failed()"
            [attr.aria-label]="(playing() ? 'Pause ' : 'Play ') + title()">
      <mat-icon>{{ failed() ? 'error_outline' : playing() ? 'pause' : 'play_arrow' }}</mat-icon>
    </button>
    <div class="ca-body">
      <span class="ca-title">
        @if (voice()) { <mat-icon>mic</mat-icon> }
        {{ failed() ? "Can't play this audio" : title() }}
      </span>
      <input type="range" class="ca-range" min="0" [max]="duration() || 0" step="0.1" [value]="pos()"
             [disabled]="failed()" (click)="$event.stopPropagation()"
             (input)="seek($any($event.target).valueAsNumber)" [attr.aria-label]="title() + ' position'" />
      <span class="ca-time">{{ clock(playing() || pos() > 0 ? pos() : duration()) }}</span>
    </div>
  `,
  styles: `
    :host { display: flex; align-items: center; gap: 8px; width: 260px; max-width: 100%; padding: 2px 0 4px; }
    .ca-btn {
      flex-shrink: 0; width: 40px; height: 40px; border-radius: 50%; border: none; cursor: pointer;
      display: grid; place-items: center; background: rgba(0, 0, 0, .12); color: inherit;
      mat-icon { font-size: 26px; width: 26px; height: 26px; }
      &:disabled { cursor: default; opacity: .6; }
    }
    .ca-body { flex: 1; min-width: 0; display: grid; grid-template-columns: 1fr auto; align-items: center; column-gap: 6px; }
    .ca-title {
      grid-column: 1 / -1; display: flex; align-items: center; gap: 3px; font-size: .78rem; font-weight: 500;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .9;
      mat-icon { font-size: 14px; width: 14px; height: 14px; }
    }
    .ca-range { width: 100%; accent-color: currentColor; }
    .ca-time { font-size: .7rem; font-variant-numeric: tabular-nums; opacity: .8; }
  `,
})
export class ChatAudioComponent implements OnDestroy {
  readonly url = input.required<string>();
  readonly title = input('Audio');
  readonly voice = input(false);
  private readonly audio = viewChild.required<ElementRef<HTMLAudioElement>>('a');
  protected readonly playing = signal(false);
  protected readonly failed = signal(false);
  protected readonly pos = signal(0);
  protected readonly duration = signal(0);
  protected readonly clock = formatClock;

  protected onMeta(): void {
    resolveDuration(this.audio().nativeElement, d => this.duration.set(d));
  }

  protected claim(): void { mediaFocus.claim(this.audio().nativeElement); }

  protected toggle(event: Event): void {
    event.stopPropagation();
    const el = this.audio().nativeElement;
    if (el.paused) void el.play().catch(() => this.failed.set(true)); else el.pause();
  }

  protected seek(t: number): void {
    this.audio().nativeElement.currentTime = t;
    this.pos.set(t);
  }

  protected onEnded(): void {
    this.audio().nativeElement.currentTime = 0;
    this.pos.set(0);
  }

  ngOnDestroy(): void {
    const el = this.audio().nativeElement;
    el.pause();
    mediaFocus.release(el);
  }
}
