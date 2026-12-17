import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CustomerActions } from './customer-actions';

describe('CustomerActions', () => {
  let fixture: ComponentFixture<CustomerActions>;
  let archivePresses: number;
  let deletePresses: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(CustomerActions);
    archivePresses = 0;
    deletePresses = 0;
    fixture.componentInstance.archivePressed.subscribe(() => archivePresses++);
    fixture.componentInstance.deletePressed.subscribe(() => deletePresses++);
    fixture.detectChanges();
  });

  function archiveButton(): HTMLButtonElement {
    return (fixture.nativeElement as HTMLElement).querySelector('.archive-button')!;
  }

  function deleteButton(): HTMLButtonElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector('.delete-button');
  }

  function set(...inputs: ('canDelete' | 'disabled' | 'archiving' | 'deleting')[]): void {
    for (const name of inputs) {
      fixture.componentRef.setInput(name, true);
    }
    fixture.detectChanges();
  }

  it('is a button "Archive customer" with the archive icon that emits archivePressed', () => {
    expect(archiveButton().textContent?.trim()).toBe('Archive customer');
    expect(archiveButton().getAttribute('type')).toBe('button');
    expect(archiveButton().querySelector('app-icon')).not.toBeNull();

    archiveButton().click();
    expect(archivePresses).toBe(1);
  });

  it('shows a spinner in place of the icon while archiving, and cannot be tapped while disabled', () => {
    set('archiving', 'disabled');

    expect(archiveButton().querySelector('app-spinner')).not.toBeNull();
    expect(archiveButton().querySelector('app-icon')).toBeNull();
    expect(archiveButton().getAttribute('aria-busy')).toBe('true');
    expect(archiveButton().disabled).toBe(true);
    archiveButton().click();
    expect(archivePresses).toBe(0);
  });

  describe('Delete customer (2.3-T6)', () => {
    it('is not there, with no reason, when the Customer cannot be deleted', () => {
      expect(deleteButton()).toBeNull();
      expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe('Archive customer');
    });

    it('is a button "Delete customer" above Archive customer, with no icon, that emits deletePressed', () => {
      set('canDelete');

      expect(deleteButton()?.textContent?.trim()).toBe('Delete customer');
      expect(deleteButton()!.getAttribute('type')).toBe('button');
      expect(deleteButton()!.querySelector('app-icon')).toBeNull();
      expect(deleteButton()!.compareDocumentPosition(archiveButton())).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );

      deleteButton()!.click();
      expect(deletePresses).toBe(1);
      expect(archivePresses).toBe(0);
    });

    it('shows a spinner while deleting, and cannot be tapped while disabled', () => {
      set('canDelete', 'deleting', 'disabled');

      expect(deleteButton()).not.toBeNull();
      expect(deleteButton()!.querySelector('app-spinner')).not.toBeNull();
      expect(deleteButton()!.getAttribute('aria-busy')).toBe('true');
      expect(deleteButton()!.disabled).toBe(true);
      expect(archiveButton().querySelector('app-spinner')).toBeNull();
      deleteButton()!.click();
      expect(deletePresses).toBe(0);
    });
  });
});
