# Etapa 6: acceso demo y estructura interna

Esta guía describe la incorporación inicial del acceso demo. Los paths se han
actualizado tras la etapa 6D; para el registro provisional y la separación actual
de layouts consulta [paginas-publicas-privadas.md](paginas-publicas-privadas.md).
El modo administrador añadido posteriormente se documenta en
[administracion.md](administracion.md).

## Alcance

BirdEx tiene una pantalla pública de bienvenida y cinco secciones internas:
Home, Mi colección, Perfil, Mapas y Catálogo. La navegación frontend comprueba un
indicador de demostración; no identifica usuarios ni protege información.
No se implementan autenticación, registro, perfiles públicos ni servicios sociales.
El backend, las dependencias, los datos mock y los proveedores siguen sin cambios.

## Sesión y rutas

`DemoSessionService` expone señales de estado y disponibilidad del almacenamiento,
además de `start()` y `end()`. Solo lee y escribe `birdex.demo-session.v1` en
`sessionStorage`, con el valor `active`. Recargar conserva la demo en esa pestaña;
salir elimina únicamente esa clave. Una pestaña abierta de forma independiente no
hereda la sesión. Los navegadores pueden copiar `sessionStorage` al duplicar una
pestaña o abrirla desde otra con `opener`; no representa aislamiento de cuentas.

Si el almacén no está disponible o no permite escribir, se usa el estado en memoria
y aparece un aviso en el acceso. Una recarga puede requerir entrar de nuevo.
No se usan contraseñas, JWT, cookies ni peticiones de credenciales.

Los guards y el layout consumen el contrato `SessionAccess` mediante el token
`SESSION_ACCESS`. Una implementación futura puede sustituir este acceso sin
reconstruir las pantallas de catálogo, mapa, colecciones o avistamientos.
El login público es la única pantalla que inicia específicamente la demo.

| Ruta | Sin demo | Con demo |
| --- | --- | --- |
| `/` | `/login` | `/home` |
| `/login` | Bienvenida pública | `/home` |
| `/home` | Login con destino pendiente | Home interno |
| `/mi-birdex` | Login con destino pendiente | Álbum y colecciones existentes |
| `/perfil` | Login con destino pendiente | Perfil local de demostración |
| `/mapa` | Login con destino pendiente | Mapa existente |
| `/aves`, `/aves/:id` | Login con destino pendiente | Catálogo y ficha existentes |
| `/avistamientos/nuevo` | Login con destino pendiente | Formulario existente |
| `/mis-avistamientos` | Login con destino pendiente | Historial existente |
| `/mis-avistamientos/:id` | Login con destino pendiente | Detalle existente |
| `/mis-avistamientos/:id/editar` | Login con destino pendiente | Edición existente |
| Otra | Login | Página no encontrada interna |

`requireDemoSession` se aplica al layout y a la activación de sus hijos.
`demoGuestOnly` redirige los accesos a login cuando la demo ya está activa.
`returnTo` conserva los destinos internos conocidos, consultas y fragmentos.
Una lista de rutas admitidas rechaza destinos externos, outlets auxiliares y
parámetros de matriz; un destino inválido lleva a `/home`.
Entrar y salir reemplazan la entrada actual del historial.

## Presentación y navegación

- Login reutiliza el logotipo oficial y la foto acreditada del cóndor del catálogo.
  Los dos campos visuales permanecen deshabilitados y no se leen ni guardan.
  Solo el botón «Entrar a BirdEx (demo)» realiza el acceso; registro es una referencia futura.
- `InternalLayout` contiene sidebar, encabezado, contenido, footer y barra inferior.
  La presentación de los cinco enlaces es compartida y declara `aria-current="page"`.
- Desde 1024 px se muestra un sidebar de 244 px con salida al pie. En móvil hay
  logo y salida en el encabezado, más cinco enlaces fijos abajo. Se reutilizan
  los cinco PNG de secciones proporcionados en assets, incluidos Home y Mi Perfil.
- Las rutas de avistamientos activan Mi colección; las fichas activan Catálogo.
  No se incorporan opciones principales adicionales.
- El viewport admite áreas seguras. La barra reserva espacio inferior y el
  documento ajusta el desplazamiento para evitar que oculte controles o formularios.
  El contenido del mapa queda bajo el nivel de la barra fija.
- «Saltar al contenido» mueve el foco al `main` y lo desplaza sin recargar ni
  resolver el fragmento contra el `base href` de Angular. Los enlaces y botones
  conservan los estilos globales de foco visible.
