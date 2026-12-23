import englishGuide from '../../../docs/user-guide.md?raw';
import finnishGuide from '../../../docs/kayttoohje.md?raw';
import { language, type Language } from '../../texts';

const GUIDES: Record<Language, string> = { fi: finnishGuide, en: englishGuide };

/** The user guide in the chosen language, as Markdown. */
export const currentGuide = (): string => GUIDES[language];
