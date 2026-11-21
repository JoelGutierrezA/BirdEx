# Aprovisionamiento de la clave administrativa

Estado: clave de 32 bytes generada criptográficamente con `node:crypto.randomBytes`, codificada como 64 caracteres hexadecimales y guardada en `back/.env`. El archivo está ignorado y no versionado. No se imprimió la clave ni se modificaron las demás variables. **No se configuró Render ni se insertó la contraparte PostgreSQL.** La administración real permanece bloqueada.

Se revisaron `AdminRequestSigner` y `provision-admin-signing-key.mjs`: la firma es HMAC-SHA256, por lo que el backend y `private.admin_request_key` requieren los mismos 32 bytes, no una clave pública ni un hash sustituto. La tabla es inaccesible al runtime. El aprovisionador solo utiliza el migrador, SQL parametrizado, autorización explícita de release y fingerprint del destino; verifica coincidencia y rechaza reemplazar una clave distinta. No se modificó el mecanismo de autorización ni el acceso demo.

## Única transferencia manual del secreto

En el editor local, abrir `back/.env` y copiar **únicamente el valor** de `ADMIN_DATABASE_SIGNING_KEY`. En Render, servicio `birdex-api` → **Environment**, agregar esa variable con el mismo valor, sin comillas. Elegir **Save only** por ahora y confirmar que se guardó. No subir el `.env` completo: contiene credenciales que no pertenecen al runtime de Render. No pegar la clave en el chat, SQL Editor, documentación, capturas o GitHub.

[Render: variables de entorno y opciones de guardado](https://render.com/docs/configure-environment-variables). Save only guarda la variable sin activarla hasta el próximo despliegue.

## Registro PostgreSQL preparado

Tras confirmar la configuración de Render, ejecutar el aprovisionamiento desde el release autorizado con las credenciales migradoras existentes, **no desde Render**. No hay que copiar el secreto a SQL Editor ni conceder permisos al runtime:

```sh
# Desde back, con Node 24 y la autorización de release/destino revisados:
npm run build
node scripts/database/provision-admin-signing-key.mjs --apply
```

El entorno del release necesita `MIGRATION_ALLOW_WRITE=true`, el `MIGRATION_TARGET_FINGERPRINT` verificado para BirdEx y `MIGRATION_DATABASE_URL` del migrador. No guardar esas habilitaciones en la configuración runtime ni dejar la escritura habilitada fuera de ese proceso. El script carga la clave desde el entorno local y no muestra su valor. No se ejecutó en esta preparación.

Verificar únicamente metadatos y booleanos: una fila de 32 bytes, coincidencia con el backend, ausencia de permisos para runtime/PUBLIC/anon/authenticated y rechazo de autorizaciones falsas. No seleccionar ni mostrar el contenido de `signing_key`. El guard administrativo real y la validación del JWT permanecen obligatorios, incluso cuando la clave esté configurada.

## Primer administrador real, posteriormente

Usar una identidad personal auténtica y un frontend configurado para Auth real, manteniendo separado el despliegue demo. Completar el correo verificado y las aceptaciones legales vigentes de BirdEx; si falta SMTP, publicación legal definitiva o el frontend real, resolver primero ese requisito. No crear cuentas de demostración en Auth ni aceptar documentos por otra persona.

Una vez creada la cuenta, confirmar su UUID de Supabase Auth y su correspondencia con `app.users`. La primera asignación de `administrador` corresponde al propietario mediante un procedimiento explícito de bootstrap, comprobando cuenta activa, correo confirmado, ambos eventos legales vigentes, ausencia de otro administrador activo y auditoría. No se concede el rol mediante registro, metadatos del usuario, sessionStorage o sesión demo. No se creó ni promovió ninguna cuenta en esta preparación.

Al estar lista la configuración y la identidad, desplegar el backend corregido y verificar el acceso real. No basta con guardar una variable en Render si el código desplegado aún no incorpora el firmador.

## Generador local reutilizable

`back/scripts/database/prepare-admin-signing-key.mjs --write-local-env` permite preparar una clave sin imprimirla. Conserva una clave válida existente; no la rota ni sobrescribe entradas inválidas o duplicadas. Antes de escribir exige que `.env` esté ignorado, no versionado y sea un archivo regular; usa un archivo temporal también ignorado y reemplazo atómico. Las cuatro pruebas cubren generación, preservación, entradas inválidas/duplicadas y configuración vacía; todas pasaron.

No se utilizó Docker ni se realizaron commit o push.
