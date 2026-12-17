import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { ERROR_MESSAGES, SAVE_NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  JobResponse,
  JobStatus,
  SwaggerException,
  UpdateJobRequest,
} from '../../../api/generated/api-client';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { JobService } from '../job.service';
import { accessibleName, findDialogIn, text } from '../jobs.testing';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { JobForm } from './job-form';

/*
 * Edit job: the New job sheet in edit mode, set by its `job` input (Design Note 3.6-T2, decisions A1 and B1;
 * `layouts/job-edit/edit_job*`). The sheet is created on its own, as `job-form-visits.spec.ts` does; the Job screen
 * around it is pinned by `job-page-edit.spec.ts`. The server is stubbed at `JobService.update`. Everything is found by
 * role, accessible name and visible text only.
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };
const ID = 'job-1';
const DESCRIPTION = 'Replace the kitchen faucet';
const ADDRESS = '48 Pine Ave, Austin, TX';
const DESCRIPTION_REQUIRED = 'Add a job description.';
const TOO_LONG = 'This is too long. Please shorten it.';
const CONFLICT = 'This was changed on another device. Reload to see the latest.';

function activeJob(overrides: Partial<JobResponse> = {}): JobResponse {
  return {
    id: ID,
    status: JobStatus.Active,
    createdOn: '2026-11-18',
    canceledOn: undefined,
    paidOn: undefined,
    customer: {
      id: 'c-oak-lane',
      name: 'Oak Lane Rentals',
      email: 'office@oaklane.example.com',
      phone: '5552345678',
    },
    address: ADDRESS,
    description: DESCRIPTION,
    visits: [
      {
        id: 'v-1',
        date: '2026-11-26',
        startTime: '09:00:00',
        endTime: '10:00:00',
        purpose: 'Visit Alpha',
        version: 0,
      },
    ],
    version: 2,
    canBeDeleted: true,
    hasDraftDocuments: false,
    hasExpenses: false,
    expenses: [],
    expensesTotal: 0,
    estimate: undefined,
    invoice: undefined,
    ...overrides,
  };
}

function problem(status: number, code: string, extra: Record<string, unknown> = {}) {
  return { type: 't', title: 'x', status, code, ...extra };
}

function refusedOnId(code: ApiFieldErrorCode) {
  return problem(400, ApiProblemDetailsCode.Validation_failed, { errors: [{ field: 'id', code }] });
}

type Emitted = 'closed' | 'reloadRequested' | ['saved', JobResponse] | ['navigated', string];

describe('JobForm: Edit job', () => {
  let fixture: ComponentFixture<JobForm>;
  let update: ReturnType<
    typeof vi.fn<(id: string, body: UpdateJobRequest) => Observable<JobResponse>>
  >;
  let create: ReturnType<typeof vi.fn>;
  let emitted: Emitted[];

  beforeEach(async () => {
    update = vi.fn();
    create = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        ToastService,
        { provide: JobService, useValue: { create, update, visitsOn: () => of([]) } },
        { provide: VISIT_NOW, useValue: () => NOW },
      ],
    });
    await show(activeJob());
  });

  afterEach(() => {
    fixture.destroy();
    (fixture.nativeElement as HTMLElement).remove();
  });

  async function show(job: JobResponse): Promise<void> {
    if (fixture) {
      fixture.destroy();
      (fixture.nativeElement as HTMLElement).remove();
    }
    fixture = TestBed.createComponent(JobForm);
    fixture.componentRef.setInput('job', job);
    emitted = [];
    const form = fixture.componentInstance;
    form.closed.subscribe(() => emitted.push('closed'));
    form.reloadRequested.subscribe(() => emitted.push('reloadRequested'));
    form.saved.subscribe((saved) => emitted.push(['saved', saved]));
    form.navigated.subscribe((url) => emitted.push(['navigated', url]));
    // The element must be in the document for focus to work.
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    await settle();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  }

  function sheet(): HTMLElement {
    const found = findDialogIn(root(), 'Edit job');
    if (!found) {
      throw new Error('No dialog named "Edit job" is shown');
    }
    return found;
  }

  function named(scope: ParentNode, name: string): HTMLButtonElement | null {
    return (
      [...scope.querySelectorAll<HTMLButtonElement>('button')].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  async function tap(scope: ParentNode, name: string): Promise<void> {
    const found = named(scope, name);
    if (!found) {
      throw new Error(`No button "${name}" in ${text(scope as Element).slice(0, 100)}`);
    }
    found.click();
    await settle();
  }

  /** The text fields of the sheet, top to bottom, by accessible name. */
  function fields(): string[] {
    return [...sheet().querySelectorAll<HTMLElement>('input, textarea')].map(accessibleName);
  }

  function field(name: string): HTMLInputElement | HTMLTextAreaElement {
    const found = [
      ...sheet().querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'),
    ].find((candidate) => accessibleName(candidate).startsWith(name));
    if (!found) {
      throw new Error(`No field "${name}"`);
    }
    return found;
  }

  async function type(name: string, value: string): Promise<void> {
    const input = field(name);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  function errorsOf(name: string): string {
    const ids = field(name).getAttribute('aria-describedby') ?? '';
    return ids
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => text(document.getElementById(id) ?? document.createElement('p')))
      .join(' ');
  }

  async function save(): Promise<void> {
    await tap(sheet(), 'Save');
  }

  function sent(): UpdateJobRequest[] {
    return update.mock.calls.map(([, body]) => body);
  }

  it('is a sheet "Edit job" with Address, then Job description, filled from the Job, and no Customer or Visits', () => {
    const names = fields();
    expect(names).toHaveLength(2);
    expect(names[0]).toBe('Address');
    expect(names[1]).toMatch(/^Job description/);
    expect(field('Address').value).toBe(ADDRESS);
    expect(field('Job description').value).toBe(DESCRIPTION);
    expect(findDialogIn(root(), 'New job')).toBeNull();

    const whole = text(sheet());
    expect(whole).not.toContain('Customer');
    expect(whole).not.toContain('Oak Lane Rentals');
    expect(whole).not.toContain('Visits');
    expect(whole).not.toContain('Visit Alpha');
    expect(named(sheet(), 'Add visit')).toBeNull();
    expect(named(sheet(), 'Choose customer')).toBeNull();
    expect(
      [...sheet().querySelectorAll('button')].map(accessibleName).filter((name) => name !== ''),
    ).toEqual(['Close', 'Cancel', 'Save']);
  });

  it('fills an empty Address for a Job with none', async () => {
    await show(activeJob({ address: undefined }));

    expect(field('Address').value).toBe('');
    expect(field('Job description').value).toBe(DESCRIPTION);
  });

  it.each([
    ['empty', '', DESCRIPTION_REQUIRED],
    ['spaces only', '    ', DESCRIPTION_REQUIRED],
    ['101 characters', 'x'.repeat(101), TOO_LONG],
  ])(
    'with a Job description %s shows its error under the field, focuses it and sends nothing',
    async (_, value, message) => {
      await type('Job description', value);
      await save();

      expect(errorsOf('Job description')).toContain(message);
      expect(document.activeElement).toBe(field('Job description'));
      expect(update).not.toHaveBeenCalled();
      expect(emitted).toEqual([]);
    },
  );

  it('never cuts off typing: 101 characters stay in the field', async () => {
    await type('Job description', 'y'.repeat(101));

    expect(field('Job description').value).toHaveLength(101);
  });

  it('Save with changed values sends the update once, with the cleaned values and the version, and emits the returned Job', async () => {
    const edited = activeJob({ description: 'Replace the bathroom faucet', version: 3 });
    update.mockReturnValue(of(edited));

    await type('Address', '  9 Elm Ave,   Austin, TX  ');
    await type('Job description', '  Replace the bathroom faucet ');
    await save();

    expect(update).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledWith(ID, {
      description: 'Replace the bathroom faucet',
      address: '9 Elm Ave, Austin, TX',
      version: 2,
    });
    expect(emitted).toEqual([['saved', edited]]);
    expect(create).not.toHaveBeenCalled();
  });

  it('an emptied Address is sent as none', async () => {
    update.mockReturnValue(of(activeJob({ address: undefined, version: 3 })));

    await type('Address', '   ');
    await save();

    expect(sent()).toEqual([{ description: DESCRIPTION, address: undefined, version: 2 }]);
  });

  it('a double tap on Save sends once', async () => {
    const answer = new Subject<JobResponse>();
    update.mockReturnValue(answer);
    await type('Job description', 'Replace the bathroom faucet');

    named(sheet(), 'Save')!.click();
    named(sheet(), 'Save')!.click();
    await settle();

    expect(update).toHaveBeenCalledOnce();

    answer.next(activeJob({ description: 'Replace the bathroom faucet', version: 3 }));
    answer.complete();
    await settle();

    expect(update).toHaveBeenCalledOnce();
    expect(emitted).toHaveLength(1);
  });

  it('Save with the values of the Job (as typed or with extra spaces) sends nothing and closes', async () => {
    await save();

    expect(update).not.toHaveBeenCalled();
    expect(emitted).toEqual(['closed']);

    await show(activeJob());
    await type('Job description', `  ${DESCRIPTION}  `);
    await save();

    expect(update).not.toHaveBeenCalled();
    expect(emitted).toEqual(['closed']);
  });

  /** The banner in the sheet that shows `message`; its class `banner-<variant>` tells its colour. */
  function banner(message: string): HTMLElement | null {
    return (
      [...sheet().querySelectorAll<HTMLElement>('app-banner')].find((candidate) =>
        text(candidate).includes(message),
      ) ?? null
    );
  }

  it.each([
    ['no signal', () => new SwaggerException('x', 0, '', {}, null)],
    ['a 500', () => problem(500, ApiProblemDetailsCode.Server_unexpected)],
  ])(
    'with %s shows "Couldn\'t save" with Try again and keeps what was typed; Try again saves the values as they are now',
    async (_, error) => {
      const edited = activeJob({ description: 'Second try', version: 3 });
      update.mockReturnValueOnce(throwError(error)).mockReturnValueOnce(of(edited));

      await type('Job description', 'First try');
      await save();

      expect(text(sheet())).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(banner(SAVE_NETWORK_ERROR_MESSAGE)?.classList.contains('banner-danger')).toBe(true);
      expect(field('Job description').value).toBe('First try');
      expect(emitted).toEqual([]);

      await type('Job description', 'Second try');
      await tap(sheet(), 'Try again');

      expect(update).toHaveBeenCalledTimes(2);
      expect(sent()[1]).toEqual({ description: 'Second try', address: ADDRESS, version: 2 });
      expect(emitted).toEqual([['saved', edited]]);
    },
  );

  it('when another device changed the Job shows the conflict banner with Reload, which asks the page to read the Job', async () => {
    update.mockReturnValue(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );

    await type('Job description', 'Replace the bathroom faucet');
    await save();

    expect(text(sheet())).toContain(CONFLICT);
    expect(banner(CONFLICT)?.classList.contains('banner-warning')).toBe(true);
    expect(text(sheet())).not.toContain(SAVE_NETWORK_ERROR_MESSAGE);
    expect(named(sheet(), 'Try again')).toBeNull();
    expect(field('Job description').value).toBe('Replace the bathroom faucet');
    expect(emitted).toEqual([]);

    await tap(sheet(), 'Reload');

    expect(emitted).toEqual(['reloadRequested']);
    expect(update).toHaveBeenCalledOnce();
  });

  it.each([
    ['job.locked on id', () => refusedOnId(ApiFieldErrorCode.Job_locked)],
    ['job.completed_locked on id', () => refusedOnId(ApiFieldErrorCode.Job_completed_locked)],
    ['a 404', () => problem(404, ApiProblemDetailsCode.Resource_not_found)],
    ['a bare 404', () => new SwaggerException('x', 404, '', {}, null)],
  ])('with %s asks the page to read the Job at once, with no banner', async (_, error) => {
    update.mockReturnValue(throwError(error));

    await type('Job description', 'Replace the bathroom faucet');
    await save();

    expect(emitted).toEqual(['reloadRequested']);
    expect(text(sheet())).not.toContain(CONFLICT);
    expect(text(sheet())).not.toContain(SAVE_NETWORK_ERROR_MESSAGE);
    expect(named(sheet(), 'Reload')).toBeNull();
    expect(named(sheet(), 'Try again')).toBeNull();
  });

  it('shows the field codes of a 400 under their fields', async () => {
    update.mockReturnValue(
      throwError(() =>
        problem(400, ApiProblemDetailsCode.Validation_failed, {
          errors: [{ field: 'address', code: ApiProblemDetailsCode.Job_address_invalid }],
        }),
      ),
    );

    await type('Address', '9 Elm Ave');
    await save();

    // The submission's errors land after the answer: one more round of rendering shows them.
    await settle();

    expect(errorsOf('Address')).toContain(
      ERROR_MESSAGES[ApiProblemDetailsCode.Job_address_invalid],
    );
    expect(emitted).toEqual([]);
  });

  it('✕ and Cancel close an unchanged sheet at once', async () => {
    await tap(sheet(), 'Close');
    expect(emitted).toEqual(['closed']);

    await show(activeJob());
    await tap(sheet(), 'Cancel');
    expect(emitted).toEqual(['closed']);
  });

  it('Cancel after a change asks "Discard changes?" first; Discard closes it with nothing sent', async () => {
    await type('Address', '9 Elm Ave, Austin, TX');
    await tap(sheet(), 'Cancel');

    const dialog = discardDialog(root());
    expect(dialog).not.toBeNull();
    expect(emitted).toEqual([]);

    await tap(dialog!, 'Discard');
    await settle();

    expect(emitted).toEqual(['closed']);
    expect(update).not.toHaveBeenCalled();
  });

  it('typing the values of the Job back counts as unchanged', async () => {
    await type('Address', '9 Elm Ave, Austin, TX');
    await type('Address', ADDRESS);
    await tap(sheet(), 'Cancel');

    expect(discardDialog(root())).toBeNull();
    expect(emitted).toEqual(['closed']);
  });

  it('Back (requestClose) acts as ✕', async () => {
    fixture.componentInstance.requestClose();
    await settle();
    expect(emitted).toEqual(['closed']);

    await show(activeJob());
    await type('Job description', 'Changed');
    fixture.componentInstance.requestClose();
    await settle();

    expect(discardDialog(root())).not.toBeNull();
    expect(emitted).toEqual([]);
  });

  it('an answer that comes after the sheet is gone emits nothing', async () => {
    for (const late of [
      (answer: Subject<JobResponse>) => answer.next(activeJob({ version: 3 })),
      (answer: Subject<JobResponse>) =>
        answer.error(problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    ]) {
      await show(activeJob());
      const answer = new Subject<JobResponse>();
      update.mockReturnValue(answer);
      await type('Job description', 'Changed');
      await save();

      fixture.destroy();
      late(answer);

      expect(emitted).toEqual([]);
    }
  });
});
