# Etapa 8 — Documentación legal y registro de demostración

Implementada el 18 de noviembre de 2026. Se conservaron los cambios pendientes de Mi colección de la solicitud anterior. Sin commit ni push.

## Páginas y documentos

- /terminos-y-condiciones: «Términos y Condiciones de Uso de BirdEx», con 11 secciones numeradas.
- /politica-de-privacidad: «Política de Privacidad y Tratamiento de Datos Personales», con 15 secciones numeradas.

Ambas usan PublicLayout, un único main y el footer existente. Son accesibles sin sesión y también con una sesión demo activa; no se incluyeron en la guarda exclusiva de invitados de login/registro. No se agregaron header, sidebar, logo o footer alternativos.

LegalPage comparte presentación responsive, título, introducción, párrafos legibles y enlaces de regreso al registro y al otro documento. LegalDocument separa el contenido de su presentación. Los textos indican «Versión 0.1 · Borrador pendiente de revisión legal» y no contienen una fecha de aprobación ni se presentan como asesoría jurídica definitiva.

Los Términos cubren naturaleza demostrativa, cuentas futuras, uso responsable, exactitud de observaciones, fotografías, conservación de derechos del autor y futura licencia limitada/no exclusiva para contenido autorizado; privacidad, protección de aves, responsabilidades razonables, cambios y contacto pendiente.

La Política distingue datos locales actuales, datos previstos con cuentas reales y datos organizacionales pendientes. Describe finalidades, bases jurídicas, confirmación de lectura frente a consentimiento específico, privacidad independiente de perfiles/registros, ubicaciones aproximadas u ocultas, riesgos de identificación y metadatos de fotos. No declara anonimato absoluto, eliminación automática de EXIF, cifrado o infraestructura no comprobados.

Describe localStorage e IndexedDB, eliminación personal local ya existente y criterios futuros de conservación todavía pendientes. Menciona derechos conforme al marco aplicable y la necesidad futura de mecanismos efectivos, sin simular un portal de derechos. Identifica OpenFreeMap/MapLibre, Google Fonts y las referencias locales del catálogo enlazadas a fuentes/licencias, sin inventar contratos, domicilios de servidores o transferencias internacionales.

## Referencias legales

Revisión de fuentes oficiales de BCN efectuada durante la implementación:

