"use client";

import React, { useState } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Volume2, Waves, Edit, Check, X, Star } from 'lucide-react';
import { getUserColor, getInitials } from '@/lib/utils';
import { LANGUAGES } from '@/lib/constants';
import type { MessageEntry } from './chat-area';
import { Avatar, AvatarFallback } from '../ui/avatar';

type ChatMessageProps = {
  entry: MessageEntry;
  onReadAloud: (text: string, messageId: string) => void;
  onCorrect: (messageId: string, correctedText: string) => void;
  isSpeaking: boolean;
  currentUserId: string | null;
};

export default function ChatMessage({ entry, onReadAloud, onCorrect, isSpeaking, currentUserId }: ChatMessageProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(entry.targetText);

  const isMine = entry.userId === currentUserId;
  const userColor = getUserColor(entry.userId);
  const userName = isMine ? 'You' : `User (${entry.userId?.substring(0, 4)}...)`;
  const userInitials = getInitials(userName);
  
  const sourceLangName = LANGUAGES.find(l => l.code === entry.sourceLang)?.name || entry.sourceLang;
  const targetLangName = LANGUAGES.find(l => l.code === entry.targetLang)?.name || entry.targetLang;

  const handleSaveCorrection = () => {
    if (editText.trim() !== entry.targetText) {
      onCorrect(entry.id, editText.trim());
    }
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setEditText(entry.targetText);
    setIsEditing(false);
  };

  const MessageBubble = ({ langName, text, isSource, isCorrected }: { langName: string; text: string; isSource: boolean; isCorrected?: boolean; }) => (
    <Card className={`max-w-xl xl:max-w-2xl shadow-sm rounded-2xl ${isSource ? (isMine ? 'bg-secondary' : 'bg-card border') : (isMine ? 'bg-primary text-primary-foreground' : 'bg-secondary')}`}>
      <CardContent className="p-3">
        <div className={`flex items-center text-xs font-semibold mb-1 ${isSource ? 'text-muted-foreground' : (isMine ? 'text-primary-foreground/80' : 'text-primary')}`}>
          <span>{langName} {isSource && '(Original)'}</span>
          {isCorrected && (
            <div className={`flex items-center gap-1 ml-2 ${isMine ? 'text-yellow-300' : 'text-yellow-600'}`}>
              <Star className="w-3 h-3" />
              <span>Corrected</span>
            </div>
          )}
        </div>
        <p className="font-medium whitespace-pre-wrap">{text}</p>
      </CardContent>
    </Card>
  );

  const EditView = () => (
    <div className="w-full max-w-xl xl:max-w-2xl">
      <Textarea
        value={editText}
        onChange={(e) => setEditText(e.target.value)}
        rows={3}
        className="mb-2"
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={handleCancelEdit}><X className="mr-1 h-4 w-4" /> Cancel</Button>
        <Button size="sm" onClick={handleSaveCorrection}><Check className="mr-1 h-4 w-4" /> Save</Button>
      </div>
    </div>
  );
  
  const bubbleAlignment = isMine ? 'items-end' : 'items-start';

  return (
    <div className={`flex items-start gap-3 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
        <Avatar>
            <AvatarFallback style={{ backgroundColor: userColor }} className="text-white">
                {userInitials}
            </AvatarFallback>
        </Avatar>

        <div className={`flex flex-col gap-1 w-full ${bubbleAlignment}`}>
            <div className={`flex items-center space-x-2 text-xs font-medium text-muted-foreground px-1 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                <span>{userName}</span>
            </div>

            <div className="flex flex-col gap-2">
                <MessageBubble langName={sourceLangName} text={entry.sourceText} isSource={true} />

                <div className="flex items-start gap-2 group">
                    <div className={`flex-1 ${isMine ? 'order-1' : 'order-2'}`}>
                        {isEditing ? (
                        <EditView />
                        ) : (
                        <MessageBubble langName={targetLangName} text={entry.targetText} isSource={false} isCorrected={entry.isCorrected} />
                        )}
                    </div>
                    <div className={`flex flex-col items-center gap-1 shrink-0 ${isMine ? 'order-2' : 'order-1'} opacity-0 group-hover:opacity-100 transition-opacity`}>
                        <Button
                            onClick={() => onReadAloud(entry.targetText, entry.id)}
                            variant="ghost"
                            size="icon"
                            className={`h-8 w-8 text-primary/70 hover:text-primary hover:bg-primary/10 rounded-full ${isSpeaking ? 'animate-pulse' : ''}`}
                            aria-label={isSpeaking ? "Stop Speaking" : "Read Aloud"}
                        >
                            {isSpeaking ? <Waves className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                        </Button>
                        {!isEditing && (
                        <Button
                            onClick={() => setIsEditing(true)}
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-full"
                            aria-label="Edit Translation"
                        >
                            <Edit className="h-5 w-5" />
                        </Button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    </div>
  );
}
