# BirdEx

BirdEx es una plataforma web colaborativa para descubrir, registrar y coleccionar
aves, inspirada en una Pokédex. Su enfoque inicial son las aves de Chile, con
posibilidad de expansión a otros países.

La etapa 4 incorpora **Mi BirdEx**: un álbum personal para marcar especies como
descubiertas y crear colecciones personalizadas, con progreso de Chile y sus 16
regiones. Se reutilizan el catálogo de 12 aves, sus fichas y fotografías, y el mapa
interactivo existente. La interfaz utiliza WildDex con Outfit e Inter. El backend
conserva su endpoint de salud; avistamientos, perfiles y autenticación quedan para
etapas posteriores. El progreso personal se guarda solo en el navegador actual.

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
│   │   │   ├── features/catalog/  # Modelos, datos, consultas, tarjetas y páginas
│   │   │   ├── features/collection/ # Álbum, listas, progreso y almacenamiento local
│   │   │   ├── features/map/      # Mapa, ubicaciones, filtros y geolocalización
│   │   │   ├── pages/             # Portada y páginas provisionales
│   │   │   └── shared/            # Geografía, imágenes e iconos reutilizables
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

Angular estará disponible en **http://localhost:4200**.
El catálogo, el mapa y el álbum funcionan de manera independiente: no necesitan iniciar el backend.

### Rutas del frontend

| Ruta | Contenido |
| --- | --- |
| `/` | Portada con tres accesos |
| `/aves` | Catálogo, búsqueda y filtros |
| `/aves/:id` | Ficha individual, por ejemplo `/aves/chucao` |
| `/mapa` | Mapa de Chile, búsqueda de lugares, filtros y ubicación opcional |
| `/mi-birdex` | Álbum personal, progreso y colecciones geográficas/personalizadas |
| Cualquier otra | Página no encontrada |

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

## Alcance y despliegue futuro

No se incluyen bases de datos, Supabase, autenticación, Docker ni CI/CD.
Las aplicaciones se compilan y ejecutan de manera independiente. Se conserva la
posibilidad de servir los archivos estáticos de Angular y ejecutar NestJS con
Node.js en un hosting compatible, incluido cPanel si el proveedor admite la
versión requerida de Node. No se configura ni publica ningún hosting en esta etapa.

Los detalles de arquitectura y limitaciones están en [docs/README.md](docs/README.md)
y [docs/catalogo.md](docs/catalogo.md). La implementación geográfica, condiciones
del proveedor, fuentes y limitaciones están en [docs/mapa.md](docs/mapa.md); los
tokens de color y tipografía, en [docs/identidad-visual.md](docs/identidad-visual.md).
El álbum y su persistencia provisional están en [docs/colecciones.md](docs/colecciones.md).
