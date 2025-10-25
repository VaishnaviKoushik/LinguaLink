import React from 'react';
import { Languages } from 'lucide-react';
import { ThemeToggle } from '../theme-toggle';

export default function ChatHeader() {
  return (
    <header className="p-4 bg-primary text-primary-foreground flex justify-between items-center">
        <div className="flex items-center gap-3">
            <div className="bg-primary-foreground/20 p-2 rounded-lg">
                <Languages className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
                <h1 className="text-xl font-bold tracking-tight">LinguaLink</h1>
                <p className="text-sm text-primary-foreground/80">Real-time interpretation & collaboration</p>
            </div>
        </div>
        <ThemeToggle />
    </header>
  );
}
