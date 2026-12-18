import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MaterialModule } from '../../shared/modules/material.module';
import { ChatMessage, Conversation } from '../../models/user.model';
import { DeleteScope } from '../../services/chat.service';
import { MAX_FORWARD_CHATS, isDeletedMessage } from './message-actions.util';
import { FileBadgeComponent } from './chat-media';

// ─── Delete ───────────────────────────────────────────────────────────────

export interface DeleteMessagesDialogData {
  count: number;
  /** Every selected message is the member's own, not yet deleted, and under an hour old. */
  canDeleteForEveryone: boolean;
}

/** "Delete for everyone" / "Delete for me" — closes with the chosen scope, or undefined. */
@Component({
  selector: 'app-delete-messages-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule],
  template: `
    <h2 mat-dialog-title>{{ data.count === 1 ? 'Delete message?' : 'Delete ' + data.count + ' messages?' }}</h2>
    <mat-dialog-content>
      @if (data.canDeleteForEveryone) {
        <p class="dlg-note">“Delete for everyone” replaces {{ data.count === 1 ? 'it' : 'them' }} with
          “This message was deleted” for both of you.</p>
      } @else {
        <p class="dlg-note">{{ data.count === 1 ? 'It' : 'They' }} will be removed from your view only.
          Messages can be deleted for everyone only by their sender, within an hour of sending.</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end" class="dlg-actions">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-stroked-button class="dlg-danger-outline" [mat-dialog-close]="'me'" data-testid="delete-me">
        Delete for me
      </button>
      @if (data.canDeleteForEveryone) {
        <button mat-flat-button class="dlg-danger" [mat-dialog-close]="'everyone'" data-testid="delete-everyone">
          Delete for everyone
        </button>
      }
    </mat-dialog-actions>
  `,
  styles: `
    .dlg-note { margin: 0; color: var(--app-text-secondary, #6b5557); line-height: 1.5; }
    .dlg-actions { flex-wrap: wrap; gap: 8px; }
    .dlg-danger { background: #c62828 !important; color: #fff !important; }
    .dlg-danger-outline { color: #c62828 !important; border-color: #c62828 !important; }
  `,
})
export class DeleteMessagesDialogComponent {
  protected readonly data = inject<DeleteMessagesDialogData>(MAT_DIALOG_DATA);
}

/** What the delete dialog closes with. */
export type DeleteMessagesDialogResult = DeleteScope | undefined;

// ─── Forward ──────────────────────────────────────────────────────────────

export interface ForwardMessagesDialogData {
  count: number;
  conversations: Conversation[];
}

/** Pick up to five chats; closes with their conversation ids, or undefined. */
@Component({
  selector: 'app-forward-messages-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule],
  template: `
    <h2 mat-dialog-title>Forward {{ data.count === 1 ? 'message' : data.count + ' messages' }} to…</h2>
    <mat-dialog-content class="fwd-content">
      <div class="fwd-search">
        <mat-icon>search</mat-icon>
        <input type="text" placeholder="Search chats" aria-label="Search chats"
               [value]="query()" (input)="query.set($any($event.target).value)" />
      </div>
      @if (filtered().length === 0) {
        <p class="fwd-empty">No chats match “{{ query() }}”.</p>
      }
      <div class="fwd-list" role="list">
        @for (c of filtered(); track c.id) {
          <label class="fwd-row" role="listitem" [class.disabled]="!picked().has(c.id) && full()">
            <mat-checkbox [checked]="picked().has(c.id)" [disabled]="!picked().has(c.id) && full()"
                          (change)="toggle(c.id)" [attr.data-testid]="'forward-to-' + c.id"></mat-checkbox>
            <img [src]="c.partnerProfile?.photos?.[0]?.url || '/avatar-default.svg'" alt="" class="fwd-avatar" />
            <span class="fwd-name">{{ c.partnerProfile?.firstName }} {{ c.partnerProfile?.lastName }}</span>
          </label>
        }
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <span class="fwd-count">{{ picked().size }} / {{ max }} chats</span>
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button color="primary" [disabled]="picked().size === 0" (click)="send()" data-testid="forward-send">
        <mat-icon>send</mat-icon> Forward
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .fwd-content { min-width: min(420px, 80vw); }
    .fwd-search {
      display: flex; align-items: center; gap: 8px; padding: 8px 12px; margin-bottom: 8px;
      border: 1px solid var(--app-border, #e8d5d8); border-radius: 24px; background: var(--app-input-bg, #fff);
      mat-icon { color: var(--app-text-muted, #9a8587); }
      input { flex: 1; border: none; outline: none; background: transparent; font: inherit; color: inherit; }
    }
    .fwd-list { display: flex; flex-direction: column; max-height: 50vh; overflow-y: auto; }
    .fwd-row {
      display: flex; align-items: center; gap: 10px; padding: 6px 4px; border-radius: 10px; cursor: pointer;
      &:hover { background: var(--app-tint-subtle, rgba(128, 0, 32, 0.05)); }
      &.disabled { opacity: .5; cursor: default; }
    }
    .fwd-avatar { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; }
    .fwd-name { font-weight: 500; }
    .fwd-empty { color: var(--app-text-secondary, #6b5557); }
    .fwd-count { margin-right: auto; font-size: 13px; color: var(--app-text-secondary, #6b5557); }
  `,
})
export class ForwardMessagesDialogComponent {
  protected readonly data = inject<ForwardMessagesDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ForwardMessagesDialogComponent, string[]>);
  protected readonly max = MAX_FORWARD_CHATS;
  protected readonly query = signal('');
  protected readonly picked = signal<Set<string>>(new Set());
  protected readonly full = computed(() => this.picked().size >= this.max);
  protected readonly filtered = computed(() => {
    const q = this.query().toLowerCase().trim();
    const list = this.data.conversations.filter(c => !c.id.startsWith('conv_'));
    if (!q) return list;
    return list.filter(c =>
      `${c.partnerProfile?.firstName ?? ''} ${c.partnerProfile?.lastName ?? ''}`.toLowerCase().includes(q));
  });

  protected toggle(id: string): void {
    this.picked.update(set => {
      const next = new Set(set);
      if (!next.delete(id) && next.size < this.max) next.add(id);
      return next;
    });
  }

  protected send(): void {
    this.ref.close([...this.picked()]);
  }
}

