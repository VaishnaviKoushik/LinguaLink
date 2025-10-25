"use client";

import ChatArea from '@/components/chat/chat-area';
import { Sidebar, SidebarContent, SidebarHeader, SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import ConversationHistory from '@/components/chat/conversation-history';

export default function Home() {
  return (
    <>
      <Sidebar side="left" variant="sidebar" collapsible="offcanvas">
        <SidebarHeader>
            <SidebarTrigger />
        </SidebarHeader>
        <SidebarContent>
            <ConversationHistory />
        </SidebarContent>
      </Sidebar>
      <SidebarInset>
        <main className="bg-background font-sans flex flex-col items-center p-2 sm:p-4 h-full">
          <ChatArea />
        </main>
      </SidebarInset>
    </>
  );
}
