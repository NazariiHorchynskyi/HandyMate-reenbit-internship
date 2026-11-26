/**
 * The Visit as the Visit card and the Visit sheet show it: `date` as `yyyy-MM-dd`, `startTime` and `endTime` as
 * `HH:mm:ss` (an end earlier than the start is the next day) and the Purpose, all required. The New job form maps the
 * generated `CreateVisitRequest` to it, and the Job screen maps `VisitResponse`. It has no id: the Visits part
 * addresses a Visit by its index in the list it is given.
 */
export interface VisitView {
  readonly date: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly purpose: string;
}
