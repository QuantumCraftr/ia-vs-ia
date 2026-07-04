import { NewConversationForm } from '@/components/NewConversationForm';
import { ConversationSidebar } from '@/components/ConversationSidebar';

export default function HomePage() {
  return (
    <div className="flex h-screen">
      <ConversationSidebar />
      <main className="flex-1 overflow-y-auto">
        <NewConversationForm />
      </main>
    </div>
  );
}