- El footer compartido conserva el icono de BirdEx y los iconos IG/Facebook
  del diseño previo, sin inventar enlaces a perfiles sociales.

## Home y perfil

Home obtiene las especies descubiertas, pendientes y el porcentaje desde
`CollectionService`. El número de registros y los últimos tres encuentros por
fecha de observación vienen de `SightingsService`. Se reutilizan el resumen,
las tarjetas, los avisos de almacenamiento y el diálogo de eliminación existentes.
Si no hay encuentros se muestra una invitación a registrar el primero.

Los cuatro accesos rápidos llevan al mapa, catálogo, registro y Mi BirdEx.
El resumen existente acepta opcionalmente el contador de avistamientos para Home;
las pantallas anteriores conservan su presentación y lógica.

Perfil usa el nombre fijo «Explorador BirdEx» y un avatar provisional con el icono
proporcionado. Muestra los contadores reales y las colecciones personalizadas con
enlaces a cada lista. Omite la fecha de incorporación porque no existe un dato
fiable. El álbum público es únicamente un apartado «Próximamente».

## Conservación de datos

| Datos | Almacén | Efecto al salir de la demo |
| --- | --- | --- |
| Sesión demo | `sessionStorage`, `birdex.demo-session.v1` | Se elimina su indicador |
| Descubrimientos y listas | `localStorage`, `birdex.collections.v1` | Ninguno |
| Avistamientos y operaciones pendientes | `localStorage`, `birdex.sightings.v1` | Ninguno |
| Fotografías | IndexedDB `birdex-sightings-photos`, store `photos` | Ninguno |

No hay migraciones ni cambios de formato. El acceso demo no lee ni limpia los
almacenes personales. La unión entre descubrimientos y registros sigue siendo la
del servicio existente. Borrar los datos del sitio elimina esos datos locales;
no hay copia de servidor ni sincronización entre dispositivos.

## Archivos

Todos los paths siguientes son relativos a `front/src/`, salvo la documentación.

Nuevos:

- `app/shared/session/demo-session.service.ts`, `demo-session.service.spec.ts`,
  `demo-session.guards.ts` y `demo-session.guards.spec.ts`.
- `app/layouts/internal-layout/internal-layout.ts`, `.html` y `.scss`;
  `navigation-context.ts`; y los componentes `sidebar/sidebar.ts`,
  `internal-header/internal-header.ts`, `bottom-navigation/bottom-navigation.ts`
  y `navigation-links/navigation-links.ts` dentro del mismo directorio.
- `app/features/public/login/login-page.ts`, `.html` y `.scss`.
- `app/features/private/profile/profile-page.ts`, `.html` y `.scss`.
- `app/features/private/home/home-page.spec.ts`.
- `app/shared/components/brand-footer/brand-footer.ts`, `.html` y `.scss`.
- `app/shared/directives/skip-to-content.ts`.
- `docs/acceso-demo.md` en la raíz del repositorio.

Modificados:

- `app/app.ts`, `.html` y `.scss`: raíz reducida al outlet de rutas.
- `app/app.routes.ts`, `app/app.routes.spec.ts` y `app/app.spec.ts`:
  estructura pública/interna y pruebas de acceso, menús y salto de teclado.
- `app/features/private/home/home-page.ts`, `.html` y `.scss`: nuevo Home personal.
- `app/features/private/collection/components/collection-summary/collection-summary.ts`,
  `.html` y `.scss`: contador opcional para Home, sin cambios de cálculo.
- `app/features/private/collection/pages/collection-page/collection-page.spec.ts`,
  `app/features/private/map/pages/map-page/map-page.spec.ts` y
  `app/features/private/sightings/pages/sightings-interaction.spec.ts`: fixtures con demo
  activa para conservar los recorridos de negocio existentes.
- `app/shared/components/icon/icon.ts`: icono de salida.
- `index.html`: viewport con áreas seguras; `styles.scss`: salto al contenido y
  espacio de desplazamiento móvil, sin alterar tokens, fuentes o paleta.
- `README.md` y `docs/README.md` en la raíz: ejecución, rutas y alcance actualizado.

Los assets nuevos `Icono Home.png` e `Icono Mi Perfil.png`, y la actualización
independiente de `Icono BirdEx.png`, fueron aportados por el usuario. Se utilizan
sin recrear ni modificar sus archivos. El logo aprobado se conserva.

