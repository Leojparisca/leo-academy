export function normalizeCode(value: string) {
  return value.trim().toUpperCase();
}

export function normalizeName(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

export function nameMatchesStudent(
  input: string,
  student: { name: string; firstName: string },
) {
  const candidate = normalizeName(input);
  if (!candidate) return false;
  const full = normalizeName(student.name);
  const first = normalizeName(student.firstName);
  return candidate === full || candidate === first || full.startsWith(candidate);
}
