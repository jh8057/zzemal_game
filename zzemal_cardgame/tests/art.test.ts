import { expect, it } from 'vitest';
import { dollArt, nightmareArt } from '../src/art/index.ts';
import { content } from './helpers.ts';

it('카드와 악몽마다 다른 그림이 있다', () => {
  const dolls = Object.keys(content.cards).map(dollArt);
  expect(new Set([...dolls, dollArt(null)]).size).toBe(dolls.length + 1);
  const foes = Object.keys(content.enemies).map(nightmareArt);
  expect(new Set(foes).size).toBe(foes.length);
});
