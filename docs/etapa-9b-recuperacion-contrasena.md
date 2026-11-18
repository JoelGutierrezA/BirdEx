# BirdEx — Etapa 9B: interfaz de recuperación de contraseña

Implementada el 18 de noviembre de 2026. Se conservaron los cambios pendientes anteriores de la landing, header, footer y registro. Sin commit ni push.

## Ruta y login

Se incorpora /recuperar-contrasena como página pública del PublicLayout existente, con su único header y footer. No se implementa /restablecer-contrasena ni un flujo con token.

El login incorpora «¿Olvidaste tu contraseña?» debajo del fieldset de credenciales, alineado a la derecha. El enlace está fuera del fieldset deshabilitado para conservar acceso por teclado. Envía el returnTo interno ya validado, que se conserva al usar «Volver a iniciar sesión».

No se modificaron el TypeScript del login, sesiones, credenciales deshabilitadas, acceso administrativo ni redirecciones existentes.

## Página

PasswordRecoveryPage usa una tarjeta central con título, descripción solicitada, correo, botón «Recuperar contraseña» y enlace de regreso. Reutiliza Icon con la flecha back como símbolo de recuperación, sin crear o modificar iconos oficiales. Mantiene fuentes, colores, controles y espaciados WildDex.

El campo tiene etiqueta asociada, placeholder nombre@correo.com, inputmode=email y autocomplete=email. Usa Reactive Forms con required, email y máximo 254 caracteres. Los espacios exteriores se eliminan antes de validar, sin cambiar mayúsculas o minúsculas. Los espacios interiores inválidos no se corrigen silenciosamente. Los errores se muestran al tocar el campo o intentar enviar, con aria-invalid, aria-describedby y role=alert.

El botón submit permanece deshabilitado mientras el formulario es inválido. Un estado transitorio hasta completar el render evita procesar envíos simultáneos; no representa una solicitud de red ni muestra un mensaje de envío. La validación del formulario está separada de showAvailability(), que solo presenta información y no constituye una API ficticia.

## Comportamiento demostrativo

Con un correo de formato válido aparece:

«La recuperación de contraseñas estará disponible cuando habilitemos las cuentas de BirdEx. Por ahora puedes regresar al inicio de sesión.»

El aviso añade: «No se envió ningún correo ni se consultó si existe una cuenta asociada.» Se anuncia como información mediante role=status y recibe foco, sin mostrar un estado de recuperación exitosa ni repetir el correo ingresado.

No se llama a HttpClient, fetch, endpoints o proveedores externos desde el formulario. No se comprueban cuentas, se crean tokens o contraseñas ni se guarda el correo en localStorage, sessionStorage, IndexedDB u otros mecanismos. El correo solo existe en el control de edición de la página; no se registra en consola. Al editarlo se retira el aviso anterior.

La recuperación real requerirá autenticación, backend, proveedor de correo y medidas de seguridad a definir en una etapa futura autorizada.

## Archivos creados

- front/src/app/features/public/password-recovery/password-recovery-page.ts
- front/src/app/features/public/password-recovery/password-recovery-page.html
- front/src/app/features/public/password-recovery/password-recovery-page.scss
- front/src/app/features/public/password-recovery/password-recovery-page.spec.ts
- docs/etapa-9b-recuperacion-contrasena.md

## Archivos modificados en 9B

- front/src/app/app.routes.ts: nueva ruta pública.
- front/src/app/features/public/login/login-page.html: enlace de recuperación.
- front/src/app/features/public/login/login-page.scss: ubicación y estados del enlace.

Los cambios de otras solicitudes que ya estaban pendientes se conservaron. No se modificaron Registro, landing, documentos legales, servicios, iconografía, layouts privados, Home, catálogo, mapa, colecciones ni backend durante esta etapa. No se instalaron dependencias ni se inició otra etapa.

## Validación

- npm.cmd --prefix front run build: compilación Angular de producción correcta.
- npm.cmd --prefix front test -- --watch=false: 42 archivos y 350 pruebas aprobadas, incluidas diez nuevas para recuperación.
- git diff --check: correcto.
- Pruebas nuevas: requerido, formatos inválidos, trim de espacios, conservación de mayúsculas, botón deshabilitado, validación por touched, foco en error, mensaje de disponibilidad, ausencia de solicitudes HTTP/fetch, ausencia de escrituras Storage y logs, doble envío local, limpieza del aviso al editar, enlace desde login, header/footer únicos, regreso al login con destino interno conservado y accesibilidad del salto de contenido.
- Las pruebas existentes de login demo/administrador, registro, confirmaciones legales, navegación pública y privada continúan pasando.
- Responsive revisado estáticamente: tarjeta de ancho máximo 600 px con padding adaptable; campo y botón de al menos 48 px; ajuste de texto y contenedores sin ancho mínimo que fuerce desbordamiento. Se conserva el header compacto y footer existente.
- Revisión visual real de 320 a 1440 px pendiente: la herramienta devolvió «The browser access host is unavailable». No se afirma una comprobación visual que no se pudo realizar.

## Limitaciones

Es únicamente una interfaz informativa de demostración: no recupera cuentas, no envía enlaces y no habilita el restablecimiento de contraseñas. No hay token, endpoint o servicio de correo configurado.
