import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { firstValueFrom } from 'rxjs';

import { MaterialModule } from '../../../shared/modules/material.module';
import { ApiService } from '../../../services/api.service';
import {
  ErasureDryRun, ErasureOverview, MemberReport, MemberReportDetail, MemberReportPage, MemberReportStatus,
  ReportDecision, ReportedPersonState,
} from '../../../models/member-report.model';
import { AdminLayoutComponent } from '../layout/admin-layout.component';

interface DecisionText { title: string; effect: string; button: string; warn: boolean }

const DECISIONS: Record<ReportDecision, DecisionText> = {
  DISMISS: { title: 'Dismiss this report?', effect: 'The report is closed. Nothing happens to the member.', button: 'Dismiss', warn: false },
  WARN: {
    title: 'Warn this member?',
    effect: 'They get an email saying a report was upheld. It does not say who reported them. All open reports about them are closed.',
    button: 'Send warning', warn: false,
  },
  SUSPEND: {
    title: 'Suspend this member?',
    effect: 'They are signed out and can’t sign in until you lift the suspension. All open reports about them are closed.',
    button: 'Suspend', warn: true,
  },
  REMOVE: {
    title: 'Remove this member?',
    effect: 'Their account is deleted now and can’t be restored here. Their data is permanently erased when the retention period ends.',
    button: 'Remove member', warn: true,
  },
};

/** Says what the decision does and takes the admin's private note. Closes with the note, or undefined. */
@Component({
  selector: 'app-report-decision-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule, ReactiveFormsModule],
  template: `
    <h2 mat-dialog-title>{{ text.title }}</h2>
    <mat-dialog-content>
      <p><strong>{{ data.report.reported.name }}</strong>: {{ text.effect }}</p>
      <mat-form-field appearance="outline" style="width: 100%">
        <mat-label>Note for admins (optional)</mat-label>
        <textarea matInput rows="3" maxlength="1000" [formControl]="note"></textarea>
        <mat-hint>The member never sees this.</mat-hint>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close()">Cancel</button>
      <button mat-flat-button type="button" [color]="text.warn ? 'warn' : 'primary'"
              (click)="ref.close(note.value.trim())">{{ text.button }}</button>
    </mat-dialog-actions>
  `,
})
export class ReportDecisionDialogComponent {
  protected readonly ref = inject(MatDialogRef<ReportDecisionDialogComponent, string>);
  protected readonly data = inject<{ report: MemberReport; decision: ReportDecision }>(MAT_DIALOG_DATA);
  protected readonly text = DECISIONS[this.data.decision];
  protected readonly note = new FormControl('', { nonNullable: true, validators: [Validators.maxLength(1000)] });
}

@Component({
  selector: 'app-member-reports',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule, MatPaginatorModule, DatePipe, AdminLayoutComponent],
  templateUrl: './member-reports.component.html',
  styleUrl: './member-reports.component.scss',
})
export class MemberReportsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  protected readonly filters: Array<{ value: MemberReportStatus | ''; label: string }> = [
    { value: 'OPEN', label: 'To review' },
    { value: 'ACTIONED', label: 'Acted on' },
    { value: 'DISMISSED', label: 'Dismissed' },
    { value: '', label: 'All' },
  ];
  protected readonly stateLabels: Record<ReportedPersonState, string> = {
    ACTIVE: 'Active', INACTIVE: 'Not active', SUSPENDED: 'Suspended', DELETED: 'Account deleted', ERASED: 'Erased',
  };
  protected readonly actionLabels = { WARN: 'Warned', SUSPEND: 'Suspended', REMOVE: 'Removed' } as const;
  protected readonly pageSize = 20;

  protected readonly status = signal<MemberReportStatus | ''>('OPEN');
  protected readonly page = signal<MemberReportPage | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  /** The report shown in full, with the other reports about the same member. */
  protected readonly open = signal<MemberReportDetail | null>(null);
  protected readonly busy = signal(false);

  protected readonly erasure = signal<ErasureOverview | null>(null);
  protected readonly erasureError = signal(false);
  protected readonly dryRun = signal<ErasureDryRun | null>(null);
  protected readonly dryRunning = signal(false);

  ngOnInit(): void {
    void this.load();
    void this.loadErasure();
  }

  protected setStatus(status: MemberReportStatus | ''): void {
    this.status.set(status);
    void this.load();
  }

  protected onPage(e: PageEvent): void {
    void this.load(e.pageIndex + 1);
  }

  protected async load(page = 1): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.open.set(null);
    const status = this.status();
    try {
      const result = await firstValueFrom(this.api.getMemberReports(status, page, this.pageSize));
      if (status !== this.status()) return; // another filter was chosen meanwhile
      this.page.set(result);
    } catch (e: any) {
      this.error.set(e?.status === 403 ? 'You need admin access to view member reports.' : 'Could not load the reports. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  protected async toggle(report: MemberReport): Promise<void> {
    if (this.open()?.id === report.id) return this.open.set(null);
    try {
      this.open.set(await firstValueFrom(this.api.getMemberReport(report.id)));
    } catch (e) {
      this.showError(e);
    }
  }

  protected async decide(report: MemberReport, decision: ReportDecision): Promise<void> {
    const note = await firstValueFrom(
      this.dialog.open<ReportDecisionDialogComponent, unknown, string>(ReportDecisionDialogComponent, {
        width: '480px', data: { report, decision },
      }).afterClosed(),
    );
    if (note === undefined || this.busy()) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.decideMemberReport(report.id, decision, note));
      this.snack.open('Report handled', 'OK', { duration: 3000 });
      void this.loadErasure();
    } catch (e) {
      this.showError(e);
    } finally {
      this.busy.set(false);
    }
    await this.load(this.page()?.page ?? 1);
  }

  protected async lift(report: MemberReport): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.liftMemberSuspension(report.reported.id));
      this.snack.open(`${report.reported.name} can sign in again`, 'OK', { duration: 3000 });
      await this.load(this.page()?.page ?? 1);
    } catch (e) {
      this.showError(e);
    } finally {
      this.busy.set(false);
    }
  }

  protected async checkErasure(): Promise<void> {
    this.dryRunning.set(true);
    try {
      this.dryRun.set(await firstValueFrom(this.api.dryRunAccountErasure()));
    } catch (e) {
      this.showError(e);
    } finally {
      this.dryRunning.set(false);
    }
  }

  protected rowsOf(rows: Record<string, number>): number {
    return Object.values(rows).reduce((sum, n) => sum + n, 0);
  }

  private async loadErasure(): Promise<void> {
    try {
      this.erasure.set(await firstValueFrom(this.api.getAccountErasure()));
      this.erasureError.set(false);
    } catch {
      this.erasureError.set(true);
    }
  }

  private showError(e: any): void {
    this.snack.open(e?.error?.message ?? 'Something went wrong. Please try again.', 'OK', { duration: 6000 });
  }
}
