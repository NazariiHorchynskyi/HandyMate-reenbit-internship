import { RETURN_TARGET_KEY, returnStateOf, returnTargetOf } from './return-target';

/* The return target in a router state (Design Note 4.3-T2 build, decision 5): only a worded label and a path of the app. */
describe('returnTargetOf', () => {
  it('gives the target written by the new Estimate form', () => {
    const target = { label: 'Estimate', url: '/jobs/job-1/estimates/new' };

    expect(returnTargetOf({ [RETURN_TARGET_KEY]: target, other: 1 })).toEqual(target);
  });

  it.each([
    { state: null, why: 'no state' },
    { state: 'text', why: 'not an object' },
    { state: {}, why: 'no target' },
    { state: { [RETURN_TARGET_KEY]: 'Estimate' }, why: 'a target that is not an object' },
    { state: { [RETURN_TARGET_KEY]: { label: '', url: '/x' } }, why: 'an empty label' },
    { state: { [RETURN_TARGET_KEY]: { label: 'Estimate' } }, why: 'no url' },
    {
      state: { [RETURN_TARGET_KEY]: { label: 'Estimate', url: 'x' } },
      why: 'a url that is not a path',
    },
    {
      state: { [RETURN_TARGET_KEY]: { label: 'Estimate', url: 'https://x.example' } },
      why: 'another site',
    },
    {
      state: { [RETURN_TARGET_KEY]: { label: 'Estimate', url: '//x.example/a' } },
      why: 'another host',
    },
    {
      state: { [RETURN_TARGET_KEY]: { label: 'Estimate', url: '/\\x.example' } },
      why: 'a backslash',
    },
  ])('gives null for $why', ({ state }) => {
    expect(returnTargetOf(state)).toBeNull();
  });
});

describe('returnStateOf', () => {
  it('writes the state that returnTargetOf reads back', () => {
    const target = { label: 'Job', url: '/jobs/job-1' };

    expect(returnTargetOf(returnStateOf(target))).toEqual(target);
  });
});
