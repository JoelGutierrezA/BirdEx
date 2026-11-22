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
  const operatorState = operator.operatorApproved
    ? `Operador legal confirmado: ${operator.operatorName}. La confirmación del operador no aprueba ni publica este documento.`
    : `Operador propuesto: ${operator.operatorName} (pendiente de aprobación definitiva).`;
  const displayFields = {
    '{{AGE_AND_REPRESENTATION_POLICY}}':
      '[PENDIENTE: DEFINIR EDAD MÍNIMA Y CONDICIONES DE REGISTRO PARA MENORES]',
    '{{CONTACT_EMAIL}}': '[CORREO DE CONTACTO POR DEFINIR]',
    '{{CONTACT_ADDRESS}}': '[DOMICILIO DEL OPERADOR POR CONFIRMAR]',
  };
  const paragraph = (value) =>
    doc.kind === 'terms'
      ? Object.entries(displayFields).reduce(
          (text, [field, label]) => text.replaceAll(field, label),
          value,
        )
      : value;
  return (
    `# ${doc.content.title}\n\n**Versión:** ${doc.version.replace(/-review$/, '')} — Borrador para revisión\n**Estado:** No aprobado ni publicado\n**Ámbito inicial:** Chile\n\n${operatorState} No hay domicilio ni correo confirmados.\n\n${doc.content.introduction}\n\n` +
    doc.content.sections
      .map(
        (s, index) =>
          `## ${doc.kind === 'terms' ? `${index + 1}. ` : ''}${s.title}\n\n${s.paragraphs.map(paragraph).join('\n\n')}\n`,
      )
      .join('\n') +
    `\n## Campos que debe completar o aprobar el propietario\n\n${pendingFields(
      doc,
    )
      .map((field) => '- ' + field)
      .join('\n')}\n`
  );
}
