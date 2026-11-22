# Política de Privacidad de BirdEx

**Versión:** 1.0.0 — Borrador para revisión
**Estado:** No aprobado ni publicado
**Ámbito inicial:** Chile

Operador legal confirmado: JG Soluciones Digitales SpA. La confirmación del operador no aprueba ni publica este documento. No hay domicilio ni correo confirmados.

Esta política describe el tratamiento de información asociado a las cuentas y funciones actualmente habilitadas de BirdEx. No autoriza automáticamente usos opcionales o funcionalidades futuras.

## Responsable y contacto

El responsable de BirdEx es JG Soluciones Digitales SpA, con dirección de contacto en {{CONTACT_ADDRESS}}. Puedes consultar sobre privacidad y ejercer tus derechos escribiendo a {{CONTACT_EMAIL}}.

## Datos de la cuenta

Supabase Auth gestiona el correo electrónico, la autenticación, las sesiones y los procesos de confirmación y recuperación. BirdEx mantiene el UUID de identidad, nombre de usuario normalizado, estado y rol funcional. Sus tablas propias no duplican la contraseña ni mantienen un correo editable independiente.

El perfil puede contener nombre público, biografía y preferencias de visibilidad. Las preferencias iniciales establecen perfil privado, nuevos avistamientos privados y ubicación pública protegida. Los campos opcionales no son necesarios para crear la cuenta.

## Finalidades y bases del tratamiento

Los datos de cuenta se utilizan para verificar la identidad, gestionar acceso, mantener el perfil solicitado, aplicar preferencias de privacidad, prevenir accesos indebidos y atender solicitudes relacionadas con el servicio.

{{LEGAL_BASES_AND_OPTIONAL_PURPOSES}}

Aceptar los Términos y Condiciones y reconocer esta política son actuaciones distintas. El reconocimiento no es una autorización general para cualquier tratamiento. Las finalidades opcionales que requieran consentimiento deberán contar con información y controles independientes.

## Evidencias legales y seguridad de la sesión

Se registra qué versión de los términos aceptaste y qué versión de esta política reconociste, con una fecha generada por el servidor y vinculada a tu identidad autenticada. Las versiones publicadas conservan su contenido y hash para poder identificar lo presentado.

El servicio verifica los tokens y el estado de cuenta en el backend. El cierre de sesión retira la sesión local y solicita su revocación. Las revocaciones de sesión registradas permiten rechazar su uso posterior en las APIs de BirdEx.

## Información local y funciones pendientes

Los registros personales locales anteriores y el entorno de demostración están separados de las cuentas reales. No se importan automáticamente ni se muestran como datos de otra persona que inicia sesión en el dispositivo.

La conexión de avistamientos, colecciones y fotografías personales a PostgreSQL o Storage no forma parte de este registro. No se publican coordenadas ni fotografías personales por crear una cuenta. Antes de habilitar esas funciones se actualizará la información correspondiente.

## Visibilidad y ubicaciones

El perfil es privado por defecto. Su preferencia pública no convierte automáticamente en públicos otros registros y no equivale a una publicación comunitaria mientras esa funcionalidad no esté habilitada para cuentas reales.

El modo inicial de ubicación es protegido. Ninguna configuración predeterminada del registro autoriza publicar coordenadas exactas. Evita incluir datos personales o ubicaciones sensibles en campos de texto.

## Almacenamiento en el navegador

El SDK de Supabase conserva los tokens de sesión necesarios para mantener y renovar el acceso. La aplicación no guarda la contraseña como dato local del dominio. Los formularios pueden mantener temporalmente información en memoria mientras se completan.

El entorno local anterior utiliza localStorage e IndexedDB para preferencias, registros y fotografías. Cerrar una sesión real no elimina automáticamente esos datos heredados. En equipos compartidos, conserva el control del navegador y sus datos.

## Proveedores y comunicaciones

La autenticación y PostgreSQL utilizan Supabase. El frontend y backend están preparados para Cloudflare Pages y Render; los proveedores efectivamente utilizados y sus ubicaciones se indican a continuación.

{{PROCESSORS_REGIONS_AND_TRANSFERS}}

Los correos de autenticación son generados por Supabase mediante el proveedor SMTP configurado. {{SMTP_PROVIDER_AND_DATA_SCOPE}}

Cuando se consulten recursos de mapas o fuentes externas habilitados, sus proveedores pueden recibir datos técnicos de conexión. El catálogo conserva sus atribuciones; abrir enlaces externos implica visitar otros sitios.

## Conservación y eliminación

{{RETENTION_AND_DELETION_POLICY}}

La eliminación de datos locales del navegador no elimina por sí sola una cuenta remota. Las solicitudes sobre datos de cuenta deben enviarse al contacto indicado y requieren comprobar la identidad del solicitante sin divulgar contraseñas.

## Derechos y solicitudes

Puedes solicitar información sobre el tratamiento de tus datos, acceso, rectificación, supresión u oposición conforme al régimen aplicable. Los derechos adicionales que resulten exigibles deberán atenderse bajo ese régimen.

{{RIGHTS_REQUEST_PROCESS}}

La información de esta política no sustituye los medios efectivos de atención del responsable. No envíes contraseñas ni enlaces personales de recuperación al formular consultas.

## Medidas y límites de seguridad

BirdEx utiliza conexiones TLS verificadas, credenciales de ejecución restringidas, políticas de acceso por propietario y comprobaciones de identidad y rol en el servidor. Los datos personales de las tablas propias no están autorizados automáticamente para los roles públicos de Data API.

Estas medidas no representan una garantía absoluta ni una certificación de seguridad. El uso de dispositivos compartidos, contraseñas comprometidas o enlaces personales divulgados puede afectar la privacidad.

## Cambios y vigencia

Las versiones de esta política se identifican al publicarse. Los cambios de finalidades, proveedores o funcionalidades se informarán antes de su aplicación y se recabarán las confirmaciones o consentimientos específicos que correspondan.

{{APPLICABLE_REGIME_REVIEW}}

## Campos que debe completar o aprobar el propietario

- {{APPLICABLE_REGIME_REVIEW}}
- {{CONTACT_ADDRESS}}
- {{CONTACT_EMAIL}}
- {{LEGAL_BASES_AND_OPTIONAL_PURPOSES}}
- {{PROCESSORS_REGIONS_AND_TRANSFERS}}
- {{RETENTION_AND_DELETION_POLICY}}
- {{RIGHTS_REQUEST_PROCESS}}
- {{SMTP_PROVIDER_AND_DATA_SCOPE}}