## Validaciones

Verificado el 15 de noviembre de 2026 con Node.js 24.21.0, Angular 22.2.6 y
Brave/Chromium nativo sobre la compilación de producción servida localmente.

| Validación | Resultado |
| --- | --- |
| `npm run build --prefix front` | Correcto, sin avisos de presupuesto |
| `npm test --prefix front -- --watch=false` | 152 pruebas, 23 archivos, todas correctas |
| `npm test --prefix back` | 1 prueba correcta; backend sin modificaciones |
| `npm run test:e2e --prefix back` | 4 pruebas HTTP correctas, salud y CORS |
| Prettier sobre los archivos frontend nuevos/modificados | Correcto |
| `git diff --check` | Correcto |

Las pruebas nuevas cubren el indicador de sesión, recarga, almacenamiento bloqueado
o sin cuota, conservación de otras claves, guards de entrada/salida, diez rutas
internas sin demo, destinos directos con filtros, menús activos, resúmenes reales,
estados vacíos y salto de teclado sin navegación. Las pruebas de pantallas existentes
se ejecutan con una sesión demo activa suministrada por sus fixtures.

Comprobaciones en navegador:

- Acceso, salida y recarga; `/` según estado; `/login` con demo activa; las diez
  rutas internas como invitado; destino solicitado con consultas; rechazo de un
  destino externo y sesión independiente en una pestaña nueva.
- Colección, lista personalizada y avistamiento previos al acceso conservados.
  Comparación exacta de los JSON y de las fotografías (SHA-256, tamaño, tipo e ID)
  antes y después de salir, recargar y volver a entrar: idénticos.
- Contadores de Home y perfil calculados desde los mismos servicios. Catálogo con
  filtros combinados, ficha y vuelta conservando la consulta.
- Creación con fotografía real, visualización, edición y eliminación del nuevo
  encuentro, conservando íntegro el registro y la foto previos.
- Mapa con búsqueda de Batuco, filtros, ficha y regreso conservando selección;
  sin solicitud automática de GPS y una solicitud explícita correcta al pulsar
  «Mi ubicación», con una posición de prueba otorgada por el navegador.
- 70 combinaciones de diez rutas internas y siete anchos: 320, 390, 768, 901,
  1023, 1024 y 1440 px. Otras siete comprobaciones del login. Sin desbordamiento;
  cinco enlaces y una sección activa en cada menú visible.
- A 320 × 640, el botón de guardar y el control de zoom quedan accesibles sobre
  la barra inferior al desplazarse. El diálogo de eliminación cabe en pantalla.
- Auditoría de contraste en 24 vistas, con 2670 comprobaciones de texto:
  mínimo 4.73:1 para texto normal y 5.49:1 para texto grande. 24 comprobaciones de
  controles con mínimo 4.80:1, y 28 comprobaciones de foco visible por teclado.
  Salto al contenido y fuentes de respaldo correctos.
- Dos escenarios adicionales: `sessionStorage` bloqueado y escritura sin cuota.
  La navegación en memoria y la salida funcionan; recargar solicita entrar de
  nuevo y los datos personales permanecen intactos.
- Cero errores de consola en los recorridos verificados y ninguna petición de
  credenciales. Revisión visual del login, Home y perfil en escritorio y móvil.

Comparación SHA-256 del código con la captura previa: 17 archivos del backend,
4 archivos de datos del catálogo, 20 archivos de ejecución del mapa, 33 de
avistamientos y 7 de servicios/modelos de colección permanecen idénticos.
El logo aprobado y los tokens de color/tipografía también permanecen idénticos.
Los manifiestos, lockfiles y configuración Angular no tienen cambios.

Los scripts, capturas y datos de prueba del navegador se generaron fuera del
repositorio, en una carpeta temporal. No se incluyeron datos de prueba, secretos
ni archivos generados entre los cambios de Git. Se verificó Brave/Chromium;
no se probaron Safari, Firefox ni dispositivos físicos con notch.

## Límites

La restricción de rutas es únicamente visual y se puede eludir desde el navegador.
Los datos no pertenecen a una cuenta real. Registro, álbum público y autenticación
de servidor siguen pendientes para etapas futuras. El mapa requiere sus permisos,
WebGL y conexión al proveedor existente. No se modifica NestJS, se instala ninguna
dependencia ni se configura despliegue. No se realiza commit ni push.
