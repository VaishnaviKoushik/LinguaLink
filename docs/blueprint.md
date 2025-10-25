# **App Name**: LinguaLink

## Core Features:

- Real-time Translation: Translate user input from the source language to the target language in real-time using the Gemini API. LLM reasoning helps select the most accurate translation depending on the prompt and the data.
- Text-to-Speech: Convert the translated text into speech using the Gemini TTS API for audio accessibility.
- Contextual Tone Adjustment: Adjust the translation tone and style based on the selected context (e.g., general, medical, legal) using a system prompt that tunes the LLM to incorporate certain guardrails or stylistic considerations.
- Conversation History: Store and display the conversation history in a Firestore database for persistent access and review.
- Language Selection: Allow users to select the source and target languages from a list of available languages.
- Chat ID Management: Enable users to join existing conversations by entering a chat ID.
- User Identification: Assign a unique ID to each user and visually differentiate messages by assigning a unique color. Use the color and other information as a tool by the LLM.

## Style Guidelines:

- Primary color: Indigo (#4F46E5) for a professional and trustworthy feel.
- Background color: Light gray (#F9FAFB) to provide a clean and neutral backdrop.
- Accent color: Teal (#2DD4BF) to highlight interactive elements and key information.
- Body and headline font: 'Inter' (sans-serif) for a modern, readable interface.
- Use simple, outlined icons from a library like Lucide to maintain a clean and consistent look.
- Employ a clear, structured layout with distinct sections for language selection, conversation display, and input area.
- Incorporate subtle animations, such as a loading spinner during translation and smooth transitions, to enhance the user experience.