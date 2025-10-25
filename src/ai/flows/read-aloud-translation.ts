'use server';
/**
 * @fileOverview Converts text to speech using the Gemini TTS model.
 *
 * - readAloud - A function that takes text and converts it to speech.
 * - ReadAloudInput - The input type for the readAloud function.
 * - ReadAloudOutput - The return type for the readAloud function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import wav from 'wav';
import { googleAI } from '@genkit-ai/google-genai';

const ReadAloudInputSchema = z.string().describe('The text to be read aloud.');
export type ReadAloudInput = z.infer<typeof ReadAloudInputSchema>;

const ReadAloudOutputSchema = z.object({
  media: z.string().describe('The audio data in WAV format as a data URI.'),
});
export type ReadAloudOutput = z.infer<typeof ReadAloudOutputSchema>;

async function toWav(
  pcmData: Buffer,
  channels = 1,
  rate = 24000,
  sampleWidth = 2
): Promise<string> {
  return new Promise((resolve, reject) => {
    const writer = new wav.Writer({
      channels,
      sampleRate: rate,
      bitDepth: sampleWidth * 8,
    });

    let bufs = [] as any[];
    writer.on('error', reject);
    writer.on('data', function (d) {
      bufs.push(d);
    });
    writer.on('end', function () {
      resolve(Buffer.concat(bufs).toString('base64'));
    });

    writer.write(pcmData);
    writer.end();
  });
}

export async function readAloud(text: ReadAloudInput): Promise<ReadAloudOutput> {
  return readAloudFlow(text);
}

const readAloudFlow = ai.defineFlow(
  {
    name: 'readAloudFlow',
    inputSchema: ReadAloudInputSchema,
    outputSchema: ReadAloudOutputSchema,
  },
  async query => {
    const {media} = await ai.generate({
      model: googleAI.model('gemini-2.5-flash-preview-tts'),
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {voiceName: 'Algenib'},
          },
        },
      },
      prompt: query,
    });
    if (!media) {
      throw new Error('no media returned');
    }
    const audioBuffer = Buffer.from(
      media.url.substring(media.url.indexOf(',') + 1),
      'base64'
    );
    return {
      media: 'data:audio/wav;base64,' + (await toWav(audioBuffer)),
    };
  }
);
