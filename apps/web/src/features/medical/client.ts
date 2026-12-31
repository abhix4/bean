export { request, data } from '../../api';
export type List<T> = {
  data: T[];
  meta: { page: number; limit: number; hasMore: boolean; total?: number };
};
export const post = (value: unknown) => ({ method: 'POST', body: JSON.stringify(value) });
export const patch = (value: unknown) => ({
  method: 'PATCH',
  body: JSON.stringify(value),
});
