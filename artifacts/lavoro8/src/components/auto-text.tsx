import { useAutoTranslate } from "@/lib/auto-translate";

/**
 * Automatically translates any text node into the currently selected site language.
 * Uses cached / live translation so every phrase adapts to all 23 supported languages.
 */
export function AutoText({ children, text }: { children?: string; text?: string }) {
  const source = text ?? children ?? "";
  const translated = useAutoTranslate(source);
  return <>{translated}</>;
}
