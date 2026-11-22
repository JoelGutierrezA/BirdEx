# BirdEx

BirdEx es una plataforma web colaborativa para descubrir, registrar y coleccionar
aves, inspirada en una Pokédex. Su enfoque inicial son las aves de Chile, con
posibilidad de expansión a otros países.

La etapa 6 organiza la aplicación con **acceso de demostración** y cinco secciones:
Home, Mi colección, Perfil, Mapas y Catálogo. En escritorio incluye un menú lateral
y en móvil una barra inferior. Home y el perfil «Explorador BirdEx» muestran los
datos reales de las colecciones y avistamientos locales. Se conservan las 12 aves,
el mapa, las fotografías y la identidad WildDex con Outfit + Inter.

La etapa 6C añade **Configuración**: una región predeterminada para el primer
acceso al mapa y una acción confirmada para eliminar los datos personales locales.
Se accede desde la parte inferior del sidebar o desde Mi Perfil en móvil, manteniendo
los cinco accesos y el Home circular de la barra inferior.

La etapa 6B incorpora un **panel administrativo demo independiente**: dashboard,
gestión local del catálogo, usuarios ficticios, revisión simulada de avistamientos
y consulta de las 29 ubicaciones. Los cambios del catálogo se reflejan también
en BirdEx y conservan las referencias históricas personales.

BirdEx admite **autenticación híbrida**: cuentas Supabase verificadas por NestJS,
observador demo y administrador demo. Los dos accesos sin credenciales utilizan
datos locales; las cinco secciones administrativas demo también funcionan en el
build de producción. El CRUD de cuentas reales exige un administrador auténtico.

El registro público permanece bloqueado hasta publicar documentos legales
definitivos, verificar SMTP y habilitar las altas en Supabase. Las colecciones,
avistamientos y fotos demo siguen perteneciendo al navegador y no se atribuyen a
cuentas reales. Configuración y validación: [acceso híbrido en Cloudflare](docs/acceso-demo-cloudflare.md)
y [preparación del registro real](docs/registro-real-preparado.md).

## Tecnologías

- **Frontend:** Angular 22.2.6 (CLI 22.2.7), componentes standalone, TypeScript 6.0.3,
  SCSS y Angular Router.
- **Mapa:** MapLibre GL JS 6.18.0 y mapas base OpenFreeMap Liberty.
- **Tipografía:** Outfit e Inter mediante Google Fonts, con fuentes de respaldo.
- **Backend:** NestJS 12.5.0 (CLI 12.0.13), TypeScript 6.0.3 y Express.
- **Pruebas:** Vitest en ambas aplicaciones y Supertest para las pruebas HTTP del backend.
- **Dependencias:** npm, con `package.json` y `package-lock.json` independientes.

## Estructura

```text
BirdEx/
├── front/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   │   ├── features/
│   │   │   │   ├── public/
│   │   │   │   │   ├── login/
│   │   │   │   │   └── register/
│   │   │   │   └── private/
│   │   │   │       ├── home/
│   │   │   │       ├── profile/
│   │   │   │       ├── catalog/   # Páginas y componentes del catálogo
│   │   │   │       ├── collection/
│   │   │   │       ├── map/
│   │   │   │       ├── sightings/
│   │   │   │       ├── settings/
│   │   │   │       └── admin/
│   │   │   ├── layouts/          # public-layout, internal-layout, admin-layout
│   │   │   └── shared/           # Catálogo central, sesión, modelos, componentes y estilos
│   │   ├── index.html
│   │   ├── main.ts
│   │   └── styles.scss
│   ├── angular.json
│   ├── package.json
│   ├── package-lock.json
│   └── tsconfig*.json
├── back/
│   ├── src/
│   │   ├── app.config.ts
│   │   ├── app.controller.ts
│   │   ├── app.controller.spec.ts
│   │   ├── app.module.ts
│   │   ├── app.service.ts
│   │   └── main.ts
│   ├── test/
│   ├── nest-cli.json
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig*.json
│   └── vitest.config*.ts
├── docs/
├── .gitignore
├── .nvmrc
└── README.md
```

Se utiliza únicamente el repositorio Git de la raíz. No hay repositorios ni
dependencias compartidas dentro de `front/` o `back/`.

## Requisitos

- Node.js **24.15.0 o posterior dentro de la rama 24.x**.
- npm **11 o posterior**.
- Git para clonar el repositorio.
- Navegador moderno con WebGL 2 para el mapa. La geolocalización necesita permiso
  y HTTPS o localhost. Sin soporte siguen disponibles el buscador y las fichas.
- Almacenamiento local permitido para guardar avistamientos; las fotografías
  requieren IndexedDB. Los registros sin fotografía no necesitan ese almacén de archivos.

