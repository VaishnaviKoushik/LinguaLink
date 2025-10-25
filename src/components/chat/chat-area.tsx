"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { signInAnonymously } from 'firebase/auth';
import { collection, doc, query, orderBy, onSnapshot, addDoc, serverTimestamp, setDoc, getDoc, Timestamp, updateDoc } from 'firebase/firestore';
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
import { LoaderCircle, MessagesSquare } from 'lucide-react';
import { useDebounce } from '@/hooks/use-debounce';
import { format } from 'date-fns';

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

export default function ChatArea() {
  const { toast } = useToast();
  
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

  useEffect(() => {
    // Generate chat ID on client-side only to avoid hydration mismatch
    if (typeof window !== 'undefined' && !currentChatId) {
        setCurrentChatId(generateChatId());
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      console.warn("Firebase is not configured. Chat history will not be saved.");
      toast({
        title: "Offline Mode",
        description: "Firebase is not configured. Your chat will not be saved.",
        variant: "destructive"
      });
      setIsAuthReady(true);
      setUserId('local-user-' + Math.random().toString(36).substring(2, 8));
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
  }, [toast]);

  useEffect(() => {
    if (!db || !isAuthReady || !currentChatId) return;

    const conversationDocRef = doc(db, `conversations/${currentChatId}`);

    // Fetch conversation settings when ID changes
    getDoc(conversationDocRef).then(docSnap => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.sourceLang) setSourceLang(data.sourceLang);
            if (data.targetLang) setTargetLang(data.targetLang);
            if (data.context) setContext(data.context);
        }
    }).catch(err => console.error("Failed to get conversation doc:", err));

    // Update conversation settings in Firestore
    setDoc(conversationDocRef, { 
      chatId: currentChatId, 
      createdAt: serverTimestamp(),
      sourceLang,
      targetLang,
      context,
    }, { merge: true }).catch(err => console.error("Failed to set conversation doc:", err));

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
  }, [db, isAuthReady, currentChatId, sourceLang, targetLang, context, toast]);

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
            // Swap if detected lang is same as target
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
    if (!trimmedInput || isLoading || !userId) return;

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
        const messagesCollection = collection(db, `conversations/${currentChatId}/messages`);
        await addDoc(messagesCollection, {
          ...result,
          timestamp: serverTimestamp(),
          sourceLang,
          targetLang,
          userId,
        });
      } else {
        // Handle local/offline mode
        const localMessage: MessageEntry = {
          id: new Date().toISOString(),
          ...result,
          timestamp: new Date(),
          sourceLang,
          targetLang,
          userId,
        };
        setMessages(prev => [...prev, localMessage]);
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
    if (!db || !currentChatId) {
      // Handle local/offline mode
      setMessages(prev => prev.map(msg => 
        msg.id === messageId ? { ...msg, targetText: correctedText, isCorrected: true } : msg
      ));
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

  const handleLoadConversation = () => {
    const trimmedId = chatIdInput.trim().toUpperCase();
    if (trimmedId && trimmedId.length === 8 && trimmedId !== currentChatId) {
      setCurrentChatId(trimmedId);
      setMessages([]);
      setChatIdInput('');
    } else if (trimmedId.length !== 8) {
        toast({
            title: "Invalid ID",
            description: "Conversation ID must be 8 characters long.",
            variant: "destructive"
        });
    }
  };

  const handleNewConversation = () => {
    setCurrentChatId(generateChatId());
    setMessages([]);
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
    <div className="w-full max-w-4xl bg-card rounded-2xl shadow-2xl shadow-primary/10 border overflow-hidden flex flex-col h-[calc(100vh-2rem)]">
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
            <MessagesSquare className="w-12 h-12 mb-4" />
            <p className="text-lg font-medium">Start the Conversation</p>
            <p className="text-sm max-w-sm">
              Type a message below to begin translating. The source language will be detected automatically.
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
