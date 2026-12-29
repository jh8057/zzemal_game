import cards from '../data/cards.json';
import enemies from '../data/enemies.json';
import { parseContent } from './logic/content.ts';

export const content = parseContent(cards, enemies);
