/** Plain, short teacher-written labels for assignment-posted notices only. */
export function assignmentEmailText(value: string | null | undefined) {
  if (value == null) return value;
  const plain = value
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(/(?:https?|ftp):\/\/\S+|mailto:\S+|\bwww\.\S+/gi, "");
  return Array.from(plain, (character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code === 127 ? " " : character;
  })
    .join("")
    .slice(0, 120);
}
