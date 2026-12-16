import { formatDate, formatEuro } from './format';
import type { Payment } from './payment';
import type { Organisation } from './settings';
import { DEFAULT_TEMPLATE, renderHtml, renderPlain, type TemplateValues } from './template';

export interface InstructionContext {
  readonly organisation: Organisation;
  /** Custom template, or null for the default. */
  readonly template: string | null;
  /** Light accent colour for the e-mail button and links. */
  readonly accent: string;
}

export interface Instructions {
  readonly plain: string;
  readonly html: string;
}

export function templateValues(p: Payment, org: Organisation): TemplateValues {
  return {
    tapahtuma: p.event,
    summa: formatEuro(p.amount),
    erapaiva: formatDate(p.due),
    viite: p.reference,
    linkki: p.url,
    saaja: org.name,
    tilinumero: org.iban,
    bic: org.bic,
  };
}

/** Payment instructions as plain text and as e-mail HTML, from the same template. */
export function buildInstructions(p: Payment, ctx: InstructionContext): Instructions {
  const template = ctx.template ?? DEFAULT_TEMPLATE;
  const values = templateValues(p, ctx.organisation);
  return {
    plain: renderPlain(template, values),
    html: renderHtml(template, values, { accent: ctx.accent }),
  };
}
