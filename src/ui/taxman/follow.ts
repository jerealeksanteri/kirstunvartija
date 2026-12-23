/** When the page draws a change: at once, after a form that a render would close, or when it is opened again. */

/** What just happened. `question`: the treasurer pressed a button of the results that asks before it changes anything. */
export type Cause = 'own' | 'elsewhere' | 'formClosed' | 'question';

export interface PageState {
  readonly active: boolean;
  /** Another page is shown, but this one keeps its files: the guide or Perintä. */
  readonly hidden: boolean;
  /** A note or a registrant is being chosen in the results. */
  readonly formOpen: boolean;
  /** A change is not shown yet: the results are older than the data. */
  readonly waiting: boolean;
}

/** `refresh` is a render that keeps what is typed and focused. After a `question` it means that nothing is asked. */
export type Step = 'none' | 'render' | 'wait' | 'refresh';

export function nextStep(cause: Cause, { active, hidden, formOpen, waiting }: PageState): Step {
  if (!active) return 'none';
  if (hidden) return 'wait';
  switch (cause) {
    case 'own':
      return 'render';
    case 'elsewhere':
      return formOpen ? 'wait' : 'refresh';
    case 'formClosed':
      return waiting && !formOpen ? 'refresh' : 'none';
    case 'question':
      // An answer would be about results that the treasurer can no longer trust.
      return waiting ? 'refresh' : 'none';
  }
}
