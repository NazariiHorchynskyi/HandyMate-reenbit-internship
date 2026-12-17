import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { ApiProblemDetailsCode, JobResponse, JobStatus } from '../../../api/generated/api-client';
import { JobService } from '../job.service';
import { CENTRED_LOAD_ERROR, shownLoadError } from '../jobs.testing';
import {
  JOB_ID,
  JobScreen,
  expense,
  expenses,
  jobWith,
  problem,
  provideJobScreen,
} from './job-page-expenses.testing';

/*
 * The Expenses fold and the limit of 20 on the Job screen (Design Note 6.3/6.4/6.5-T1, decisions 1, 2, 5 and 6): the
 * fold is kept while the Provider is on the Job screen and folds each time it opens; at 20 the focus goes to "Show all"
 * wherever it goes to Add expense with fewer.
 */

const JOB_URL = `/jobs/${JOB_ID}`;
const OTHER_JOB_URL = '/jobs/job-2';
const SHOW_ALL_20 = 'Show all 20 expenses';

const CHANGED = () => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere);
const GONE = () => problem(404, ApiProblemDetailsCode.Resource_not_found);
const TOO_MANY = () =>
  problem(400, ApiProblemDetailsCode.Validation_failed, [
    { field: 'expenses', code: ApiProblemDetailsCode.Expense_too_many },
  ]);

