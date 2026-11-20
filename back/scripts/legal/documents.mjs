import { readFileSync } from 'node:fs';
export const documentFiles = [
  'terms.es-CL.review.json',
  'privacy.es-CL.review.json',
];
export function readCandidates() {
  return documentFiles.map((file) => {
    const doc = JSON.parse(
      readFileSync(new URL(`../../legal/${file}`, import.meta.url), 'utf8'),
    );
    if (
      !['terms', 'privacy'].includes(doc.kind) ||
      doc.status !== 'draft' ||
      doc.locale !== 'es-CL' ||
      !doc.version?.endsWith('-review') ||
      typeof doc.content?.title !== 'string' ||
      typeof doc.content?.introduction !== 'string' ||
      !Array.isArray(doc.content?.sections) ||
      !doc.content.sections.length ||
      doc.content.sections.some(
        (s) =>
          typeof s.title !== 'string' ||
          !Array.isArray(s.paragraphs) ||
          s.paragraphs.some((p) => typeof p !== 'string'),
      )
    )
      throw new Error('Invalid draft legal document.');
    return doc;
  });
}
export function pendingFields(doc) {
  return [
    ...new Set(JSON.stringify(doc.content).match(/\{\{[A-Z_]+\}\}/g) ?? []),
  ].sort();
}
export function reviewMarkdown(doc, operator) {
  return (
    `# ${doc.content.title}\n\n**Propuesta para revisión; no aprobada ni publicada.** Versión candidata: ${doc.version}.\n\nOperador propuesto: ${operator.proposedOperator} (pendiente de aprobación definitiva). No hay domicilio ni correo confirmados.\n\n${doc.content.introduction}\n\n` +
    doc.content.sections
      .map((s) => `## ${s.title}\n\n${s.paragraphs.join('\n\n')}\n`)
      .join('\n') +
    `\n## Campos que debe completar o aprobar el propietario\n\n${pendingFields(
      doc,
    )
      .map((field) => '- ' + field)
      .join('\n')}\n`
  );
}
