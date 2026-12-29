import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../../test/memoryStorage';

vi.stubGlobal('localStorage', memoryStorage());
const { countTopic, isFollowed, MAX_TOPICS, useTopics } = await import('./topics');

const { follow, unfollow } = useTopics.getState();
const topics = () => useTopics.getState().topics;

describe('topics', () => {
  beforeEach(() => useTopics.setState({ topics: [] }));

  it('follows a topic once, whatever the accents and capitals', () => {
    follow(' Saúde ');
    follow('saude');
    expect(topics()).toEqual(['Saúde']);
    expect(isFollowed(topics(), 'SAUDE')).toBe(true);
    unfollow('saude');
    expect(topics()).toEqual([]);
  });

  it('takes neither tiny words nor more than the limit', () => {
    follow('ab');
    for (let i = 0; i < MAX_TOPICS + 3; i++) follow(`tema ${i}`);
    expect(topics()).toHaveLength(MAX_TOPICS);
  });

  it('counts titles with or without accents, and survives symbols', () => {
    const titles = ['Lei da Saúde', 'saude mental', 'Habitação', null, undefined];
    expect(countTopic(titles, 'saude')).toBe(2);
    expect(countTopic(titles, 'HABITACAO')).toBe(1);
    expect(countTopic(titles, 'n.º (2')).toBe(0);
  });
});