La versión de Node utilizada para inicializar y validar el proyecto es **24.21.0**,
fijada en `.nvmrc`. Si utilizas nvm, ejecuta `nvm install` y `nvm use` desde la raíz.
No necesitas instalar Angular CLI ni Nest CLI de forma global.

## Instalar dependencias

Desde la raíz del repositorio:

```bash
npm ci --prefix front
npm ci --prefix back
```

Cada comando instala las versiones registradas en el lockfile de su aplicación.
No se requiere ningún archivo `.env`, credencial ni clave API. El fondo del mapa
necesita conexión a OpenFreeMap; las fuentes se solicitan a Google Fonts y tienen
alternativas del sistema si no están disponibles.

## Desarrollo local

En una terminal, desde la raíz:

```bash
npm start --prefix front
```

Angular estará disponible en **http://localhost:4200**. Abre `/login` y pulsa
**Entrar a BirdEx**; los campos de correo y contraseña son referencias
visuales deshabilitadas. Para salir utiliza la acción del menú lateral o del
encabezado móvil. El frontend no necesita iniciar el backend.

Para administrar, pulsa **Acceder como administrador** en `/login`.
Abre `/admin/dashboard` con un layout independiente. **Cerrar sesión** regresa
al login sin borrar datos; desde allí puedes elegir nuevamente el modo demo.

El enlace **¿No tienes cuenta? Regístrate** abre `/registro`. Allí puedes validar
nombre de usuario, correo y dos campos de contraseña; se requieren al menos ocho
caracteres y coincidencia entre las contraseñas. Al validar se informa que el
registro real sigue pendiente y se vacían ambas contraseñas. No se crea una cuenta
ni se entra automáticamente. **¿Ya tienes cuenta? Inicia sesión** regresa al login;
el acceso demo sigue disponible desde esa pantalla.

### Rutas del frontend

| Ruta | Contenido |
| --- | --- |
| `/` | Redirige a `/login`, `/home` o `/admin/dashboard` según el modo demo |
| `/login` | Acceso de observador o administrador; una sesión activa lleva a su inicio |
| `/registro` | Formulario público de registro provisional; una sesión activa lleva a su inicio |
| `/home` | Resumen personal, cuatro accesos rápidos y últimos avistamientos |
| `/perfil` | Explorador BirdEx, contadores y colecciones personales |
| `/configuracion` | Cuenta demo, región predeterminada e información y borrado de datos locales |
| `/aves` | Catálogo, búsqueda y filtros |
| `/aves/:id` | Ficha individual, por ejemplo `/aves/chucao` |
| `/mapa` | Mapa de Chile, búsqueda de lugares, filtros y ubicación opcional |
| `/mi-birdex` | Álbum personal, progreso y colecciones geográficas/personalizadas |
| `/avistamientos/nuevo` | Registro personal, con `?species=chucao` opcional |
| `/mis-avistamientos` | Historial, filtros y orden por fecha |
| `/mis-avistamientos/:id` | Detalle del encuentro |
| `/mis-avistamientos/:id/editar` | Edición del encuentro |
| Cualquier otra | Página no encontrada |

Las rutas de observador utilizan el layout interno y redirigen a `/login`
si la demo no está activa. Al entrar se recupera el destino interno solicitado,
incluidos filtros y parámetros. Los avistamientos mantienen accesos contextuales
desde Home, Mi colección y las fichas; no añaden opciones al menú principal.

Las rutas administrativas usan un layout propio con sidebar y menú lateral móvil,
sin la barra inferior de cinco botones:

| Ruta | Contenido |
| --- | --- |
| `/admin` | Redirige al dashboard |
| `/admin/dashboard` | Indicadores derivados de los servicios y accesos rápidos |
| `/admin/aves` | Listado, búsqueda, filtros y visibilidad |
| `/admin/aves/nueva` | Crear especie local |
| `/admin/aves/:id` | Detalle administrativo |
| `/admin/aves/:id/editar` | Editar manteniendo el identificador |
| `/admin/usuarios` | Usuarios ficticios |
| `/admin/usuarios/:id` | Detalle del usuario ficticio |
| `/admin/avistamientos` | Revisión simulada de registros administrativos |
| `/admin/ubicaciones` | Lugares, coordenadas, filtros y mapa |

Los guards separan modos de navegación: un observador que visita `/admin` vuelve
a Home y un administrador que visita contenido personal vuelve al dashboard.
Sin sesión, se conserva el destino interno para entrar en el modo correspondiente.
Login y Registro comparten `PublicLayout`, sin sidebar ni barra inferior. Pasar
entre ambas páginas conserva un `returnTo` interno válido. Los nombres público
y privado describen la organización del frontend; no representan permisos reales.

