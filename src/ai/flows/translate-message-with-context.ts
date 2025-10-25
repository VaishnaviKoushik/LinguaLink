'use server';

/**
 * @fileOverview A translation AI agent that considers context for accurate translations.
 *
 * - translateMessageWithContext - A function that handles the translation process with context.
 * - TranslateMessageWithContextInput - The input type for the translateMessageWithContext function.
 * - TranslateMessageWithContextOutput - The return type for the translateMessageWithContext function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const CONTEXTS = [
  { code: 'general', name: 'General Community', prompt: 'Maintain a professional, clear, and empathetic tone.' },
  { code: 'medical', name: 'Medical Consultation', prompt: 'Maintain a formal, precise, and neutral tone, ensuring medical terms are accurately translated.' },
  { code: 'legal', name: 'Legal/Government', prompt: 'Maintain a highly formal, objective, and accurate tone, avoiding colloquialisms.' },
  { code: 'education', name: 'Parent-Teacher', prompt: 'Maintain a supportive, encouraging, and clear tone, focusing on collaboration.' },
];

const TranslateMessageWithContextInputSchema = z.object({
  text: z.string().describe('The text to translate.'),
  sourceLang: z.string().describe('The source language code (e.g., en, es, fr).'),
  targetLang: z.string().describe('The target language code (e.g., en, es, fr).'),
  context: z.string().describe('The context for the translation (e.g., general, medical, legal).'),
  userId: z.string().describe('The unique identifier for the user.'),
  userColor: z.string().describe('The color associated with the user, for visual differentiation.'),
});

export type TranslateMessageWithContextInput = z.infer<typeof TranslateMessageWithContextInputSchema>;

const TranslateMessageWithContextOutputSchema = z.object({
  sourceText: z.string().describe('The user\'s original message in the source language.'),
  targetText: z.string().describe('The professional and fluent translation of the message into the target language.'),
});

export type TranslateMessageWithContextOutput = z.infer<typeof TranslateMessageWithContextOutputSchema>;

export async function translateMessageWithContext(
  input: TranslateMessageWithContextInput
): Promise<TranslateMessageWithContextOutput> {
  return translateMessageWithContextFlow(input);
}

const prompt = ai.definePrompt({
  name: 'translateMessageWithContextPrompt',
  input: {schema: TranslateMessageWithContextInputSchema},
  output: {schema: TranslateMessageWithContextOutputSchema},
  prompt: `You are a professional, neutral, and empathetic interpreter. Your task is to accurately translate the user's input from the source language ({{{sourceLang}}}) into the target language ({{{targetLang}}}). Provide the original text and the translated text.

The user's unique identifier is {{{userId}}} and their associated color is {{{userColor}}}. Use this information to understand the user better and adapt the translation accordingly. However, do not directly mention this information in the translated text.

Context: {{#with (lookup CONTEXTS context)}}
  {{this.prompt}}
  {{/with}}

Original Text: {{{text}}}`, 
  
  templateHelpers: {
    lookup: (obj: any, field: string) => {
      if (!obj) return undefined;
      return obj.find((item: any) => item.code === field);
    },
    CONTEXTS,
  },
});


const translateMessageWithContextFlow = ai.defineFlow(
  {
    name: 'translateMessageWithContextFlow',
    inputSchema: TranslateMessageWithContextInputSchema,
    outputSchema: TranslateMessageWithContextOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
