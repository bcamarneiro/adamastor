import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { accentInsensitivePattern, fold } from '@/lib/text';

export const MAX_TOPICS = 10;
export const MIN_TOPIC_LENGTH = 3;

interface Topics {
  topics: string[];
  follow: (topic: string) => void;
  unfollow: (topic: string) => void;
}

const same = (a: string, b: string) => fold(a) === fold(b);

export const isFollowed = (topics: string[], topic: string) => topics.some((t) => same(t, topic));

/** The words a reader follows in the titles of the votes. They stay in this browser. */
export const useTopics = create<Topics>()(
  persist(
    (set) => ({
      topics: [],
      follow: (topic) =>
        set(({ topics }) => {
          const text = topic.trim();
          if (text.length < MIN_TOPIC_LENGTH || topics.length >= MAX_TOPICS) return {};
          return isFollowed(topics, text) ? {} : { topics: [...topics, text] };
        }),
      unfollow: (topic) => set(({ topics }) => ({ topics: topics.filter((t) => !same(t, topic)) })),
    }),
    { name: 'dolho:temas', version: 1 }
  )
);

/** How many titles are about the topic, found the same way as in the votes page. */
export function countTopic(titles: (string | null | undefined)[], topic: string): number {
  const pattern = new RegExp(accentInsensitivePattern(topic), 'i');
  return titles.filter((title) => title && pattern.test(title)).length;
}