El estado demo usa únicamente `sessionStorage` (`birdex.demo-session.v1`). Se
conserva al recargar la pestaña y se elimina al salir; una pestaña nueva independiente
requiere entrar. Si el navegador bloquea ese almacén, la demo funciona en memoria
durante la navegación actual y lo informa. No se guardan credenciales ni cookies.
Este mecanismo no protege datos ni sustituye una autenticación de servidor.
La misma clave distingue `active` (observador, compatible con sesiones anteriores)
y `admin`. Los permisos reales deberán validarse en un futuro backend.

El catálogo administrativo guarda una capa independiente en
`localStorage` (`birdex.admin-catalog.v1`). Permite crear, editar y ocultar especies;
solo permite dar de baja especies creadas en la demo. Las 12 originales permanecen
en sus archivos intactos. Las bajas conservan una ficha histórica y reservan su ID
para mantener descubrimientos, listas, avistamientos y fotografías. El catálogo
público muestra las especies visibles; Mi BirdEx conserva también las retiradas
que ya tengan referencias personales. Si falla el guardado, el cambio no se aplica.
Los datos corruptos o bloqueados producen un aviso y permiten reintentar la lectura.

Los tres usuarios y cuatro avistamientos administrativos son ficticios. Cambiar
una revisión solo afecta a esos registros en memoria y se reinicia al recargar.
No se publican avistamientos personales ni se crean cuentas. Consulta
[docs/administracion.md](docs/administracion.md) para el inventario, persistencia,
integración, pruebas y limitaciones.
La separación de carpetas, los traslados y el registro provisional se detallan en
[docs/paginas-publicas-privadas.md](docs/paginas-publicas-privadas.md).

**Configuración** guarda la región elegida en una clave independiente:
`birdex.preferences.v1`. Solo se admiten las 16 regiones de Chile. Al visitar el
mapa por primera vez en la sesión de navegación, se usa esa referencia si no hay
una ubicación elegida ni una vista restaurada. Cambiar la preferencia no mueve
un mapa que ya estabas explorando; una recarga completa inicia un nuevo estado
del mapa. Sin preferencia se muestra Chile y no se solicita GPS automáticamente.

La eliminación de datos personales requiere confirmar un diálogo e informa el
resultado por almacén. Borra únicamente descubrimientos y listas, avistamientos
y el store de fotografías personales. Conserva preferencias, sesión demo,
catálogo, imágenes estáticas y datos ajenos. Si falla el historial se mantienen
sus fotos; si solo falla el borrado de fotos se informa de limpieza pendiente y
se puede reintentar. Consulta [docs/configuracion.md](docs/configuracion.md).

La búsqueda admite nombre común o científico, tildes y mayúsculas. Los filtros
por región, hábitat y familia se combinan y se conservan en la URL al visitar una
ficha y volver. Ejemplo:
`/aves?q=colores&region=CL-RM&habitat=humedales&family=Tyrannidae`.

El mapa ofrece 29 lugares de referencia: las 16 regiones y ejemplos de ciudades,
parques, humedales y reservas. Los filtros por especie y hábitat consultan el mismo
catálogo. Al abrir una ficha desde el mapa y volver, la selección, los filtros y
la cámara se conservan en memoria; una recarga completa reinicia ese estado.
**Mi ubicación** solicita permiso únicamente al pulsarlo. Las coordenadas no se
guardan ni se envían al backend; al salir de la pantalla se descarta la posición
precisa y puede conservarse una región de referencia. Las especies mostradas son
potenciales según asociaciones regionales, no avistamientos confirmados.

Las regiones asociadas son **demostrativas**, no una distribución exhaustiva.
Las fotografías son recursos locales de Wikimedia Commons, con autor y licencia
visibles; consulta [sus atribuciones](docs/fotografias.md). No se muestran estados
de conservación sin una fuente específica. La selección actual los omite.

En **Mi BirdEx** puedes marcar y desmarcar especies sin fotografía ni ubicación,
filtrar por estado y crear, editar o eliminar listas. Una especie descubierta
actualiza todas las colecciones que la incluyen, sin duplicar el descubrimiento.
Eliminar una lista requiere confirmación y conserva el progreso general. Las
fichas permiten la misma acción y el catálogo refleja el estado.

La persistencia usa `localStorage` (`birdex.collections.v1`), validando los datos
recuperados y mostrando un aviso si no se puede guardar. Solo se almacenan IDs de
especies y metadatos de listas; no hay avistamientos, fotos nuevas ni coordenadas.
No hay sincronización entre dispositivos y borrar los datos del sitio elimina
el progreso. Los porcentajes se limitan al catálogo demostrativo. Consulta
[docs/colecciones.md](docs/colecciones.md) para arquitectura y limitaciones.

