import type { BookkeepingResult } from '../../domain/bookkeeping';

/** Sales point cards, the reconciliation table and the previous-year section (Task 13). */
export function renderResults(container: HTMLElement, _result: BookkeepingResult): void {
  container.replaceChildren();
}
