import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MaterialModule } from '../../shared/modules/material.module';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { ContactService } from '../contact/contact.service';

/**
 * Days a deleted account is kept before its data is permanently erased (decided 2026-12-21).
 * Must match ACCOUNT_RETENTION_DAYS in suhana-api, whose erasure job must be switched on
 * (ACCOUNT_ERASURE_ENABLED) before this page is published. `null` makes the page say that
 * permanent erasure is done on request.
 */
export const ACCOUNT_ERASURE_DAYS: number | null = 30;

/**
 * Public "Delete your account" page (/delete-account). Google Play requires a
 * web page where people can delete their account, or ask for it, without the
 * app. Signed-in members delete here directly (same `PATCH /settings/me/delete`
 * as Settings and the Android app); anyone else can sign in or send a request
 * through the contact API.
 */
@Component({
  selector: 'app-delete-account',
  standalone: true,
  imports: [MaterialModule, ReactiveFormsModule, RouterLink],
  templateUrl: './delete-account.component.html',
  styleUrl: './delete-account.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteAccountComponent {
  private readonly api = inject(ApiService);
  private readonly contact = inject(ContactService);
  protected readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  protected readonly erasureDays = ACCOUNT_ERASURE_DAYS;

  // Signed-in deletion
  protected readonly confirmText = this.fb.nonNullable.control('');
  protected readonly understood = this.fb.nonNullable.control(false);
  protected readonly deleting = signal(false);
  protected readonly deleted = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  // Request without signing in
  protected readonly requestForm = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(60)]],
    lastName: ['', [Validators.required, Validators.maxLength(60)]],
    email: ['', [Validators.required, Validators.email]],
    mobile: ['', [Validators.required, Validators.pattern(/^[+0-9 ()-]{7,20}$/)]],
    note: ['', [Validators.maxLength(1000)]],
  });
  protected readonly sending = signal(false);
  protected readonly requestSent = signal(false);
  protected readonly requestError = signal<string | null>(null);

  protected canDelete(): boolean {
    return this.understood.value && this.confirmText.value.trim().toUpperCase() === 'DELETE';
  }

  protected deleteNow(): void {
    this.confirmText.markAsTouched();
    this.understood.markAsTouched();
    if (!this.canDelete() || this.deleting()) return;
    this.deleting.set(true);
    this.deleteError.set(null);
    this.api.deleteAccount().subscribe({
      next: () => {
        this.deleting.set(false);
        this.deleted.set(true);
        // The account can no longer sign in; drop the local session without leaving the page.
        this.auth.clearSession();
      },
      error: (err) => {
        this.deleting.set(false);
        this.deleteError.set(
          err?.error?.message ?? 'We couldn’t delete your account. Please try again.',
        );
      },
    });
  }

  protected sendRequest(): void {
    if (this.requestForm.invalid || this.sending()) return;
    const v = this.requestForm.getRawValue();
    this.sending.set(true);
    this.requestError.set(null);
    this.contact
      .createContact({
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
        email: v.email.trim(),
        mobile: v.mobile.trim(),
        subject: 'Account deletion request',
        message:
          'Please delete my Aurora Matrimony account and the data linked to it.' +
          (v.note.trim() ? `\n\nNote from the member: ${v.note.trim()}` : ''),
      })
      .subscribe({
        next: () => {
          this.sending.set(false);
          this.requestSent.set(true);
        },
        error: (err) => {
          this.sending.set(false);
          this.requestError.set(
            err?.error?.message ?? 'We couldn’t send your request. Please try again or email us.',
          );
        },
      });
  }
}
