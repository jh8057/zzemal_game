/** 도감 탐색용 방향키만 길게 누를 수 있다. 나머지 명령은 키를 다시 눌러야 한다. */
export function acceptKeyDown(event: Pick<KeyboardEvent, 'code' | 'repeat'>): boolean {
  return !event.repeat || event.code.startsWith('Arrow');
}
