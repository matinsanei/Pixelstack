
import DMChatInterface from '../../_components/dm-chat-interface';

interface PageProps {
  params: {
    userId: string;
  };
}

export default function DMPage({ params }: PageProps) {
  return (
    <div style={{ height: '100%' }}>
      <DMChatInterface userId={params.userId} />
    </div>
  );
}