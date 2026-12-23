import type { Texts } from '..';
import { bookkeeping } from './bookkeeping';
import { common } from './common';
import { debts } from './debts';
import { links } from './links';
import { page } from './page';
import { references } from './references';
import { settings } from './settings';
import { start } from './start';
import { taxman } from './taxman';

export const en: Texts = { common, page, start, links, references, settings, bookkeeping, taxman, debts };