describe('JobPage: the Expenses fold and the limit of 20', () => {
  let screen: JobScreen;
  const get = vi.fn<JobService['get']>();
  const addExpense = vi.fn<JobService['addExpense']>();
  const updateExpense = vi.fn<JobService['updateExpense']>();
  const deleteExpense = vi.fn<JobService['deleteExpense']>();

  beforeEach(async () => {
    for (const call of [get, addExpense, updateExpense, deleteExpense]) {
      call.mockReset();
    }
    deleteExpense.mockReturnValue(of(undefined));
    TestBed.configureTestingModule({
      providers: provideJobScreen({ get, addExpense, updateExpense, deleteExpense }),
    });
    screen = await JobScreen.create();
  });

  async function open(job: JobResponse): Promise<void> {
    get.mockReturnValue(of(job));
    await screen.go(JOB_URL);
  }

  function names(...numbers: number[]): string[] {
    return numbers.map((number) => `Expense ${number}`);
  }

  describe('the fold', () => {
    it('opens folded, and opens and folds on a tap with no request', async () => {
      await open(jobWith(expenses(5)));
      expect(screen.shownExpenses()).toEqual(names(3, 4, 5));

      await screen.tap('Show all 5 expenses');
      expect(screen.shownExpenses()).toEqual(names(1, 2, 3, 4, 5));
      expect(screen.total()).toBe('Total $25.00');

      await screen.tap('Show fewer');
      expect(screen.shownExpenses()).toEqual(names(3, 4, 5));
      expect(get).toHaveBeenCalledOnce();
    });

    it('a 6th expense saved while it is folded is the bottom row, and the button counts it', async () => {
      await open(jobWith(expenses(5)));
      addExpense.mockReturnValue(of(expense(6)));

      await screen.addExpense('Expense 6', '5');

      expect(screen.shownExpenses()).toEqual(names(4, 5, 6));
      expect(screen.control('Show all 6 expenses')).not.toBeNull();
      expect(screen.total()).toBe('Total $30.00');
      expect(screen.focused()).toBe('Add expense');
    });

    it('stays open after an add', async () => {
      await open(jobWith(expenses(5)));
      await screen.tap('Show all 5 expenses');
      addExpense.mockReturnValue(of(expense(6)));

      await screen.addExpense('Expense 6', '5');

      expect(screen.shownExpenses()).toEqual(names(1, 2, 3, 4, 5, 6));
      expect(screen.control('Show fewer')).not.toBeNull();
    });

    it('stays open after an edit, with the focus on the row', async () => {
      await open(jobWith(expenses(5)));
      await screen.tap('Show all 5 expenses');
      updateExpense.mockReturnValue(of({ ...expense(1, 7), version: 1 }));

      await screen.changeAmount('Expense 1, $5.00', '7');

      expect(screen.shownExpenses()).toEqual(names(1, 2, 3, 4, 5));
      expect(screen.focused()).toBe('Expense 1, $7.00');
    });

    it('stays open after a delete, also when the list was short in between', async () => {
      await open(jobWith(expenses(4)));
      await screen.tap('Show all 4 expenses');

      await screen.deleteExpense('Expense 4, $5.00');
      expect(screen.shownExpenses()).toEqual(names(1, 2, 3));
      expect(screen.control('Show fewer')).toBeNull();

      addExpense.mockReturnValue(of(expense(5)));
      await screen.addExpense('Expense 5', '5');
      expect(screen.shownExpenses()).toEqual(names(1, 2, 3, 5));
      expect(screen.control('Show fewer')).not.toBeNull();
    });

    it('stays open when the Job is read again, and works while it is read', async () => {
      await open(jobWith(expenses(5)));
      updateExpense.mockReturnValue(throwError(CHANGED));
      await screen.changeAmount('Expense 5, $5.00', '7');
      const answer = new Subject<JobResponse>();
      get.mockReturnValue(answer);
      await screen.tap('Reload');

      await screen.tap('Show all 5 expenses');
      expect(screen.shownExpenses()).toEqual(names(1, 2, 3, 4, 5));

      answer.next(jobWith(expenses(6)));
      answer.complete();
      await screen.settle();
      expect(screen.shownExpenses()).toEqual(names(1, 2, 3, 4, 5, 6));
    });

    it('stays open after a Reload that failed and Try again', async () => {
      await open(jobWith(expenses(5)));
      await screen.tap('Show all 5 expenses');
      updateExpense.mockReturnValue(throwError(CHANGED));
      await screen.changeAmount('Expense 5, $5.00', '7');
      get.mockReturnValue(throwError(() => problem(500, 'unexpected')));
      await screen.tap('Reload');
      expect(shownLoadError(screen.root)).toEqual(CENTRED_LOAD_ERROR);

      get.mockReturnValue(of(jobWith(expenses(5))));
      await screen.tap('Try again');

      expect(screen.shownExpenses()).toEqual(names(1, 2, 3, 4, 5));
      expect(screen.control('Show fewer')).not.toBeNull();
    });

    it('is folded when the screen is left and opened again', async () => {
      await open(jobWith(expenses(5)));
      await screen.tap('Show all 5 expenses');

      await screen.go('/customers');
      await screen.go(JOB_URL);

      expect(screen.shownExpenses()).toEqual(names(3, 4, 5));
    });

    it('is folded on another Job, and on the first one after it', async () => {
      await open(jobWith(expenses(5)));
      await screen.tap('Show all 5 expenses');

      get.mockReturnValue(of(jobWith(expenses(6), { id: 'job-2' })));
      await screen.go(OTHER_JOB_URL);
      expect(screen.shownExpenses()).toEqual(names(4, 5, 6));

      get.mockReturnValue(of(jobWith(expenses(5))));
      await screen.go(JOB_URL);
      expect(screen.shownExpenses()).toEqual(names(3, 4, 5));
    });
  });

  describe('20 expenses', () => {
    it('the 20th saved here hides Add expense and puts the focus on "Show all 20 expenses"', async () => {
      await open(jobWith(expenses(19)));
      addExpense.mockReturnValue(of(expense(20)));

      await screen.addExpense('Expense 20', '5');

      expect(screen.sheet()).toBeNull();
      expect(screen.shownExpenses()).toEqual(names(18, 19, 20));
      expect(screen.control('Add expense')).toBeNull();
      expect(screen.focused()).toBe(SHOW_ALL_20);
    });

    it('the 20th saved here with the list open puts the focus on "Show fewer"', async () => {
      await open(jobWith(expenses(19)));
      await screen.tap('Show all 19 expenses');
      addExpense.mockReturnValue(of(expense(20)));

      await screen.addExpense('Expense 20', '5');

      expect(screen.shownExpenses()).toHaveLength(20);
      expect(screen.focused()).toBe('Show fewer');
    });

    it.each([JobStatus.Active, JobStatus.Completed, JobStatus.Canceled])(
      'on a %s Job a row opens Edit expense, and a delete brings Add expense back with the focus',
      async (status) => {
        await open(jobWith(expenses(20), { status }));
        expect(screen.control('Add expense')).toBeNull();

        await screen.deleteExpense('Expense 20, $5.00');

        expect(deleteExpense).toHaveBeenCalledWith(JOB_ID, 'x-20', 0);
        expect(screen.shownExpenses()).toEqual(names(17, 18, 19));
        expect(screen.control('Show all 19 expenses')).not.toBeNull();
        expect(screen.focused()).toBe('Add expense');
      },
    );

    it('Reload after a 409 on Edit expense puts the focus on "Show all 20 expenses"', async () => {
      await open(jobWith(expenses(20)));
      updateExpense.mockReturnValue(throwError(CHANGED));

      await screen.changeAmount('Expense 20, $5.00', '7');
      await screen.tap('Reload');

      expect(screen.sheet()).toBeNull();
      expect(get).toHaveBeenCalledTimes(2);
      expect(screen.focused()).toBe(SHOW_ALL_20);
    });

    it('a 404 on Edit expense puts the focus on "Show all", and Add expense is back with 19', async () => {
      await open(jobWith(expenses(20)));
      updateExpense.mockReturnValue(throwError(GONE));
      const answer = new Subject<JobResponse>();
      get.mockReturnValue(answer);

      await screen.changeAmount('Expense 20, $5.00', '7');
      expect(screen.sheet()).toBeNull();
      expect(screen.focused()).toBe(SHOW_ALL_20);

      answer.next(jobWith(expenses(19)));
      answer.complete();
      await screen.settle();

      expect(screen.focused()).toBe('Show all 19 expenses');
      expect(screen.control('Add expense')).not.toBeNull();
    });

    it('a new read that takes "Show all" away puts the focus on Add expense', async () => {
      await open(jobWith(expenses(20)));
      updateExpense.mockReturnValue(throwError(GONE));
      const answer = new Subject<JobResponse>();
      get.mockReturnValue(answer);

      await screen.changeAmount('Expense 20, $5.00', '7');
      expect(screen.focused()).toBe(SHOW_ALL_20);

      answer.next(jobWith(expenses(3)));
      answer.complete();
      await screen.settle();

      expect(screen.shownExpenses()).toEqual(names(1, 2, 3));
      expect(screen.focused()).toBe('Add expense');
    });

    it('the 20th from another device: after the read Add expense is gone and the focus is on "Show all 20 expenses"', async () => {
      await open(jobWith(expenses(19)));
      addExpense.mockReturnValue(throwError(TOO_MANY));
      const answer = new Subject<JobResponse>();
      get.mockReturnValue(answer);

      await screen.addExpense('Fuel', '15');
      expect(screen.sheet()).toBeNull();
      expect(screen.focused()).toBe('Add expense');

      answer.next(jobWith(expenses(20)));
      answer.complete();
      await screen.settle();

      expect(screen.control('Add expense')).toBeNull();
      expect(screen.focused()).toBe(SHOW_ALL_20);
    });

    it('the 20th from another device leaves the focus where the Provider put it meanwhile', async () => {
      await open(jobWith(expenses(19)));
      addExpense.mockReturnValue(throwError(TOO_MANY));
      const answer = new Subject<JobResponse>();
      get.mockReturnValue(answer);
      await screen.addExpense('Fuel', '15');

      screen.control('Expense 19, $5.00')!.focus();
      answer.next(jobWith(expenses(20)));
      answer.complete();
      await screen.settle();

      expect(screen.control('Add expense')).toBeNull();
      expect(screen.focused()).toBe('Expense 19, $5.00');
    });

    it('a failed read after expense.too_many is the load error, and its Try again moves no focus to the Expenses', async () => {
      await open(jobWith(expenses(19)));
      addExpense.mockReturnValue(throwError(TOO_MANY));
      get.mockReturnValue(throwError(() => problem(500, 'unexpected')));

      await screen.addExpense('Fuel', '15');
      expect(shownLoadError(screen.root)).toEqual(CENTRED_LOAD_ERROR);

      get.mockReturnValue(of(jobWith(expenses(20))));
      await screen.tap('Try again');
      expect(screen.shownExpenses()).toEqual(names(18, 19, 20));
      expect(screen.focused()).not.toBe(SHOW_ALL_20);
    });
  });
});
