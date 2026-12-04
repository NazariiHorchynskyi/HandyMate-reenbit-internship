import { ApiProblemDetailsCode, SwaggerException } from './generated/api-client';
import { isNotFound } from './api-errors';

describe('isNotFound', () => {
  const swagger = (status: number) => new SwaggerException('x', status, '', {}, null);

  it.each([
    {
      error: { code: ApiProblemDetailsCode.Resource_not_found },
      why: 'a resource.not_found problem',
    },
    { error: { status: 404 }, why: 'a bare object with status 404' },
    { error: swagger(404), why: 'a SwaggerException with status 404' },
    { error: { cause: swagger(404) }, why: 'a 404 wrapped in cause' },
    {
      error: { cause: { code: ApiProblemDetailsCode.Resource_not_found } },
      why: 'a problem in cause',
    },
  ])('is true for $why', ({ error }) => {
    expect(isNotFound(error)).toBe(true);
  });

  it.each([
    { error: swagger(500), why: 'a SwaggerException with status 500' },
    { error: { code: ApiProblemDetailsCode.Resource_changed_elsewhere }, why: 'another problem' },
    { error: undefined, why: 'nothing' },
    { error: null, why: 'null' },
  ])('is false for $why', ({ error }) => {
    expect(isNotFound(error)).toBe(false);
  });
});
