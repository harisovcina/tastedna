export interface TextSegment {
  type: 'text';
  content: string;
}

export interface IngredientSegment {
  type: 'ingredient';
  ingredientId: string;
  name: string;
}

export type ResponseSegment = TextSegment | IngredientSegment;

const INGREDIENT_REF = /\[\[(\w+)\|([^\]]+)\]\]/g;

export function parseAiResponse(text: string): ResponseSegment[] {
  const segments: ResponseSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(INGREDIENT_REF)) {
    const matchIndex = match.index!;
    if (matchIndex > lastIndex) {
      segments.push({ type: 'text', content: text.slice(lastIndex, matchIndex) });
    }
    segments.push({ type: 'ingredient', ingredientId: match[1], name: match[2] });
    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', content: text.slice(lastIndex) });
  }

  return segments;
}