- [Ley 21.719](https://www.bcn.cl/leychile/navegar?idNorma=1209272): entrada en vigencia indicada para el 1 de diciembre de 2026.
- [Ley 19.628](https://www.bcn.cl/leychile/navegar?idNorma=141599): marco vigente previo a esa entrada en vigor.

El borrador separa el marco actual de la preparación para la reforma. Las fuentes no acreditan cumplimiento de funciones que BirdEx aún no implementa y no sustituyen revisión profesional del texto, su aplicabilidad y la operación futura.

## Registro y confirmaciones

Se incorporaron dos controles booleanos independientes con Validators.requiredTrue, required, etiquetas asociadas y mensajes accesibles:

1. Aceptación de los Términos y Condiciones.
2. Confirmación de haber leído y tomado conocimiento de la Política de Privacidad y Tratamiento de Datos Personales.

Ambos empiezan desmarcados. El formulario no valida correctamente si falta cualquiera y enfoca el primer control inválido. Se conservan las validaciones previas de usuario, correo, longitud y coincidencia de contraseña. La segunda casilla no es consentimiento universal: el aviso exige controles separados para futuros tratamientos opcionales.

La respuesta de éxito dice expresamente que se validó una demostración, no se creó una cuenta ni se guardaron las confirmaciones. No inicia sesión, no llama a una API ni escribe en almacenamiento o una base de datos de consentimientos.

RegistrationDraftService conserva exclusivamente nombre y correo en memoria al navegar del registro a uno de los documentos, incluso desde el footer público. Al volver al registro se consume el borrador. No usa localStorage, sessionStorage, IndexedDB, cookies, URL o history.state para esos campos. Las contraseñas se vacían al destruir el formulario o validar correctamente; nunca se incorporan al borrador. Las casillas no se recuerdan y vuelven a estar desmarcadas tras regresar.

Los enlaces propios del formulario y de la página legal conservan el destino interno returnTo ya validado. Los enlaces generales del footer son enlaces directos a las páginas legales, sin un destino de registro específico.

## Footer y alcance

BrandFooter ya era compartido por layout público y privado. Se añadió legalLinks=false como opción: PublicLayout la activa, mientras el layout privado conserva su uso anterior y apariencia sin enlaces legales nuevos. No se modificó el layout privado.

Sin cambios de Home, catálogo, mapa, colecciones, modelos de avistamientos, reglas de privacidad, backend, base de datos o autenticación real. No se instalaron dependencias ni se inició otra etapa. Los cambios de Mi colección que ya estaban pendientes al comenzar se preservaron.

## Archivos creados

- front/src/app/features/public/legal/legal-documents.ts
- front/src/app/features/public/legal/legal-page.ts
- front/src/app/features/public/legal/legal-page.html
- front/src/app/features/public/legal/legal-page.scss
- front/src/app/features/public/legal/legal-page.spec.ts
- front/src/app/features/public/register/registration-draft.service.ts
- docs/etapa-8-documentacion-legal.md

## Archivos modificados en esta etapa

- front/src/app/app.routes.ts
- front/src/app/features/public/register/register-page.ts
- front/src/app/features/public/register/register-page.html
- front/src/app/features/public/register/register-page.scss
- front/src/app/features/public/register/register-page.spec.ts
- front/src/app/layouts/public-layout/public-layout.ts
- front/src/app/shared/components/brand-footer/brand-footer.ts
- front/src/app/shared/components/brand-footer/brand-footer.html
- front/src/app/shared/components/brand-footer/brand-footer.scss

## Validación

- npm.cmd --prefix front run build: producción correcta.
- npm.cmd --prefix front test -- --watch=false: 40 archivos y 328 pruebas aprobadas.
- Tras ampliar la comprobación del footer privado, se repitió legal-page.spec.ts: 4 casos aprobados. El total de pruebas no cambió.
- git diff --check: correcto.
- Pruebas nuevas: rutas legales públicas y con sesión activa; 11/15 secciones; un único footer público; ausencia de cambios al footer privado; títulos, borrador y versión; enlaces accesibles y salto de contenido; retorno con nombre/correo en memoria, sin contraseña ni casillas recordadas; destino interno conservado; ausencia de escrituras y solicitudes HTTP de registro; ambas confirmaciones requeridas de manera independiente.
- Se actualizaron las expectativas del registro para seis controles requeridos y el mensaje explícito de demostración. Las pruebas previas de validación y ausencia de almacenamiento/creación real de cuenta continúan aprobadas.
- Revisión estática de accesibilidad: h1/h2 y secciones semánticas, etiquetas for/id, foco visible, errores asociados y role=alert, casillas nativas sin premarcado y contraste con los colores WildDex.
- Responsive: ancho de lectura máximo de 820 px, tipografía adaptable, párrafos que ajustan texto, padding móvil y footer flexible. La revisión visual entre 320 y 1440 px sigue pendiente: el navegador de automatización devolvió «The browser access host is unavailable».

## Datos y decisiones pendientes antes de producción

- Identidad/razón social del responsable, RUT cuando corresponda, domicilio y canal de contacto.
- Canal y procedimiento para consultas y ejercicio de derechos, verificación de identidad y respuesta.
- Revisión jurídica de ambos documentos, requisitos de cuentas/edad y alcance final de la licencia para publicación real.
- Bases jurídicas por finalidad y controles específicos para tratamientos opcionales.
- Criterios/plazos de conservación, respaldos y efectos del retiro de contenido en una futura plataforma centralizada.
- Evaluación de proveedores, encargados, eventuales transferencias y medidas de seguridad reales.
- Actualización previa a la entrada en vigor de la reforma y a cualquier operación con usuarios reales.

Actualmente no existe un registro probatorio de aceptación de versiones legales ni una cuenta real. Las confirmaciones solo validan el flujo de demostración. No deben presentarse como prueba de consentimiento o aceptación de una persona identificada en producción.
