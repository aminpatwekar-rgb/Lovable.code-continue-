/** Plain, short teacher-written labels for assignment-posted notices only. */
export function assignmentEmailText(value: string | null | undefined) {
  if (value == null) return value;
  const plain = value
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(/(?:https?|ftp):\/\/\S+|mailto:\S+|\bwww\.\S+/gi, "")
    // Contact details have no place in a title or class label: block emails and phone numbers
    // so notices cannot be used to push students toward an attacker's contact channel.
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "")
    .replace(/\+\d[\d\s().-]{7,}\d|\b\d{10,}\b/g, "");
  return Array.from(plain, (character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code === 127 ? " " : character;
  })
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}
