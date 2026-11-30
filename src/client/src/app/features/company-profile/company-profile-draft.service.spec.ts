import { CompanyProfileDraft, CompanyProfileDraftService } from './company-profile-draft.service';

const DRAFT: CompanyProfileDraft = {
  version: 3,
  values: {
    businessName: 'Frank',
    phone1: '(512) 555-0147',
    phone2: '',
    address: '',
    email: 'a@b.com',
  },
  logo: { kind: 'remove' },
};

describe('CompanyProfileDraftService', () => {
  let service: CompanyProfileDraftService;

  beforeEach(() => {
    // Spec files can share one localStorage, and one test checks that the service puts nothing in it.
    localStorage.clear();
    service = new CompanyProfileDraftService();
  });

  it('has no draft at first', () => {
    expect(service.restore(1)).toBeNull();
  });

  it('gives the draft back for the same version, as often as asked', () => {
    service.save(DRAFT);

    expect(service.restore(3)).toBe(DRAFT);
    expect(service.restore(3)).toBe(DRAFT);
  });

  it('drops a draft made on another version', () => {
    service.save(DRAFT);

    expect(service.restore(4)).toBeNull();
    expect(service.restore(3)).toBeNull();
  });

  it('keeps only the last draft', () => {
    service.save(DRAFT);
    const newer = { ...DRAFT, version: 5 };
    service.save(newer);

    expect(service.restore(5)).toBe(newer);
  });

  it('clears the draft', () => {
    service.save(DRAFT);
    service.clear();

    expect(service.restore(3)).toBeNull();
  });

  it('keeps nothing in localStorage', () => {
    service.save(DRAFT);

    expect(localStorage.length).toBe(0);
  });
});
