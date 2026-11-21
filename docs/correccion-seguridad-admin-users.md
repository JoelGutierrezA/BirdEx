# Revisión de seguridad de AdminUsers1795219200000

**Preparación posterior de la clave:** ya se generó y guardó de forma privada en `back/.env`; no se imprimió ni se agregó a Git. Render y la contraparte PostgreSQL continúan pendientes. Ver [acciones imprescindibles de aprovisionamiento](aprovisionamiento-admin-signing-key.md). Esto no habilita administración real ni modifica el estado de la tabla privada.

## Estado

**Aplicada posteriormente con autorización explícita del propietario**, exclusivamente mediante TypeORM, en Supabase BirdEx (`qpyqvadoguqgnmokpsre`), PostgreSQL **17.12**, con TLS verificado y `birdex_migrator`. El historial contiene exactamente un registro de `AdminUsers1795219200000`. Antes de aplicarla se ejecutó una prevalidación transaccional y se revirtió correctamente en ese mismo PostgreSQL 17.

Se verificaron las tres funciones, las cinco políticas limitadas al migrador, los propietarios, `search_path`, restricciones de las tablas y ACL efectivas. Sin permisos nuevos para `PUBLIC`, `anon` o `authenticated`; el runtime no puede acceder directamente a la clave privada ni a la auditoría. Sus comprobaciones de seguridad siguen aprobadas. Se rechazó una llamada desde runtime con GUC administrativo falsificado y sin autorización válida. No existe el overload inseguro anterior.

La tabla de claves sigue **vacía**, sin aprovisionamiento, y el acceso administrativo real permanece bloqueado. Los recuentos de todas las tablas `app` se conservaron; no se ejecutaron operaciones funcionales sobre usuarios, ni se modificaron Render o Supabase Auth. Sin Docker, commit ni push. Angular permanece sin cambios en esta aplicación.

La firma SQL es `app.admin_users(text, uuid, text, text, text)`. El antiguo overload de tres parámetros no se crea. La migración se corrigió antes de su primera aplicación y conservó el mismo identificador.

## Identidad administrativa

El defecto anterior era concreto: un cliente con acceso SQL como `birdex_runtime` podía modificar `birdex.user_id` y la función elevada lo tomaba como actor. Comprobar que ese identificador correspondiera a un administrador no acreditaba quién lo había suministrado.

La corrección conserva `SECURITY DEFINER` para mantener permisos de escritura limitados, pero cambia su autorización:

1. NestJS valida firma JWT, issuer, audiencia, vigencia y sesión/confirmación de Supabase mediante el verificador existente. La identidad resultante se congela y se registra en un `WeakSet` privado del proceso. Un objeto JSON, una copia de la identidad o metadatos que afirmen un rol no adquieren esa procedencia.
2. El guard administrativo existente exige además una cuenta administradora activa en PostgreSQL.
3. `AdminRequestSigner` solo firma identidades verificadas y vigentes. Crea una autorización HMAC-SHA256 que incluye sujeto, sesión, emisión y expiración del JWT, operación, destino, hash de los bytes del payload, identificador de transacción PostgreSQL y un nonce. Su duración máxima es de 30 segundos.
4. La función SQL verifica esa firma con una clave privada independiente del password runtime, comprueba todos los vínculos y rechaza solicitudes expiradas, de otra transacción o de otra operación. La comparación recorre los 32 bytes de la firma.
5. El actor procede **exclusivamente de la autorización firmada**. `birdex.user_id`, `request.jwt.claims`, roles enviados por Angular y el `search_path` del cliente no autorizan esta función.
6. PostgreSQL vuelve a comprobar cuenta activa, rol administrativo, revocación de sesión y corte de tokens de ese actor firmado. El nonce se consume mediante la clave primaria de la auditoría, evitando reutilizarlo incluso en la misma transacción. El bloqueo transaccional y las protecciones del propio administrador y del último administrador se conservan.

Todas las referencias a datos están cualificadas y `search_path` queda fijado a `pg_catalog`. El propietario es el rol técnico migrador que aplica la migración, no el runtime. No se otorgan permisos nuevos de DDL ni acceso directo al esquema privado al runtime. Las funciones administrativas siguen sin permisos para `PUBLIC`, `anon` o `authenticated`.

