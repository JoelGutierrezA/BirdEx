# BirdEx — Etapa 9: inicio público y navegación

Implementada el 18 de noviembre de 2026. Sin commit ni push. Se conservaron los cambios pendientes anteriores del footer público (fondo, marcos sociales y enlace MiraiTech).

## Nueva experiencia pública

La ruta / muestra LandingPage, una presentación sin formulario de acceso. Está disponible para visitantes y sesiones demo activas, incluidas sesiones administrativas. Se retiró la redirección anterior de la raíz hacia login/Home/dashboard.

La landing contiene los cuatro bloques solicitados y una invitación final:

1. Hero «Descubre, explora y colecciona aves.» con descripción, foto local del chucao, «Comenzar a explorar» hacia /registro y «Ya tengo una cuenta» hacia /login.
2. «Conoce las aves que nos rodean», con fotografía del siete colores y explicación breve del catálogo en desarrollo, sin presentarlo como exhaustivo.
3. «Explora cada descubrimiento», con una composición estática que usa recursos oficiales existentes de mapa y avistamiento. No hay mapa MapLibre adicional, coordenadas ni cifras ficticias.
4. «Cada encuentro cuenta», sobre registro, colección y progreso personal.
5. «Tu próxima aventura comienza aquí», con «Crear mi cuenta» hacia /registro.

Se aclara que los datos personales son locales y los encuentros comunitarios son ficticios. No se crea un catálogo público, funcionalidades de cuentas reales ni nuevos mocks.

## Rutas

| Ruta | Resultado |
| --- | --- |
| / | Landing pública, sin guarda de sesión |
| /login | Login demo existente, con la guarda de invitados original |
| /registro | Registro demo existente, con la guarda de invitados original |
| /terminos-y-condiciones | Documento legal público existente |
| /politica-de-privacidad | Documento legal público existente |
| /home | Home privado existente, con sus guardas originales |

Las rutas administrativas, privadas y las funciones de los guards no cambiaron. Las pruebas que esperaban una redirección en / se actualizaron para comprobar la nueva landing y conservar las expectativas originales de /login, /perfil y acceso administrativo.

## Header compartido

PublicHeader pertenece a PublicLayout y se presenta una sola vez en las cinco páginas públicas. Incluye solo el logotipo oficial enlazado a / y los accesos «Iniciar sesión» y «Registrarse». Usa RouterLink, RouterLinkActive, aria-current y foco visible.

Las acciones conservan el returnTo interno validado mediante la función existente, de modo que el flujo de login/registro iniciado desde una página privada no pierde su destino. El logo permite volver a la landing sin introducir nuevos redireccionamientos.

En móvil el logo reduce su ancho y se ajustan espacios/tipografía, conservando ambos accesos a la derecha, sin hamburguesa ni opciones ocultas. Los enlaces mantienen al menos 44 px de altura. No se modifica la navegación privada.

## Recursos gráficos reutilizados

- assets/Logo BirdEx S.png: logotipo completo original, sin modificaciones.
- public/images/birds/chucao.jpg: 1280 × 854; foto de Haplochromis, «Scelorchilus rubecula.JPG», CC BY-SA 3.0, según PHOTOS existente.
- public/images/birds/siete-colores.jpg: 1280 × 960; foto de Netoguz8, «Sietecolores (Tachuris rubrigastra) Laguna Norte, Humedal Ojos de Mar.jpg», CC BY-SA 4.0, según PHOTOS existente.
- Iconos originales existentes de mapa, avistamiento, Mi BirdEx y catálogo para las composiciones estáticas de funciones.

Se inspeccionaron las dos fotografías locales antes de elegirlas. Se muestran como imágenes de contenido en columnas, no como fondos de pantalla completa de baja resolución. BirdImage conserva sus dimensiones, textos alternativos y fallback; PhotoCredit conserva autor, fuente y licencia de los metadatos existentes. El hero prioriza su imagen y la secundaria usa carga diferida. No se descargaron ni generaron archivos nuevos.

## Login, registro, documentos y footer

Los únicos cambios dentro de Login y Registro son la retirada de sus filas de logotipo redundantes; el logo ahora está en el header compartido. No se cambiaron TypeScript, formularios, validaciones, sesión demo, acceso administrativo, contraseñas, confirmaciones legales ni borrador de nombre/correo.

Los documentos legales y su contenido permanecen intactos, incluido su acceso previo de regreso al login. El footer público se conserva con su diseño y enlaces existentes. No se incorporó footer en las páginas individuales.

## Archivos creados

- front/src/app/features/public/landing/landing-page.ts
- front/src/app/features/public/landing/landing-page.html
- front/src/app/features/public/landing/landing-page.scss
- front/src/app/features/public/landing/landing-page.spec.ts
- front/src/app/layouts/public-layout/public-header/public-header.ts
- front/src/app/layouts/public-layout/public-header/public-header.html
- front/src/app/layouts/public-layout/public-header/public-header.scss
- docs/etapa-9-inicio-publico.md

## Archivos modificados en 9

- front/src/app/app.routes.ts: raíz pública sin redirección.
- front/src/app/layouts/public-layout/public-layout.ts: inserción del header compartido.
- front/src/app/features/public/login/login-page.html: retirada de logo interno duplicado.
- front/src/app/features/public/register/register-page.html: retirada de logo interno duplicado.
- front/src/app/shared/session/demo-session.guards.spec.ts: nueva expectativa de raíz y conservación del login de sesión activa.
- front/src/app/features/private/admin/admin.routes.spec.ts: solo expectativa de raíz pública; guardas y pantalla administrativa intactas.

Los archivos del footer ya estaban modificados por solicitudes anteriores; se preservaron sus cambios y no se rediseñaron en esta etapa.

## Validación

- npm.cmd --prefix front run build: producción correcta, sin advertencia final por presupuesto de estilos.
- npm.cmd --prefix front test -- --watch=false: 41 archivos, 340 pruebas aprobadas.
- Doce pruebas nuevas verifican header/footer únicos en las cinco páginas públicas, rutas y estado activo, acceso de sesiones observer/admin a la landing, CTA, regreso por el logo, conservación de returnTo, estructura de bloques, imágenes locales y atribuciones, carga eager/lazy, ausencia de formulario/mapa y salto de contenido.
- Las pruebas existentes mantienen correctos el login demo, registro, confirmaciones legales, regreso desde documentos, rutas privadas, navegación móvil y administración.
- git diff --check: correcto.
- Revisión estática responsive: hero y secciones en dos columnas con paso a una bajo 700 px; navegación pública compacta bajo 650/400 px; imágenes proporcionales; botones de al menos 44 px; ajuste de texto y contenedores con min-width:0. Se reutilizan variables, fuentes y paleta WildDex.
- La compilación y pruebas no reportaron errores finales. La consola de un navegador real no pudo comprobarse.

## Limitaciones

La revisión visual real de escritorio, tablet y móvil (320–1440 px) sigue pendiente: la herramienta de navegación devolvió «The browser access host is unavailable». No se afirma una validación visual no realizada; la inspección de los archivos fotográficos locales sí se completó.

Las funciones de registro y acceso continúan siendo demostrativas. Las guardas existentes pueden dirigir a una sesión activa a su área correspondiente al pulsar login/registro; la landing en / permanece accesible sin esa redirección.

No se modificaron backend, autenticación real, catálogo, Mi BirdEx, avistamientos, servicios comunitarios, Home privado, mapa principal, privacidad, sidebar o barra inferior. No hay dependencias nuevas ni inicio de otra etapa.
