import { isFollowed, MAX_TOPICS, MIN_TOPIC_LENGTH, useTopics } from '@/services/topics/topics';

/** Offered next to a search: follow those words, and the front page counts what is new. */
export function FollowTopic({ topic }: { topic: string }) {
  const { topics, follow, unfollow } = useTopics();
  if (topic.length < MIN_TOPIC_LENGTH) return null;

  const followed = isFollowed(topics, topic);
  if (!followed && topics.length >= MAX_TOPICS) {
    return <p className="text-sm">Já segues {MAX_TOPICS} temas, o máximo.</p>;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => (followed ? unfollow(topic) : follow(topic))}
        className="link min-h-11"
      >
        {followed ? `Deixar de seguir «${topic}»` : `Seguir «${topic}»`}
      </button>
      {followed && (
        <p className="text-sm">Na próxima visita, a página inicial diz-te o que há de novo.</p>
      )}
    </>
  );
}
