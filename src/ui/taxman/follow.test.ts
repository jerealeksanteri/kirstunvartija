import { describe, expect, it } from 'vitest';
import { nextStep, type Cause, type PageState } from './follow';

const calm: PageState = { active: true, hidden: false, formOpen: false, waiting: false };
const step = (cause: Cause, over: Partial<PageState> = {}) => nextStep(cause, { ...calm, ...over });

describe('nextStep', () => {
  it("the page's own change is drawn at once, also over an open form: the form it came from is done", () => {
    expect(step('own')).toBe('render');
    expect(step('own', { formOpen: true })).toBe('render');
  });

  it('a change made elsewhere is shown at once, but waits for an open form', () => {
    expect(step('elsewhere')).toBe('refresh');
    expect(step('elsewhere', { formOpen: true })).toBe('wait');
    expect(step('elsewhere', { formOpen: true, waiting: true })).toBe('wait');
  });

  it('closing the last form shows what was waiting', () => {
    expect(step('formClosed', { waiting: true })).toBe('refresh');
    expect(step('formClosed', { waiting: true, formOpen: true })).toBe('none');
    expect(step('formClosed')).toBe('none');
  });

  it('a question is not asked about results that are older than the data, also with a form open', () => {
    expect(step('question', { waiting: true, formOpen: true })).toBe('refresh');
    expect(step('question', { waiting: true })).toBe('refresh');
    expect(step('question', { formOpen: true })).toBe('none');
    expect(step('question')).toBe('none');
  });

  it('a change made while another page is open waits until the page is opened again', () => {
    for (const cause of ['own', 'elsewhere'] as const) {
      expect(step(cause, { hidden: true })).toBe('wait');
      expect(step(cause, { hidden: true, formOpen: true, waiting: true })).toBe('wait');
    }
  });

  it('nothing is drawn when the page is closed', () => {
    for (const cause of ['own', 'elsewhere', 'formClosed', 'question'] as const) {
      expect(step(cause, { active: false, waiting: true })).toBe('none');
      expect(step(cause, { active: false, hidden: true })).toBe('none');
    }
  });
});
