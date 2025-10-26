import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const generateChatId = (): string => {
  if (typeof window !== 'undefined' && window.crypto) {
    return window.crypto.randomUUID().substring(0, 8).toUpperCase();
  }
  // Fallback for non-browser environments (e.g., during SSR pre-generation)
  return Math.random().toString(36).substring(2, 10).toUpperCase();
};

export const getUserColor = (id: string | null | undefined): string => {
  if (!id) return '#9ca3af'; // gray-400
  
  const colors = [
    '#3b82f6', // blue-500
    '#22c55e', // green-500
    '#ef4444', // red-500
    '#a855f7', // purple-500
    '#eab308', // yellow-500
    '#ec4899', // pink-500
    '#14b8a6', // teal-500
    '#f97316', // orange-500
  ];

  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
    hash = hash & hash; // Convert to 32bit integer
  }
  
  const index = Math.abs(hash) % colors.length;
  return colors[index];
};

export const getInitials = (name: string): string => {
  if (!name) return 'U';
  const parts = name.split(' ');
  if (parts.length > 1) {
    return parts[0][0].toUpperCase() + parts[1][0].toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
}
