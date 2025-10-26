
"use client";

import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, orderBy, doc, getDoc, Timestamp } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { useSidebar } from '../ui/sidebar';
import { Skeleton } from '../ui/skeleton';
import { Bot, MessageSquareText } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const LOCAL_STORAGE_PREFIX = 'linguallink_';

type ConversationMeta = {
  id: string;
  lastAccessed: Timestamp | string;
  lastMessage?: Timestamp | string;
};

export default function ConversationHistory() {
  const { setOpenMobile } = useSidebar();
  const [conversations, setConversations] = useState<ConversationMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [currentChatId, setCurrentChatId] = useState('');

  useEffect(() => {
    if (!auth) {
      const localUserId = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}userId`) || 'local-user-' + Math.random().toString(36).substring(2, 8);
       if (!localStorage.getItem(`${LOCAL_STORAGE_PREFIX}userId`)) {
        localStorage.setItem(`${LOCAL_STORAGE_PREFIX}userId`, localUserId);
      }
      setUserId(localUserId);
      setLoading(false);
      return;
    }
    const unsubscribe = auth.onAuthStateChanged(user => {
      if (user) {
        setUserId(user.uid);
      } else {
        setUserId(null);
        setConversations([]);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [auth]);

  useEffect(() => {
    // This effect handles local storage updates
    const handleStorageChange = () => {
      if (!db || !userId) {
          const historyKey = `${LOCAL_STORAGE_PREFIX}history`;
          let localHistory = [];
          try {
            localHistory = JSON.parse(localStorage.getItem(historyKey) || '[]');
          } catch(e) {
            localHistory = [];
          }
          setConversations(localHistory);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    handleStorageChange(); // Initial load

    return () => window.removeEventListener('storage', handleStorageChange);
  }, [db, userId]);

  useEffect(() => {
    if (!userId || !db) {
      if (!auth) {
        // Offline mode: Load from local storage
        const historyKey = `${LOCAL_STORAGE_PREFIX}history`;
        try {
          const localHistory = JSON.parse(localStorage.getItem(historyKey) || '[]');
          setConversations(localHistory);
        } catch (e) {
          setConversations([]);
        }
      }
      setLoading(false);
      return;
    };

    setLoading(true);
    const userConvosRef = collection(db, `users/${userId}/conversations`);
    const q = query(userConvosRef, orderBy('lastAccessed', 'desc'));

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const convosPromises = snapshot.docs.map(async (d) => {
        const convoData = d.data() as ConversationMeta;
        const mainConvoRef = doc(db, 'conversations', d.id);
        const mainConvoSnap = await getDoc(mainConvoRef);
        if (mainConvoSnap.exists()) {
          const mainConvoData = mainConvoSnap.data();
          return { ...convoData, lastMessage: mainConvoData.lastMessage };
        }
        return convoData;
      });

      const convos = (await Promise.all(convosPromises))
        .sort((a, b) => {
          const dateA = a.lastMessage instanceof Timestamp ? a.lastMessage.toMillis() : 0;
          const dateB = b.lastMessage instanceof Timestamp ? b.lastMessage.toMillis() : 0;
          return dateB - dateA;
        });

      setConversations(convos);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching conversation history:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userId, db, auth]);

  useEffect(() => {
    const handlePopState = () => {
      const urlChatId = new URLSearchParams(window.location.search).get('chatId');
      setCurrentChatId(urlChatId || '');
    };
    
    window.addEventListener('popstate', handlePopState);
    handlePopState(); // Initial check

    // This is a workaround to listen for custom 'popstate' events dispatched from other components
    const handlePushState = () => handlePopState();
    window.addEventListener('pushstate', handlePushState);


    return () => {
        window.removeEventListener('popstate', handlePopState);
        window.removeEventListener('pushstate', handlePushState);
    }
  }, []);
  

  const handleSelectConversation = (chatId: string) => {
    const newUrl = `${window.location.pathname}?chatId=${chatId}`;
    if (window.location.href !== new URL(newUrl, window.location.href).href) {
        window.history.pushState({ path: newUrl }, '', newUrl);
    
        // Manually trigger a popstate event to update components listening to URL changes
        const popStateEvent = new PopStateEvent('popstate', { state: { path: newUrl } });
        window.dispatchEvent(popStateEvent);
    }

    setOpenMobile(false); // Close sidebar on mobile after selection
  };
  
  const formatTimestamp = (ts: Timestamp | string | undefined) => {
    if (!ts) return 'No messages yet';
    const date = ts instanceof Timestamp ? ts.toDate() : new Date(ts);
    return formatDistanceToNow(date, { addSuffix: true });
  }

  return (
    <div className="p-2 h-full flex flex-col">
      <h2 className="text-lg font-semibold text-foreground p-2">History</h2>
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {loading ? (
          <div className="space-y-2 p-2">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : conversations.length === 0 ? (
          <div className="text-center text-muted-foreground p-4 space-y-2">
             <div className="flex justify-center">
                <Bot className="w-10 h-10" />
            </div>
            <p className="font-medium">No History</p>
            <p className="text-sm">Your past conversations will appear here.</p>
          </div>
        ) : (
          <ul className="space-y-1">
            {conversations
              .sort((a, b) => {
                const dateA = a.lastMessage ? (a.lastMessage instanceof Timestamp ? a.lastMessage.toMillis() : new Date(a.lastMessage).getTime()) : (a.lastAccessed instanceof Timestamp ? a.lastAccessed.toMillis() : new Date(a.lastAccessed).getTime());
                const dateB = b.lastMessage ? (b.lastMessage instanceof Timestamp ? b.lastMessage.toMillis() : new Date(b.lastMessage).getTime()) : (a.lastAccessed instanceof Timestamp ? a.lastAccessed.toMillis() : new Date(b.lastAccessed).getTime());
                return dateB - dateA;
              })
              .map((convo) => (
              <li key={convo.id}>
                <button
                  onClick={() => handleSelectConversation(convo.id)}
                  className={`w-full text-left p-2 rounded-md transition-colors flex items-center gap-3 ${
                    currentChatId === convo.id 
                      ? 'bg-primary/10 text-primary font-semibold' 
                      : 'hover:bg-secondary'
                  }`}
                >
                  <MessageSquareText className="h-5 w-5 shrink-0" />
                  <div className="flex-1 overflow-hidden">
                    <p className="font-mono text-sm truncate">{convo.id}</p>
                    <p className="text-xs text-muted-foreground">
                        {formatTimestamp(convo.lastMessage || convo.lastAccessed)}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

    