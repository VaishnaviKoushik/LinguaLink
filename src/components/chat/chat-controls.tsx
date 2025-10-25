"use client";

import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Languages, LoaderCircle, PlusCircle, Download } from 'lucide-react';
import { LANGUAGES, CONTEXTS } from '@/lib/constants';

type ChatControlsProps = {
  context: string;
  setContext: (value: string) => void;
  sourceLang: string;
  targetLang: string;
  setTargetLang: (value: string) => void;
  isLoading: boolean;
  currentChatId: string;
  chatIdInput: string;
  setChatIdInput: (value: string) => void;
  handleLoadConversation: () => void;
  handleNewConversation: () => void;
  handleExportTranscript: () => void;
  isAuthReady: boolean;
  isDetectingLang: boolean;
};

export default function ChatControls({
  context, setContext, sourceLang, targetLang, setTargetLang,
  isLoading, currentChatId, chatIdInput, setChatIdInput,
  handleLoadConversation, handleNewConversation, handleExportTranscript,
  isAuthReady, isDetectingLang
}: ChatControlsProps) {

  const sourceLangName = LANGUAGES.find(l => l.code === sourceLang)?.name || 'Auto-detect';

  return (
    <div className="p-4 bg-secondary/30 border-b">
      <div className="grid grid-cols-1 sm:grid-cols-3 sm:items-end gap-3 mb-4">
        
        <div className="w-full sm:col-span-1">
          <Label htmlFor="context-select" className="text-xs font-medium text-muted-foreground">Context/Tone</Label>
          <Select value={context} onValueChange={setContext} disabled={isLoading}>
            <SelectTrigger id="context-select" className="mt-1 w-full">
              <SelectValue placeholder="Select context" />
            </SelectTrigger>
            <SelectContent>
              {CONTEXTS.map(c => (
                <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        <div className="sm:col-span-2 flex items-end gap-2">
            <div className="flex-1">
                <Label htmlFor="source-lang-select" className="text-xs font-medium text-muted-foreground">Source</Label>
                <div id="source-lang-select" className="mt-1 flex items-center justify-between h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <span>{sourceLangName}</span>
                  {isDetectingLang ? (
                    <LoaderCircle className="h-4 w-4 animate-spin text-muted-foreground" />
                  ) : (
                    <Languages className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
            </div>

            <div className="flex-1">
                <Label htmlFor="target-lang-select" className="text-xs font-medium text-muted-foreground">Target</Label>
                <Select value={targetLang} onValueChange={setTargetLang} disabled={isLoading}>
                    <SelectTrigger id="target-lang-select" className="mt-1 w-full">
                        <SelectValue placeholder="Select language" />
                    </SelectTrigger>
                    <SelectContent>
                        {LANGUAGES.map(lang => (
                        <SelectItem key={lang.code} value={lang.code} disabled={lang.code === sourceLang}>{lang.name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
        </div>
      </div>

      <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-end gap-2 pt-3 border-t">
        <div className="flex-1">
          <Label className="block text-xs font-medium text-primary/80">Current Conversation ID:</Label>
          <span className="font-mono font-bold text-lg text-primary tracking-widest min-h-[28px] flex items-center">
            {currentChatId ? currentChatId : <LoaderCircle className="h-4 w-4 animate-spin" />}
          </span>
        </div>
        
        <div className="flex flex-1 items-end gap-2">
          <div className="flex-1">
            <Label htmlFor="join-chat-input" className="block text-xs font-medium text-muted-foreground">Join a chat</Label>
            <Input
              id="join-chat-input"
              type="text"
              value={chatIdInput}
              onChange={(e) => setChatIdInput(e.target.value.substring(0, 8).toUpperCase())}
              placeholder="Enter 8-char ID"
              className="mt-1 flex-1 font-mono tracking-widest"
              maxLength={8}
              disabled={!isAuthReady || !currentChatId}
              onKeyDown={(e) => { if (e.key === 'Enter') handleLoadConversation(); }}
            />
          </div>
          <Button
            onClick={handleLoadConversation}
            disabled={!chatIdInput.trim() || chatIdInput.trim() === currentChatId || !isAuthReady}
          >
            Join
          </Button>
          <Button
            onClick={handleNewConversation}
            disabled={!isAuthReady}
            variant="outline"
          >
            <PlusCircle className="mr-2 h-4 w-4" />
            New
          </Button>
          <Button
            onClick={handleExportTranscript}
            disabled={!isAuthReady}
            variant="outline"
          >
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
        </div>
      </div>
    </div>
  );
}