// ─── Message info ─────────────────────────────────────────────────────────

export interface MessageInfoDialogData {
  message: ChatMessage;
  mine: boolean;
  partnerName: string;
}

/** Sent time, seen state and labels. The API records that a message was read, not when. */
@Component({
  selector: 'app-message-info-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule, DatePipe],
  template: `
    <h2 mat-dialog-title>Message info</h2>
    <mat-dialog-content>
      <dl class="info-list">
        <div><dt><mat-icon>schedule</mat-icon> {{ data.mine ? 'Sent' : 'Received' }}</dt>
          <dd>{{ data.message.timestamp | date:'EEE d MMM y, h:mm a' }}</dd></div>
        @if (data.mine && !deleted) {
          <div><dt><mat-icon [class.seen]="data.message.isRead">done_all</mat-icon> Seen</dt>
            <dd>{{ data.message.isRead ? 'Seen by ' + data.partnerName : 'Not seen yet' }}</dd></div>
        }
        @if (data.message.isForwarded) {
          <div><dt><mat-icon>shortcut</mat-icon> Forwarded</dt><dd>Yes</dd></div>
        }
        @if (data.message.replyTo) {
          <div><dt><mat-icon>reply</mat-icon> Reply</dt><dd>Replies to an earlier message</dd></div>
        }
        @if (deleted) {
          <div><dt><mat-icon>block</mat-icon> Deleted</dt>
            <dd>{{ data.message.deletedAt ? (data.message.deletedAt | date:'EEE d MMM y, h:mm a') : 'Yes' }}</dd></div>
        }
      </dl>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: `
    .info-list { margin: 0; display: flex; flex-direction: column; gap: 12px; min-width: min(320px, 80vw); }
    .info-list div { display: flex; flex-direction: column; gap: 2px; }
    dt { display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: 13px;
      color: var(--app-text-secondary, #6b5557);
      mat-icon { font-size: 18px; width: 18px; height: 18px; } }
    dd { margin: 0 0 0 24px; }
    .seen { color: #34b7f1; }
  `,
})
export class MessageInfoDialogComponent {
  protected readonly data = inject<MessageInfoDialogData>(MAT_DIALOG_DATA);
  protected readonly deleted = isDeletedMessage(this.data.message);
}

// ─── Send files (preview before sending) ─────────────────────────────────

export interface SendFilesDialogData {
  files: File[];
  partnerName: string;
}

/** "Send this photo to Arjun?" — photos are previewed, other files show their type badge. */
@Component({
  selector: 'app-send-files-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule, FileBadgeComponent],
  template: `
    <h2 mat-dialog-title>Send {{ what }} to {{ data.partnerName }}?</h2>
    <mat-dialog-content class="sf-content">
      @for (item of items; track item.file) {
        @if (item.preview) {
          <img [src]="item.preview" [alt]="item.file.name" class="sf-photo" />
        } @else {
          <div class="sf-file">
            @if (item.kind === 'video') {
              <span class="sf-icon"><mat-icon>movie</mat-icon></span>
            } @else if (item.kind === 'audio') {
              <span class="sf-icon"><mat-icon>audiotrack</mat-icon></span>
            } @else {
              <app-file-badge [name]="item.file.name" [size]="34" />
            }
            <div class="sf-meta">
              <span class="sf-name">{{ item.file.name }}</span>
              <span class="sf-size">{{ sizeOf(item.file.size) }}</span>
            </div>
          </div>
        }
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button color="primary" [mat-dialog-close]="true" data-testid="send-files">
        <mat-icon>send</mat-icon> Send
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .sf-content { display: flex; flex-direction: column; gap: 10px; min-width: min(380px, 80vw); }
    .sf-photo { display: block; max-width: 100%; max-height: 320px; margin: 0 auto; border-radius: 12px; object-fit: contain; }
    .sf-file { display: flex; align-items: center; gap: 12px; padding: 8px 10px; border-radius: 12px;
      border: 1px solid var(--app-border, #e8d5d8); }
    .sf-icon { display: grid; place-items: center; width: 34px; height: 40px; color: var(--suhana-maroon); }
    .sf-meta { min-width: 0; display: flex; flex-direction: column; }
    .sf-name { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sf-size { font-size: 12px; color: var(--app-text-secondary, #6b5557); }
  `,
})
export class SendFilesDialogComponent implements OnDestroy {
  protected readonly data = inject<SendFilesDialogData>(MAT_DIALOG_DATA);
  protected readonly items = this.data.files.map(file => {
    const kind = file.type.startsWith('image/') ? 'image'
      : file.type.startsWith('video/') ? 'video'
        : file.type.startsWith('audio/') ? 'audio' : 'document';
    return { file, kind, preview: kind === 'image' ? URL.createObjectURL(file) : null };
  });
  protected readonly what = (() => {
    if (this.items.length > 1) return `${this.items.length} files`;
    switch (this.items[0]?.kind) {
      case 'image': return 'this photo';
      case 'video': return 'this video';
      case 'audio': return 'this audio file';
      default: return 'this file';
    }
  })();

  protected sizeOf(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  ngOnDestroy(): void {
    this.items.forEach(i => i.preview && URL.revokeObjectURL(i.preview));
  }
}