La clave queda en `private.admin_request_key`, sin permisos de lectura/escritura para runtime ni Data API. El helper HMAC privado tampoco es ejecutable por esos roles. Utiliza SHA-256 nativo de PostgreSQL y la construcción HMAC RFC 2104, sin extensiones adicionales; las pruebas comparan su resultado con `node:crypto`, incluido texto UTF-8. Las primitivas utilizadas existen en PostgreSQL 17: [funciones binarias](https://www.postgresql.org/docs/17/functions-binarystring.html) e [identificadores de transacción](https://www.postgresql.org/docs/17/functions-info.html).

El límite de confianza es explícito: NestJS verificado y el propietario técnico son de confianza. Comprometer únicamente un GUC o la credencial runtime no permite fabricar esta autorización. Comprometer el proceso del backend o las credenciales del migrador sigue siendo una amenaza administrativa; no se presenta esta firma como protección frente a un servidor completamente comprometido. El contexto GUC existente para operaciones ordinarias de propietario no se sustituye ni se convierte en una identidad administrativa.

## Reactivación y versiones legales

Para pasar a `active`, deben existir los dos eventos de la persona destinataria:

- `terms_accepted` para el **id exacto** de los Términos vigentes.
- `privacy_acknowledged` para el **id exacto** de la Política de Privacidad vigente.

Los documentos deben ser de locale `es-CL`, estar `published`, tener `effective_at <= now()` y no utilizar versiones de revisión/borrador. El esquema existente impone una única versión publicada por tipo y locale; su contenido es inmutable tras publicarse. No basta con coincidir por tipo, nombre de versión o con cualquier evento histórico.

Se toma un bloqueo compartido sobre los documentos durante la comprobación para coordinarla con cambios concurrentes de publicación. Si falta cualquier confirmación válida, el estado resultante es `pending_legal`, conservando datos y permitiendo a la persona completar la aceptación mediante el flujo existente. No se insertan aceptaciones en su nombre. Una cuenta pendiente que ya tenga ambas confirmaciones vigentes sí puede pasar a activa.

## Configuración posterior a la aprobación

Se necesita una nueva variable **exclusiva de Render/backend y del release autorizado**:

```dotenv
ADMIN_DATABASE_SIGNING_KEY=<32 bytes aleatorios codificados como 64 caracteres hexadecimales>
```

Generarla con un generador criptográfico y custodiarla como secreto. No reutilizar la contraseña PostgreSQL ni una clave Supabase; no copiar la clave de las pruebas. No enviarla a Angular, Cloudflare, GUC, argumentos de línea de comandos o logs. La preparación local posterior generó la clave en el archivo privado indicado al principio; aún no fue aprovisionada en PostgreSQL ni Render.

La migración crea la tabla de claves **vacía**: sin aprovisionamiento las operaciones administrativas fallan cerradas. Tras aprobar y aplicar la migración, el propietario debe aprovisionar la misma clave del backend mediante el script preparado:

```sh
# Desde back, exclusivamente en el entorno de release autorizado:
npm run build
node scripts/database/provision-admin-signing-key.mjs --apply
```

El script requiere las credenciales dedicadas `MIGRATION_DATABASE_URL`, `MIGRATION_ALLOW_WRITE=true` y el `MIGRATION_TARGET_FINGERPRINT` revisado por el mecanismo existente. Recibe la clave por el entorno, usa SQL parametrizado, valida el rol migrador y no imprime el secreto. Si ya existe una clave distinta, falla sin reemplazarla: una rotación necesita un procedimiento explícito. No se ejecutó este script ni se modificaron claves reales.

Orden futuro: aprobación → migración TypeORM en BirdEx → aprovisionamiento autorizado de la clave → configuración de la misma clave en Render → despliegue del backend. No ejecutar el SQL de revisión al margen del historial TypeORM. Las demás variables, requisitos de SMTP y primera cuenta administradora de la entrega anterior siguen vigentes.

## Pruebas

Se agregó `back/src/database/admin-users-security.spec.ts`: ejecuta **la migración real** en PostgreSQL WebAssembly en memoria, con roles, propietario, privilegios, FORCE RLS y fixtures sintéticas. Usa [PGlite](https://pglite.dev/docs/) **0.5.17**, únicamente como dependencia de desarrollo. La versión de motor observada fue **PostgreSQL 18.7**; no es una certificación ejecutada contra el Supabase PostgreSQL 17 real.

Los 32 casos SQL cubren: GUC administrativo falsificado, firma inválida, manipulación de sujeto/operación/destino/payload, expiración, otra transacción, claims incompletos, replay de nonce, sesiones revocadas, corte por suspensión, administrador suspendido, usuario común con firma válida, falta de clave, permisos de Data API, objetos temporales y `search_path`, HMAC compatible con Node, auditoría del actor validado y protecciones del último administrador. También ejecutan reactivación con ambas versiones vigentes, sin eventos, con una sola confirmación, versiones antiguas, tipos de eventos intercambiados, eventos de otra persona, documentos futuros, borradores, locale incorrecto y versiones de revisión.

Las pruebas del verificador demuestran que una identidad fabricada o copiada no puede obtener una firma del backend y que la identidad validada es inmutable. Las pruebas del servicio y HTTP preservan el resto del CRUD y los guards.

Resultados finales: **209 pruebas de backend aprobadas (incluidos los 32 casos SQL), 16 pruebas HTTP aprobadas, lint sin advertencias y build NestJS exitoso**. El script de aprovisionamiento pasó la comprobación de sintaxis (`node --check`), pero no se ejecutó. Los archivos TypeScript y el script modificados pasan Prettier. No se repitió la suite de Angular porque esta corrección no cambia el frontend.

La prevalidación y aplicación autorizadas en PostgreSQL 17 de Supabase ya se completaron, incluidas las verificaciones posteriores indicadas al principio. Siguen pendientes el aprovisionamiento real de la clave, su configuración en Render y disponer de una identidad administradora auténtica antes de habilitar operaciones reales. El SQL está en [`sql/admin-users-review.sql`](sql/admin-users-review.sql), con `BEGIN` y `ROLLBACK` como referencia de revisión; **no debe volver a ejecutarse** ni sustituir el registro TypeORM ya existente.

Archivos principales de esta corrección: migración y SQL de revisión; `auth/jwt-verifier.ts`, `auth/admin-request-signer.ts`; `domain/admin-users.service.ts`, `domain/users.module.ts`; sus pruebas; `database/admin-users-security.spec.ts`; script de aprovisionamiento; `.env.example`; `package.json`/lock para la dependencia de pruebas; esta documentación. No se modificó Angular.
