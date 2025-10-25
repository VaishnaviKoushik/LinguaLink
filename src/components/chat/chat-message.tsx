"use client";

import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Volume2, Waves } from 'lucide-react';
import { getUserColor } from '@/lib/utils';
import { LANGUAGES } from '@/lib/constants';
import type { MessageEntry } from './chat-area';

type ChatMessageProps = {
  entry: MessageEntry;
  onReadAloud: (text: string, messageId: string) => void;
  isSpeaking: boolean;
  currentUserId: string | null;
};

export default function ChatMessage({ entry, onReadAloud, isSpeaking, currentUserId }: ChatMessageProps) {
  const isMine = entry.userId === currentUserId;
  const userColor = getUserColor(entry.userId);
  const userName = isMine ? 'You' : `User (${entry.userId?.substring(0, 4)}...)`;
  
  const alignmentClass = isMine ? 'items-end' : 'items-start';
  const sourceLangName = LANGUAGES.find(l => l.code === entry.sourceLang)?.name || entry.sourceLang;
  const targetLangName = LANGUAGES.find(l => l.code === entry.targetLang)?.name || entry.targetLang;

  const MessageBubble = ({ langName, text, isSource }: { langName: string; text: string; isSource: boolean }) => (
    <Card className={`max-w-xl xl:max-w-2xl shadow-sm ${isSource ? (isMine ? 'bg-secondary' : 'bg-card') : (isMine ? 'bg-primary/10' : 'bg-primary/5')}`}>
      <CardContent className="p-3">
        <p className={`text-xs font-semibold mb-1 ${isSource ? 'text-muted-foreground' : 'text-primary'}`}>
          {langName} {isSource && '(Original)'}
        </p>
        <p className="text-foreground font-medium whitespace-pre-wrap">{text}</p>
      </CardContent>
    </Card>
  );

  return (
    <div className={`flex flex-col gap-2 ${alignmentClass}`}>
      <div className="flex items-center space-x-2 text-xs font-medium text-muted-foreground px-1">
        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: userColor }}></div>
        <span>{userName}</span>
      </div>

      <div className="flex flex-col gap-2">
        <MessageBubble langName={sourceLangName} text={entry.sourceText} isSource={true} />

        <div className="flex items-start gap-2">
            <div className={`flex-1 ${isMine ? 'order-1' : 'order-2'}`}>
                <MessageBubble langName={targetLangName} text={entry.targetText} isSource={false} />
            </div>
            <Button
                onClick={() => onReadAloud(entry.targetText, entry.id)}
                variant="ghost"
                size="icon"
                className={`text-primary/70 hover:text-primary hover:bg-primary/10 rounded-full shrink-0 ${isMine ? 'order-2' : 'order-1'} ${isSpeaking ? 'animate-pulse' : ''}`}
                aria-label={isSpeaking ? "Stop Speaking" : "Read Aloud"}
            >
                {isSpeaking ? <Waves className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </Button>
        </div>
      </div>
    </div>
  );
}
