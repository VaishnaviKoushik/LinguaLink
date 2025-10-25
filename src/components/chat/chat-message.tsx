"use client";

import React, { useState } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Volume2, Waves, Edit, Check, X, Star } from 'lucide-react';
import { getUserColor } from '@/lib/utils';
import { LANGUAGES } from '@/lib/constants';
import type { MessageEntry } from './chat-area';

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
  
  const alignmentClass = isMine ? 'items-end' : 'items-start';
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
    <Card className={`max-w-xl xl:max-w-2xl shadow-sm ${isSource ? (isMine ? 'bg-secondary' : 'bg-card') : (isMine ? 'bg-primary/10' : 'bg-primary/5')}`}>
      <CardContent className="p-3">
        <div className={`flex items-center text-xs font-semibold mb-1 ${isSource ? 'text-muted-foreground' : 'text-primary'}`}>
          <span>{langName} {isSource && '(Original)'}</span>
          {isCorrected && (
            <div className="flex items-center gap-1 ml-2 text-yellow-600">
              <Star className="w-3 h-3" />
              <span>Corrected</span>
            </div>
          )}
        </div>
        <p className="text-foreground font-medium whitespace-pre-wrap">{text}</p>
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
                {isEditing ? (
                  <EditView />
                ) : (
                  <MessageBubble langName={targetLangName} text={entry.targetText} isSource={false} isCorrected={entry.isCorrected} />
                )}
            </div>
            <div className={`flex flex-col gap-1 shrink-0 ${isMine ? 'order-2' : 'order-1'}`}>
              <Button
                  onClick={() => onReadAloud(entry.targetText, entry.id)}
                  variant="ghost"
                  size="icon"
                  className={`text-primary/70 hover:text-primary hover:bg-primary/10 rounded-full ${isSpeaking ? 'animate-pulse' : ''}`}
                  aria-label={isSpeaking ? "Stop Speaking" : "Read Aloud"}
              >
                  {isSpeaking ? <Waves className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </Button>
              {!isEditing && (
                <Button
                  onClick={() => setIsEditing(true)}
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-full"
                  aria-label="Edit Translation"
                >
                  <Edit className="h-5 w-5" />
                </Button>
              )}
            </div>
        </div>
      </div>
    </div>
  );
}
