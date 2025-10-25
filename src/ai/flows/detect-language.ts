'use server';
/**
 * @fileOverview Detects the language of a given text.
 *
 * - detectLanguage - A function that detects the language of a text.
 * - DetectLanguageInput - The input type for the detectLanguage function.
 * - DetectLanguageOutput - The return type for the detectLanguage function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const DetectLanguageInputSchema = z.string().describe('The text to detect the language of.');
export type DetectLanguageInput = z.infer<typeof DetectLanguageInputSchema>;

const DetectLanguageOutputSchema = z.object({
  langCode: z.string().describe('The detected language code (e.g., en, es, fr).'),
});
export type DetectLanguageOutput = z.infer<typeof DetectLanguageOutputSchema>;

export async function detectLanguage(text: DetectLanguageInput): Promise<DetectLanguageOutput> {
  return detectLanguageFlow(text);
}

const prompt = ai.definePrompt({
  name: 'detectLanguagePrompt',
  input: {schema: DetectLanguageInputSchema},
  output: {schema: DetectLanguageOutputSchema},
  prompt: `Detect the language of the following text and return its two-letter ISO 639-1 code.

Text: {{{prompt}}}`,
});

const detectLanguageFlow = ai.defineFlow(
  {
    name: 'detectLanguageFlow',
    inputSchema: DetectLanguageInputSchema,
    outputSchema: DetectLanguageOutputSchema,
  },
  async text => {
    const {output} = await prompt(text);
    return output!;
  }
);
