import { describe, expect, it } from 'vitest';
import { emptySettings, type SettingsDraft } from '../domain/settings';
import { createWatch, formState, settingsState, type Control } from './unsaved';

const text = (value: string): Control => ({ type: 'text', value, checked: false });
const tick = (checked: boolean): Control => ({ type: 'checkbox', value: 'on', checked });

describe('formState', () => {
  const first = formState([text('15'), tick(true), text('')]);

  it('differs when a value or a tick has changed, or a control is gone', () => {
    expect(formState([text('16'), tick(true), text('')])).not.toBe(first);
    expect(formState([text('15'), tick(false), text('')])).not.toBe(first);
    expect(formState([text('15'), tick(true)])).not.toBe(first);
  });

  it('differs when a value has moved to another control', () => {
    expect(formState([text(''), tick(true), text('15')])).not.toBe(first);
    expect(formState([text('a,b')])).not.toBe(formState([text('a'), text('b')]));
  });

  it('differs when another radio button is chosen', () => {
    const radios = (chosen: string) => ['blue', 'red'].map((value) => ({ type: 'radio', value, checked: value === chosen }));
    expect(formState(radios('red'))).not.toBe(formState(radios('blue')));
  });

  it('is the same when the old value is typed back', () => {
    const control = { type: 'text', value: '15' };
    const before = formState([control]);
    control.value = '150';
    expect(formState([control])).not.toBe(before);
    control.value = '15';
    expect(formState([control])).toBe(before);
  });

  it('differs while a date is half typed, although its value is still empty', () => {
    const date = (badInput: boolean): Control => ({ type: 'date', value: '', validity: { badInput } });
    const empty = formState([date(false)]);
    expect(formState([date(true)])).not.toBe(empty);
    expect(formState([date(false)])).toBe(empty);
  });
});

describe('settingsState', () => {
  const draft: SettingsDraft = { ...emptySettings(), salesPoints: [{ id: 'a', label: 'Tapahtumat', number: '12345' }] };
  const withPoints = (...points: SettingsDraft['salesPoints']) => settingsState({ ...draft, salesPoints: points });

  it('differs when a field or a sales point has changed', () => {
    expect(settingsState({ ...draft, organisation: { ...draft.organisation, name: 'Esimerkkiyhdistys ry' } })).not.toBe(settingsState(draft));
    expect(settingsState({ ...draft, accent: 'other' })).not.toBe(settingsState(draft));
    expect(withPoints({ id: 'a', label: 'Kioski', number: '12345' })).not.toBe(settingsState(draft));
    expect(withPoints()).not.toBe(settingsState(draft));
    expect(withPoints({ id: 'a', label: '', number: '' })).not.toBe(settingsState(draft));
  });

  it('does not count a sales point row in which nothing is typed', () => {
    expect(withPoints(...draft.salesPoints, { id: 'b', label: '', number: '' })).toBe(settingsState(draft));
    expect(withPoints(...draft.salesPoints, { id: 'b', label: 'K', number: '' })).not.toBe(settingsState(draft));
  });

  it('does not count a row that was removed and typed again', () => {
    expect(withPoints({ id: 'b', label: 'Tapahtumat', number: '12345' })).toBe(settingsState(draft));
  });
});

describe('createWatch', () => {
  function watched(value: string) {
    const form = { value };
    return { form, watch: createWatch(() => form.value) };
  }

  it('tells a change until it is saved', () => {
    const { form, watch } = watched('');
    expect(watch.changed()).toBe(false);
    form.value = '15';
    expect(watch.changed()).toBe(true);
    watch.settle();
    expect(watch.changed()).toBe(false);
  });

  it('does not take a change that the app makes for the treasurer’s', () => {
    const { form, watch } = watched('12345');
    watch.around(() => {
      form.value = '23456';
    });
    expect(watch.changed()).toBe(false);
  });

  it('keeps telling of what was typed before the app changed the form', () => {
    const { form, watch } = watched('12345');
    form.value = '12345 15';
    watch.around(() => {
      form.value = '23456 15';
    });
    expect(watch.changed()).toBe(true);
  });
});