Los **avistamientos** se registran desde Mi BirdEx, las fichas o la página de
registro. La fecha propone el día actual y no admite fechas futuras. La fotografía
acepta JPG, PNG o WebP hasta 8 MiB y se guarda en IndexedDB; los metadatos usan una
clave independiente de `localStorage`. La ubicación puede obtenerse con permiso,
elegirse en el mapa, escribirse manualmente o dejarse vacía, en cualquier país.

Cada especie con avistamientos cuenta una sola vez como descubierta. Al eliminar
el último, se conserva su descubrimiento manual previo o se permite decidir si
mantenerla descubierta. Las colecciones existentes conservan su formato y sus datos.
Los registros no se publican ni se suben al backend. Consulta
[docs/avistamientos.md](docs/avistamientos.md) para almacenamiento, recuperación,
comportamiento de mapas y limitaciones del navegador.

Para trabajar también con el backend, en otra terminal:

```bash
npm run start:dev --prefix back
```

NestJS escuchará en **http://localhost:3000**, con el prefijo `/api`.
El backend permite CORS desde `http://localhost:4200` y `http://127.0.0.1:4200`.
Esta configuración se encuentra en `back/src/app.config.ts`.

Para comprobar el estado del servicio:

```bash
curl http://localhost:3000/api/health
```

Respuesta esperada: HTTP `200` con el cuerpo:

```json
{"status":"ok"}
```

El endpoint comprueba que la API responde; no verifica bases de datos ni servicios
externos. El puerto del backend puede cambiarse mediante la variable de proceso
`PORT`, por ejemplo `PORT=3001 npm run start:dev --prefix back`.
No se cargan archivos `.env` automáticamente.

## Compilación y pruebas

Desde la raíz:

```bash
npm run build --prefix front
npm run build --prefix back
npm test --prefix front -- --watch=false
npm test --prefix back
npm run test:e2e --prefix back
```

La compilación genera el frontend en `front/dist/birdex/browser/` y el backend en
`back/dist/`. Las pruebas HTTP verifican la respuesta de salud y los orígenes CORS
permitidos. Las pruebas de Angular se ejecutan con jsdom, sin requerir un navegador.
Cubren el servicio de catálogo, normalización y combinación de filtros, enlaces
directos, navegación a fichas y regreso, especies inexistentes, páginas
provisionales y recuperación ante fotografías no disponibles. También cubren
búsqueda de lugares, geometrías regionales, geolocalización y sus errores,
filtros del mapa y conservación del estado al navegar. Los resultados de la
etapa 3 y las comprobaciones en navegador se detallan en [docs/mapa.md](docs/mapa.md).
Las pruebas de colecciones verifican progreso único, listas personalizadas,
almacenamiento válido/inválido/no disponible y sincronización visual con las fichas.
Las pruebas de avistamientos incluyen fechas, coordenadas, fotografías, operaciones
compensatorias entre almacenes, contadores y conservación de colecciones anteriores.
Las pruebas de la etapa 6 verifican sesión, redirecciones, destinos internos,
cinco secciones activas, resúmenes reales y navegación accesible sin recargas.
Consulta [docs/acceso-demo.md](docs/acceso-demo.md) para arquitectura, inventario
de archivos y resultados de las verificaciones en navegador.
Las pruebas administrativas cubren CRUD, identificadores estables, visibilidad,
bajas históricas, persistencia, fallos de almacenamiento, conflictos de edición,
revisión simulada, separación de modos y redirecciones. Sus comprobaciones de
integridad y responsive se describen en [docs/administracion.md](docs/administracion.md).

## Alcance y despliegue futuro

No se incluyen bases de datos de servidor, Supabase, autenticación, Docker ni CI/CD.
Las aplicaciones se compilan y ejecutan de manera independiente. Se conserva la
posibilidad de servir los archivos estáticos de Angular y ejecutar NestJS con
Node.js en un hosting compatible, incluido cPanel si el proveedor admite la
versión requerida de Node. No se configura ni publica ningún hosting en esta etapa.

Los detalles de arquitectura y limitaciones están en [docs/README.md](docs/README.md)
y [docs/catalogo.md](docs/catalogo.md). La implementación geográfica, condiciones
del proveedor, fuentes y limitaciones están en [docs/mapa.md](docs/mapa.md); los
tokens de color y tipografía, en [docs/identidad-visual.md](docs/identidad-visual.md).
El álbum y su persistencia provisional están en [docs/colecciones.md](docs/colecciones.md).
El historial personal y sus archivos locales están en [docs/avistamientos.md](docs/avistamientos.md).
La sesión y la estructura interna están en [docs/acceso-demo.md](docs/acceso-demo.md).
Las preferencias y la eliminación confirmada están en [docs/configuracion.md](docs/configuracion.md).
El panel administrativo demo está en [docs/administracion.md](docs/administracion.md).
La organización pública/privada y Registro están en [docs/paginas-publicas-privadas.md](docs/paginas-publicas-privadas.md).
