/**
 * Markdown utilities for formatting and polishing chatbot tutor responses.
 * Converts raw/unformatted LLM text and inline lists into clean, structured Markdown.
 */

/**
 * Strips internal AI reasoning, chain-of-thought blocks, stage directions,
 * and meta-planning narrative from tutor responses or live spoken transcripts.
 */
export function stripThinkingPreamble(rawText: string): string {
  if (!rawText || typeof rawText !== 'string') return '';

  const hasMarkup = /<(?:thought|thinking)\b/i.test(rawText) || /^\[(?:thought|thinking)/i.test(rawText);
  const hasMetaHeading = /(?:^|\n)(?:#+\s*|\*\*)?(?:Initiating\s+(?:the\s+)?interaction|Suggesting\s+(?:a\s+)?speech\s+act|Analyzing\s+.*|Planning\s+.*|Formulating\s+.*|Thinking\s*:?|Reasoning\s*:?|Internal\s+thought\s*:?|Meta-plan\s*:?)(?:\*\*)?/i.test(rawText.trim());
  const hasMetaPreamble = /\b(I've taken on the role|My primary objective is|I'm prepared to transition|I'm focusing on ensuring|I've homed in on|I feel confident that this will provide|I'll craft a warm|setting the stage for)\b/i.test(rawText);

  if (!hasMarkup && !hasMetaHeading && !hasMetaPreamble) {
    return rawText;
  }

  let cleaned = rawText;

  // 1. Remove XML/HTML-like thought or thinking blocks: <thought>...</thought>, <thinking>...</thinking>
  cleaned = cleaned.replace(/<(?:thought|thinking)\b[^>]*>[\s\S]*?<\/(?:thought|thinking)>/gi, '');
  cleaned = cleaned.replace(/^<(?:thought|thinking)\b[^>]*>[\s\S]*/gi, '');

  // 2. Remove bracketed thoughts like [Thought: ...] or [Thinking: ...]
  cleaned = cleaned.replace(/^\[(?:thought|thinking)[^\]]*\]/gi, '');

  if (hasMetaHeading || hasMetaPreamble) {
    // Break into paragraphs
    const paragraphs = cleaned.split(/\n\s*\n/);
    const resultParagraphs: string[] = [];
    let pastMeta = false;

    for (const p of paragraphs) {
      const trimmedP = p.trim();
      if (!trimmedP) continue;

      if (!pastMeta) {
        // Skip heading
        if (/^(?:#+\s*|\*\*)?(?:Initiating\s+(?:the\s+)?interaction|Suggesting\s+(?:a\s+)?speech\s+act|Analyzing\s+.*|Planning\s+.*|Formulating\s+.*|Thinking\s*:?|Reasoning\s*:?|Internal\s+thought\s*:?|Meta-plan\s*:?)(?:\*\*)?$/i.test(trimmedP)) {
          continue;
        }

        // Check if paragraph contains meta-planning sentences
        if (
          /\b(I've taken on the role|My primary objective is|I'm prepared to|I'm focusing on ensuring|I've homed in on|I feel confident that this will provide|I'll craft a warm|setting the stage for)\b/i.test(trimmedP)
        ) {
          // If this paragraph transitions into direct spoken conversation, extract the spoken text:
          const spokenMatch = trimmedP.match(/(?<=[.!?]\s+)(?:Hello\b|Hi\b|Good\s+(?:morning|afternoon|evening)\b|That's\s+a\b|Great\s+question\b|How\s+about\b|Let's\b|Would\s+you\b|Which\s+speech\b|Welcome\b|Thank\s+you\b|Thanks\b|I'd\s+recommend\b|Sure\b)[\s\S]*$/i);
          if (spokenMatch) {
            resultParagraphs.push(spokenMatch[0].trim());
            pastMeta = true;
          }
          continue;
        }

        // If it didn't match meta sentence, then this paragraph is conversational
        pastMeta = true;
      }
      resultParagraphs.push(trimmedP);
    }

    if (resultParagraphs.length > 0) {
      cleaned = resultParagraphs.join('\n\n');
    }
  }

  return cleaned.trim();
}

/**
 * Repairs missing spaces between words and punctuation resulting from streaming speech transcription.
 * E.g., "AkhlasAhmed" -> "Akhlas Ahmed", "doingwell, thankyou" -> "doing well, thank you", "orApology" -> "or Apology"
 */
export function formatSpokenWordSpacing(text: string): string {
  if (!text || typeof text !== 'string') return '';
  let res = text;

  // 1. Split CamelCase runs where a lowercase letter is immediately followed by an uppercase letter
  // E.g. "AkhlasAhmed" -> "Akhlas Ahmed", "orApology" -> "or Apology"
  res = res.replace(/([a-z])([A-Z])/g, '$1 $2');

  // 2. Fix common collapsed words/phrases from streaming speech
  const wordRepairs: Array<[RegExp, string]> = [
    [/\bdoingwell\b/gi, 'doing well'],
    [/\bthankyou\b/gi, 'thank you'],
    [/\bWhichspeechactwould\b/gi, 'Which speech act would'],
    [/\bwhichspeechactwould\b/gi, 'which speech act would'],
    [/\bspeechactwould\b/gi, 'speech act would'],
    [/\bspeechact\b/gi, 'speech act'],
    [/\bactwould\b/gi, 'act would'],
    [/\byouliketo\b/gi, 'you like to'],
    [/\byouwouldliketo\b/gi, 'you would like to'],
    [/\bliketo\b/gi, 'like to'],
    [/\bpracticetoday\b/gi, 'practice today'],
    [/\bhowareyou\b/gi, 'how are you'],
    [/\bhowabout\b/gi, 'how about'],
    [/\bwouldyou\b/gi, 'would you'],
    [/\bcanyou\b/gi, 'can you'],
    [/\bcouldyou\b/gi, 'could you'],
    [/\bwantto\b/gi, 'want to'],
    [/\bneedto\b/gi, 'need to'],
    [/\bniceto\b/gi, 'nice to'],
    [/\bgreatto\b/gi, 'great to'],
    [/\bletstart\b/gi, "let's start"],
    [/\bletsstart\b/gi, "let's start"],
  ];

  for (const [pattern, replacement] of wordRepairs) {
    res = res.replace(pattern, replacement);
  }

  // 3. Ensure punctuation followed by a letter has a space: e.g. "well,thank you" -> "well, thank you"
  res = res.replace(/([,;:.!?])([A-Za-z])/g, '$1 $2');

  // 4. Remove unwanted space before punctuation: "hello !" -> "hello!"
  res = res.replace(/\s+([,;:.!?])/g, '$1');

  // 5. Collapse duplicate spaces (preserve newlines)
  res = res.replace(/[ \t]{2,}/g, ' ');

  return res.trim();
}

export function formatMarkdownResponse(rawText: string): string {
  if (!rawText || typeof rawText !== 'string') return '';

  let text = formatSpokenWordSpacing(stripThinkingPreamble(rawText)).trim();

  // If text already has well-structured markdown (contains headers and lists with newlines),
  // just normalize extra line breaks and return.
  const hasStructuredHeaders = /^#{1,4}\s+/m.test(text);
  const hasStructuredLists = /\n\s*[-*]\s+|\n\s*\d+\.\s+/m.test(text);
  const hasBlockquotes = /\n\s*>\s+/m.test(text);

  if (hasStructuredHeaders && (hasStructuredLists || hasBlockquotes)) {
    // Normalize consecutive newlines (> 2) down to 2
    return text.replace(/\n{3,}/g, '\n\n');
  }

  // 1. Separate initial greeting if joined with subsequent text
  text = text.replace(
    /^(Hello\s+[^!.]+!|Hi\s+[^!.]+!|Dear\s+[^!.]+!)\s+(I\s+am\s+[^.]+?\.)\s+/i,
    '$1 $2\n\n'
  );

  // 2. Separate "In this scenario, ..." into its own paragraph if attached
  text = text.replace(
    /([.!?])\s+(In this scenario,|In this situation,|Looking at this scenario,)/g,
    '$1\n\n$2'
  );

  // 3. Separate "Your task is to ..." into its own paragraph and bold the speech act
  text = text.replace(
    /([.!?])\s+(Your task is to perform an?\s+(?:polite\s+)?(REQUEST|REFUSAL|APOLOGY|request|refusal|apology)[^.]+?\.)/g,
    (match, p1, p2, act) => {
      const boldAct = act.toUpperCase();
      const updatedP2 = p2.replace(new RegExp(act, 'i'), `**${boldAct}**`);
      return `${p1}\n\n${updatedP2}`;
    }
  );

  // 4. Detect inline step introduction and turn it into a clean header:
  text = text.replace(
    /(?:To make your \w+ polite[^.:]*,\s*)?you should include these steps:\s*(?=1\.)/gi,
    '\n\n### Key Steps for a Polite Response:\n'
  );
  text = text.replace(
    /(?:Here (?:is how|are the steps) to \w+[^.:]*:)\s*(?=1\.)/gi,
    '\n\n### Key Steps:\n'
  );

  // 5. Detect and format inline numbered items:
  text = text.replace(/([.!?]|')\s+([1-9]\.\s+)/g, '$1\n$2');

  // Format step titles with bolding if not already bolded:
  text = text.replace(
    /(^|\n)([1-9]\.\s+)(?![\*_])([A-Za-z][^.:(]+?)(?=\s*(?:\(|:|\.\s|\n|$))/g,
    '$1$2**$3**'
  );

  // Format examples inside steps: (e.g., '...') -> (e.g., *"..."*)
  text = text.replace(/\(e\.g\.,?\s*['"“](.+?)['"”]\)/gi, '(e.g., *"$1"*)');

  // 6. Format suggested starters or model quotes into blockquotes:
  text = text.replace(
    /([.!?]|\n)\s*(You can start (?:your response )?by saying|You can say|Try saying|Example starter):?\s*['"“](.+?)['"”][.\s]*/gi,
    '\n\n### Suggested Starter:\n> *"$3"*\n\n'
  );

  // 6.5 Detect standalone quoted sentences or model responses on their own line:
  text = text.replace(
    /(?:^|\n)\s*["“]([A-Z][^"”\n]{15,}[.!?])["”]\s*(?=\n|$)/g,
    '\n\n### Model Example:\n> *"$1"*\n\n'
  );

  // 7. Format concluding call-to-action on its own paragraph:
  text = text.replace(
    /([.!?])\s+(Why don't you (?:give it a try|try writing)[^?]*\?|Now give it a try[^?]*\?|Give it a try[^.!?]*[.!?]|What would you say in English\?)/gi,
    '$1\n\n$2'
  );

  // 8. Normalize spacing: ensure clean double newlines
  text = text.replace(/\n{3,}/g, '\n\n').trim();

  return text;
}
