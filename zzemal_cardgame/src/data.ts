import cards from '../data/cards.json' with { type: 'json' };
import monsters from '../data/monsters.json' with { type: 'json' };
import field from '../data/forest-field.json' with { type: 'json' };
import { parseContent } from './logic/content.ts';

export const content = parseContent(cards, monsters, field);
