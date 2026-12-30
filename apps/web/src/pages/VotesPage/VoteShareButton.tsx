import { SharePageButton } from '@/components/Share/SharePageButton';

interface VoteShareButtonProps {
  title: string;
  path: string;
}

export function VoteShareButton({ title, path }: VoteShareButtonProps) {
  return <SharePageButton title={title} path={path} />;
}
