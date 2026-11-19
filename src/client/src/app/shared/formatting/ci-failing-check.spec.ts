describe('CI check: deliberately failing test', () => {
  it('fails on purpose to see whether CI lets the pull request through', () => {
    expect(2 + 2).toBe(5);
  });
});
