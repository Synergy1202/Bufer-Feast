// Conservative rules for attempts to exchange off-platform contact or payment
// information. A flag is a review signal, not proof of wrongdoing.
export function diversionReason(body: string): string | null {
  const text = body.normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g, "");
  if (/(?:https?:\/\/|www\.|\b(?:wa\.me|t\.me|bit\.ly|instagram\.com|facebook\.com)\b)/i.test(text)) return "External link";
  if (/\b[A-Z0-9._%+-]+\s*@\s*[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text)) return "Email address";
  if (/(?:\+?\d[\s().-]*){7,}/.test(text)) return "Contact or bank account number";
  if (/\b(?:whats\s*app|telegram|instagram|snapchat|facebook)\b/i.test(text) && /\b(?:contact|text|call|message|chat|dm|send|reach|pay|transfer|number|handle)\b/i.test(text)) return "Off-platform contact request";
  if (/\b(?:pay|transfer|send|bank|account)\b/i.test(text) && /\b(?:direct(?:ly)?|outside|offline|off[ -]?platform|personal account)\b/i.test(text)) return "Off-platform payment request";
  return null;
}
