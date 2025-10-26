
"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { signInAnonymously } from 'firebase/auth';
import { collection, doc, query, orderBy, onSnapshot, addDoc, serverTimestamp, setDoc, getDoc, Timestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { translateMessageWithContext, type TranslateMessageWithContextOutput } from '@/ai/flows/translate-message-with-context';
import { readAloud } from '@/ai/flows/read-aloud-translation';
import { detectLanguage } from '@/ai/flows/detect-language';
import { useToast } from "@/hooks/use-toast";
import { generateChatId, getUserColor } from '@/lib/utils';
import { LANGUAGES, CONTEXTS } from '@/lib/constants';
import ChatHeader from './chat-header';
import ChatControls from './chat-controls';
import ChatMessage from './chat-message';
import ChatMessageInput from './chat-message-input';
import { LoaderCircle, MessagesSquare, SidebarOpen } from 'lucide-react';
import { useDebounce } from '@/hooks/use-debounce';
import { format } from 'date-fns';
import { useSidebar } from '../ui/sidebar';

export type MessageEntry = {
  id: string;
  sourceText: string;
  targetText: string;
  sourceLang: string;
  targetLang: string;
  userId: string;
  timestamp: any;
  isCorrected?: boolean;
};

const LOCAL_STORAGE_PREFIX = 'linguallink_';

export default function ChatArea() {
  const { toast } = useToast();
  const { setOpenMobile } = useSidebar();
  
  const [userId, setUserId] = useState<string | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  
  const [messages, setMessages] = useState<MessageEntry[]>([]);
  const [currentChatId, setCurrentChatId] = useState('');
  const [chatIdInput, setChatIdInput] = useState('');
  
  const [sourceLang, setSourceLang] = useState('en');
  const [targetLang, setTargetLang] = useState('es');
  const [context, setContext] = useState('general');
  const [input, setInput] = useState('');
  
  const [isLoading, setIsLoading] = useState(false);
  const [isDetectingLang, setIsDetectingLang] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState<string | null>(null);

  const conversationEndRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  const debouncedInput = useDebounce(input, 500);

  const handlePopState = useCallback(() => {
    const urlChatId = new URLSearchParams(window.location.search).get('chatId');
    if (urlChatId) {
      if (urlChatId !== currentChatId) {
        setCurrentChatId(urlChatId);
        setMessages([]); // Clear messages when chat ID changes
      }
    } else if (!urlChatId) {
      handleNewConversation(false);
    }
  }, [currentChatId]);

  useEffect(() => {
    window.addEventListener('popstate', handlePopState);
    handlePopState(); // Initial check on mount
    return () => window.removeEventListener('popstate', handlePopState);
  }, [handlePopState]);

  const storeConversationForUser = useCallback(async (uid: string, chatId: string) => {
    if (!chatId) return;

    if (!db || !uid) {
      // Offline mode
      const historyKey = `${LOCAL_STORAGE_PREFIX}history`;
      let history = [];
      try {
        history = JSON.parse(localStorage.getItem(historyKey) || '[]');
      } catch (e) {
        history = [];
      }
      
      const existingConvoIndex = history.findIndex((c: any) => c.id === chatId);
      
      if (existingConvoIndex > -1) {
        // Update lastAccessed and move to top
        const convo = history[existingConvoIndex];
        convo.lastAccessed = new Date().toISOString();
        history.splice(existingConvoIndex, 1);
        history.unshift(convo);
      } else {
        // Add new conversation to top
        history.unshift({ id: chatId, lastAccessed: new Date().toISOString() });
      }
      localStorage.setItem(historyKey, JSON.stringify(history));
      // Manually trigger storage event to update history component
      window.dispatchEvent(new Event('storage'));
      return;
    }
    try {
      const userChatRef = doc(db, `users/${uid}/conversations`, chatId);
      await setDoc(userChatRef, { 
        id: chatId, 
        lastAccessed: serverTimestamp() 
      }, { merge: true });
    } catch (error) {
      console.error("Failed to store conversation for user:", error);
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      toast({
        title: "Offline Mode",
        description: "Chat history is saved locally to your browser.",
      });
      
      const localUserId = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}userId`) || 'local-user-' + Math.random().toString(36).substring(2, 8);
      if (!localStorage.getItem(`${LOCAL_STORAGE_PREFIX}userId`)) {
        localStorage.setItem(`${LOCAL_STORAGE_PREFIX}userId`, localUserId);
      }
      setUserId(localUserId);
      setIsAuthReady(true);
      return;
    }

    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        setUserId(user.uid);
      } else {
        try {
          const userCredential = await signInAnonymously(auth);
          setUserId(userCredential.user.uid);
        } catch (error) {
          console.error("Anonymous sign-in failed:", error);
          toast({
            title: "Authentication Failed",
            description: "Could not sign in. Chat history will be disabled.",
            variant: "destructive",
          });
        }
      }
      setIsAuthReady(true);
    });

    return () => unsubscribe();
  }, [toast, auth]);

  useEffect(() => {
    if (isAuthReady && userId && currentChatId) {
      storeConversationForUser(userId, currentChatId);
    }
  }, [isAuthReady, userId, currentChatId, storeConversationForUser]);

  useEffect(() => {
    if (!isAuthReady || !currentChatId) return;

    if (!db) {
        // Offline mode
        const savedMessages = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}chat_${currentChatId}`);
        if (savedMessages) {
          try {
            setMessages(JSON.parse(savedMessages));
          } catch(e) {
            setMessages([]);
          }
        } else {
            setMessages([]);
        }
        
        const conversationSettings = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}settings_${currentChatId}`);
        if (conversationSettings) {
          try {
            const { sourceLang, targetLang, context } = JSON.parse(conversationSettings);
            if (sourceLang) setSourceLang(sourceLang);
            if (targetLang) setTargetLang(targetLang);
            if (context) setContext(context);
          } catch (e) {
             // Use defaults if settings are corrupted
          }
        }
        return;
    }
    
    const conversationDocRef = doc(db, `conversations/${currentChatId}`);

    getDoc(conversationDocRef).then(docSnap => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.sourceLang) setSourceLang(data.sourceLang);
            if (data.targetLang) setTargetLang(data.targetLang);
            if (data.context) setContext(data.context);
        }
    }).catch(err => console.error("Failed to get conversation doc:", err));

    const messagesCollection = collection(db, `conversations/${currentChatId}/messages`);
    const q = query(messagesCollection, orderBy('timestamp', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newMessages = snapshot.docs.map(d => ({ 
        id: d.id, 
        ...d.data() 
      } as MessageEntry));
      setMessages(newMessages);
    }, (error) => {
      console.error("Firestore onSnapshot error:", error);
      toast({
        title: "Connection Error",
        description: "Could not fetch messages. Please check your connection.",
        variant: "destructive",
      });
    });

    return () => unsubscribe();
  }, [db, isAuthReady, currentChatId, toast]);

  useEffect(() => {
    if (!currentChatId || !isAuthReady) return;
    const settings = { sourceLang, targetLang, context };
    
    if (!db) {
      // Offline mode
      localStorage.setItem(`${LOCAL_STORAGE_PREFIX}settings_${currentChatId}`, JSON.stringify(settings));
      return;
    }

    const conversationDocRef = doc(db, `conversations/${currentChatId}`);
    
    // Check if doc exists to avoid creating a doc on every language change before a message is sent
    getDoc(conversationDocRef).then(docSnap => {
      // We only update the doc if it exists, otherwise it will be created on first message.
      if (docSnap.exists()) {
          const data = docSnap.data();
          if(data.sourceLang !== sourceLang || data.targetLang !== targetLang || data.context !== context){
              updateDoc(conversationDocRef, settings).catch(err => console.error("Failed to update conversation settings:", err));
          }
      }
    });

  }, [db, isAuthReady, currentChatId, sourceLang, targetLang, context]);

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleDetectLanguage = useCallback(async () => {
    if (!debouncedInput || debouncedInput.length < 3) {
      setIsDetectingLang(false);
      return;
    }
    
    setIsDetectingLang(true);
    try {
      const { langCode } = await detectLanguage(debouncedInput);
      const isSupported = LANGUAGES.some(l => l.code === langCode);
      if (isSupported && langCode !== sourceLang) {
        setSourceLang(langCode);
        if (langCode === targetLang) {
            const currentSource = sourceLang;
            setTargetLang(currentSource);
        }
      }
    } catch (error) {
      console.error('Language detection failed:', error);
    } finally {
      setIsDetectingLang(false);
    }
  }, [debouncedInput, sourceLang, targetLang]);

  useEffect(() => {
    handleDetectLanguage();
  }, [handleDetectLanguage]);

  const handleTranslate = async () => {
    const trimmedInput = input.trim();
    if (!trimmedInput || isLoading || !userId || !currentChatId) return;

    setIsLoading(true);
    setInput('');

    try {
      const userColor = getUserColor(userId);
      const result: TranslateMessageWithContextOutput = await translateMessageWithContext({
        text: trimmedInput,
        sourceLang,
        targetLang,
        context,
        userId,
        userColor,
      });

      if (db && currentChatId) {
        const batch = writeBatch(db);
        
        const conversationRef = doc(db, `conversations/${currentChatId}`);
        const conversationSnap = await getDoc(conversationRef);
        
        if (!conversationSnap.exists()) {
          batch.set(conversationRef, {
            chatId: currentChatId,
            createdAt: serverTimestamp(),
            sourceLang,
            targetLang,
            context,
          }, { merge: true });
        }
        
        const messagesCollectionRef = collection(db, `conversations/${currentChatId}/messages`);
        const newMessageRef = doc(messagesCollectionRef); // Create a new doc ref to get ID
        batch.set(newMessageRef, {
          ...result,
          timestamp: serverTimestamp(),
          sourceLang,
          targetLang,
          userId,
        });

        batch.update(conversationRef, { lastMessage: serverTimestamp() });
        
        const userConversationRef = doc(db, `users/${userId}/conversations/${currentChatId}`);
        batch.set(userConversationRef, { lastAccessed: serverTimestamp(), id: currentChatId }, { merge: true });
        
        await batch.commit();

      } else {
        const localMessage: MessageEntry = {
          id: new Date().toISOString(),
          ...result,
          timestamp: new Date().toISOString(),
          sourceLang,
          targetLang,
          userId,
        };
        const updatedMessages = [...messages, localMessage];
        setMessages(updatedMessages);
        if (currentChatId) {
            localStorage.setItem(`${LOCAL_STORAGE_PREFIX}chat_${currentChatId}`, JSON.stringify(updatedMessages));
             // Update last message timestamp in local history
            const historyKey = `${LOCAL_STORAGE_PREFIX}history`;
            let history = [];
            try {
              history = JSON.parse(localStorage.getItem(historyKey) || '[]');
            } catch(e) {
              history = [];
            }
            const convo = history.find((c: any) => c.id === currentChatId);
            if (convo) {
                convo.lastMessage = new Date().toISOString();
                localStorage.setItem(historyKey, JSON.stringify(history));
                // Manually trigger storage event to update history component
                window.dispatchEvent(new Event('storage'));
            }
        }
      }
    } catch (error) {
      console.error("Error during translation:", error);
      toast({
        title: "Translation Error",
        description: "An error occurred during translation. Please try again.",
        variant: "destructive",
      });
      setInput(trimmedInput);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReadAloud = async (textToSpeak: string, messageId: string) => {
    if (isSpeaking) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setIsSpeaking(null);
      return;
    }
    
    setIsSpeaking(messageId);

    try {
      const { media } = await readAloud(textToSpeak);
      if (media) {
        audioRef.current = new Audio(media);
        audioRef.current.onended = () => setIsSpeaking(null);
        audioRef.current.play();
      } else {
        throw new Error("TTS API returned no audio data.");
      }
    } catch (error) {
        console.error("Error during TTS API call:", error);
        toast({
          title: "Audio Error",
          description: "Could not play audio. Please try again.",
          variant: "destructive",
        });
        setIsSpeaking(null);
    }
  };

  const handleCorrection = async (messageId: string, correctedText: string) => {
    if (!currentChatId) return;
    if (!db) {
      const updatedMessages = messages.map(msg => 
        msg.id === messageId ? { ...msg, targetText: correctedText, isCorrected: true } : msg
      );
      setMessages(updatedMessages);
      if (currentChatId) {
        localStorage.setItem(`${LOCAL_STORAGE_PREFIX}chat_${currentChatId}`, JSON.stringify(updatedMessages));
      }
      toast({ title: "Correction Saved (Locally)" });
      return;
    }

    try {
      const messageRef = doc(db, `conversations/${currentChatId}/messages/${messageId}`);
      await updateDoc(messageRef, {
        targetText: correctedText,
        isCorrected: true,
      });
      toast({
        title: "Correction Saved",
        description: "The translation has been updated.",
      });
    } catch (error) {
      console.error("Error saving correction:", error);
      toast({
        title: "Update Error",
        description: "Could not save the correction. Please try again.",
        variant: "destructive",
      });
    }
  };

  const loadConversation = (chatId: string) => {
    const trimmedId = chatId.trim().toUpperCase();
    if (trimmedId && trimmedId.length === 8 && trimmedId !== currentChatId) {
      const newUrl = `${window.location.pathname}?chatId=${trimmedId}`;
      window.history.pushState({ path: newUrl }, '', newUrl);
      
      const popStateEvent = new PopStateEvent('popstate');
      window.dispatchEvent(popStateEvent);

      setChatIdInput('');
    } else if (trimmedId.length !== 8) {
        toast({
            title: "Invalid ID",
            description: "Conversation ID must be 8 characters long.",
            variant: "destructive"
        });
    }
  };

  const handleLoadConversation = () => {
    loadConversation(chatIdInput);
  };

  const handleNewConversation = (replaceState = true) => {
    const newChatId = generateChatId();
    const newUrl = `${window.location.pathname}?chatId=${newChatId}`;
    
    if (replaceState) {
        window.history.pushState({ path: newUrl }, '', newUrl);
    } else {
        window.history.replaceState({ path: newUrl }, '', newUrl);
    }
    
    const popStateEvent = new PopStateEvent('popstate');
    window.dispatchEvent(popStateEvent);

    setChatIdInput('');
  };

  const handleExportTranscript = () => {
    if (messages.length === 0) {
      toast({ title: "Cannot Export", description: "There are no messages to export." });
      return;
    }

    const sourceLangConfig = LANGUAGES.find(l => l.code === sourceLang);
    const targetLangConfig = LANGUAGES.find(l => l.code === targetLang);
    const contextConfig = CONTEXTS.find(c => c.code === context);

    let markdownContent = `
# LinguaLink Conversation Transcript

**Conversation ID:** \`${currentChatId}\`
**Date:** ${format(new Date(), 'yyyy-MM-dd HH:mm:ss')}
**Context:** ${contextConfig?.name || 'N/A'}
**Languages:** ${sourceLangConfig?.name || 'N/A'} -> ${targetLangConfig?.name || 'N/A'}

---
`;

    messages.forEach(msg => {
      const timestamp = msg.timestamp instanceof Timestamp 
        ? msg.timestamp.toDate() 
        : (msg.timestamp ? new Date(msg.timestamp) : new Date());
      const formattedTime = format(timestamp, 'HH:mm:ss');
      const userIdentifier = `User (${msg.userId.substring(0, 6)}...)`;
      const sourceLangName = LANGUAGES.find(l => l.code === msg.sourceLang)?.name || msg.sourceLang;
      const targetLangName = LANGUAGES.find(l => l.code === msg.targetLang)?.name || msg.targetLang;

      markdownContent += `
**[${formattedTime}] ${userIdentifier}**

*   **${sourceLangName} (Original):**
    > ${msg.sourceText.replace(/\n/g, '\n> ')}

*   **${targetLangName} (Translated${msg.isCorrected ? ' - Corrected' : ''}):**
    > ${msg.targetText.replace(/\n/g, '\n> ')}

---
`;
    });

    const blob = new Blob([markdownContent], { type: 'text/markdown;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `LinguaLink-Transcript-${currentChatId}.md`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({ title: "Export Successful", description: "Your transcript has been downloaded." });
  };
  
  const sourceLangConfig = LANGUAGES.find(l => l.code === sourceLang);
  const targetLangConfig = LANGUAGES.find(l => l.code === targetLang);
  const contextConfig = CONTEXTS.find(c => c.code === context);

  return (
    <div className="w-full max-w-4xl bg-card rounded-2xl shadow-2xl shadow-primary/10 border overflow-hidden flex flex-col h-full">
      <ChatHeader />
      <ChatControls 
        context={context}
        setContext={setContext}
        sourceLang={sourceLang}
        targetLang={targetLang}
        setTargetLang={setTargetLang}
        isLoading={isLoading}
        currentChatId={currentChatId}
        chatIdInput={chatIdInput}
        setChatIdInput={setChatIdInput}
        handleLoadConversation={handleLoadConversation}
        handleNewConversation={handleNewConversation}
        handleExportTranscript={handleExportTranscript}
        isAuthReady={isAuthReady}
        isDetectingLang={isDetectingLang}
      />

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-8 custom-scrollbar">
        {!isAuthReady || !currentChatId ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-8 text-muted-foreground">
            <LoaderCircle className="animate-spin h-8 w-8 mb-4" />
            <p className="font-medium">Loading services...</p>
            <p className="text-sm">Please wait while we connect.</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-8 text-muted-foreground">
            <button onClick={() => setOpenMobile(true)} className="md:hidden absolute top-20 left-4 text-muted-foreground">
              <SidebarOpen className="h-6 w-6" />
            </button>
            <MessagesSquare className="w-12 h-12 mb-4" />
            <p className="text-lg font-medium">Start or select a conversation</p>
            <p className="text-sm max-w-sm">
              Use the sidebar to view your history, or type a message below to begin a new chat.
            </p>
          </div>
        ) : (
          messages.map((entry) => (
            <ChatMessage
              key={entry.id}
              entry={entry}
              onReadAloud={handleReadAloud}
              onCorrect={handleCorrection}
              isSpeaking={isSpeaking === entry.id}
              currentUserId={userId}
            />
          ))
        )}
        <div ref={conversationEndRef} />
      </div>

      <ChatMessageInput 
        input={input}
        setInput={setInput}
        handleTranslate={handleTranslate}
        isLoading={isLoading}
        isAuthReady={isAuthReady}
        sourceLangName={sourceLangConfig?.name || sourceLang}
        contextName={contextConfig?.name || context}
      />
    </div>
  );
}

    