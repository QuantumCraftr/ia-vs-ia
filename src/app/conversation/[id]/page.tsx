import { ConversationView } from '@/components/ConversationView';
import { ConversationSidebar } from '@/components/ConversationSidebar';

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="flex h-screen">
      <ConversationSidebar activeId={id} />
      <main className="min-w-0 flex-1">
        <ConversationView conversationId={id} />
      </main>
    </div>
  );
}
