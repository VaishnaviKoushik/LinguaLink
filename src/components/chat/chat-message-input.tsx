"use client";

import React from 'react';
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { LoaderCircle, Send } from 'lucide-react';

type ChatMessageInputProps = {
  input: string;
  setInput: (value: string) => void;
  handleTranslate: () => void;
  isLoading: boolean;
  isAuthReady: boolean;
  sourceLangName: string;
  contextName: string;
};

export default function ChatMessageInput({
  input, setInput, handleTranslate, isLoading, isAuthReady, sourceLangName, contextName
}: ChatMessageInputProps) {

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleTranslate();
    }
  };
  
  const placeholderText = `Enter message (auto-detects from ${sourceLangName}) (Context: ${contextName})`;

  return (
    <div className="p-4 bg-background border-t">
      <div className="relative">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholderText}
          rows={3}
          className="w-full p-3 pr-28 border rounded-lg focus-visible:ring-2 focus-visible:ring-ring resize-none"
          disabled={isLoading || !isAuthReady}
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col items-end gap-1">
            <Button
                onClick={handleTranslate}
                disabled={!input.trim() || isLoading || !isAuthReady}
                className="h-10 px-4"
                aria-label="Translate message"
            >
                {isLoading ? (
                    <LoaderCircle className="animate-spin h-5 w-5" />
                ) : (
                    <>
                        <Send className="h-4 w-4 sm:hidden" />
                        <span className="hidden sm:inline">Translate</span>
                    </>
                )}
            </Button>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground text-right">
        Press Enter to send (Shift+Enter for new line)
      </p>
    </div>
  );
}
