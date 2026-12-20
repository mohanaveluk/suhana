import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Today at midnight — use as a datepicker's [max] so future days can't be picked. */
export function todayDate(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Rejects a date after today (`{ futureDate: true }`). The datepicker's [max]
 * stops picking one; this also catches a date typed into the field.
 */
export function pastDateValidator(control: AbstractControl): ValidationErrors | null {
  const v = control.value;
  if (!v) return null;
  const d = new Date(v);
  if (isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d.getTime() > todayDate().getTime() ? { futureDate: true } : null;
}
