# Etapa 6D: páginas públicas, privadas y registro

La separación organiza las vistas y la navegación frontend. No añade seguridad
real: autenticar usuarios y autorizar operaciones seguirá siendo responsabilidad
de una futura API. El acceso de demostración conserva sus modos y almacenamiento.

## Estructura aplicada

```text
front/src/app/
├── features/
│   ├── public/
│   │   ├── login/                 # LoginPage existente
│   │   ├── register/              # RegisterPage y sus pruebas
│   │   └── public.routes.spec.ts
│   └── private/
│       ├── home/
│       ├── profile/
│       ├── catalog/               # Páginas y componentes
│       ├── map/
│       ├── collection/
│       ├── sightings/
│       ├── settings/
│       └── admin/                 # Módulos administrativos existentes
├── layouts/
│   ├── public-layout/             # Marco público y footer único
│   ├── internal-layout/           # Sidebar, encabezado y barra móvil existentes
│   └── admin-layout/              # Sidebar y diálogo administrativo existentes
└── shared/
    ├── catalog/                   # Datos, modelos, servicios y almacenamiento
    ├── session/                   # Sesión demo y guards globales
    ├── pages/                     # Página 404 y página provisional
    ├── styles/_public-auth.scss   # Estilos compartidos de marca
    ├── models/                    # Geografía y fotografías
    ├── components/                # Footer, iconos, imágenes y créditos
    └── directives/
```

Los servicios de sesión siguen siendo globales y se ubican en `shared/session/`.
Los servicios y datos del catálogo se trasladan a `shared/catalog/` porque los
consumen tanto el login, con su imagen destacada reactiva, como las funcionalidades
internas. Sus componentes y páginas están en `features/private/catalog/`.
No hay copias paralelas de servicios, modelos ni datos.

El layout público contiene el footer compartido, retirado del template del login
para evitar duplicarlo. Cada página pública conserva su propio `main` y enlace
para saltar al contenido. Los layouts interno y administrativo mantienen su
estructura, estilo y comportamiento; solo se actualizan sus imports.

## Rutas y sesión

| Grupo                    | Rutas                                                                                                                                                                                                 |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Público                  | `/login`, `/registro`                                                                                                                                                                                 |
| Observador demo          | `/home`, `/perfil`, `/mi-birdex`, `/mapa`, `/aves`, `/aves/:id`, `/configuracion`                                                                                                                     |
| Avistamientos personales | `/avistamientos/nuevo`, `/mis-avistamientos`, `/mis-avistamientos/:id`, `/mis-avistamientos/:id/editar`                                                                                               |
| Administración demo      | `/admin`, `/admin/dashboard`, `/admin/aves`, `/admin/aves/nueva`, `/admin/aves/:id`, `/admin/aves/:id/editar`, `/admin/usuarios`, `/admin/usuarios/:id`, `/admin/avistamientos`, `/admin/ubicaciones` |

Se conservan las URLs anteriores. `/` lleva a login sin sesión, Home como
observador y dashboard como administrador. Las páginas públicas usan
`demoGuestOnly` en el layout: una sesión activa vuelve a su inicio, como ya hacía
el login. No hace falta sesión para abrir login o registro.

`requireDemoSession` y `requireAdminDemo` conservan la separación de modos. Un
destino interno válido se conserva en `returnTo` al pasar de login a registro y
volver; se rechazan URLs externas, rutas públicas y destinos no admitidos.
El botón demo del modo correspondiente recupera ese destino. El registro nunca
inicia una sesión ni cambia el estado demo.

## Registro provisional

`RegisterPage` usa Reactive Forms con estos campos:

| Campo              | Validación local                                      |
| ------------------ | ----------------------------------------------------- |
| Nombre de usuario  | Obligatorio, no solo espacios, máximo 80 caracteres   |
| Correo electrónico | Obligatorio, formato de correo, máximo 254 caracteres |
| Contraseña         | Obligatoria, mínimo ocho caracteres                   |
| Confirmación       | Obligatoria y coincidente con la contraseña           |

Ambos campos de contraseña tienen botones independientes para mostrar y ocultar,
con `type="button"`, nombre accesible, `aria-controls` y `aria-pressed`. Los inputs
usan etiquetas explícitas, tipos y atributos de autocompletado adecuados.

Los errores aparecen al salir de un campo o intentar enviar, se relacionan mediante
`aria-describedby` y marcan `aria-invalid`. Un intento inválido enfoca el primer
campo con error. Los botones y enlaces tienen objetivos táctiles de al menos 44 px
y mantienen los tokens globales de foco y contraste.

**Crear cuenta** solo valida localmente. Si los campos son válidos, muestra un
estado accesible y enfocado que aclara que las cuentas reales aún no están
disponibles y que no se creó una cuenta ni se inició sesión. Vacía ambos campos
de contraseña y vuelve a ocultarlos. Modificar el formulario retira ese aviso.
Al abandonar la página se vacían también los controles de contraseña en memoria.

No se utiliza un servicio de cuentas, HTTP, `localStorage`, `sessionStorage` ni
IndexedDB para el formulario. Nombre y correo permanecen únicamente en sus
controles durante la visita y se pierden al recargar o cambiar de página.
No se muestran mensajes de registro exitoso ni se crean usuarios ficticios.

El enlace **¿No tienes cuenta? Regístrate** abre `/registro` desde el login.
**¿Ya tienes cuenta? Inicia sesión** y **Explorar BirdEx en modo demo** regresan
al login, donde continúan disponibles ambos accesos de demostración.

## Inventario de cambios

Se trasladan **169 archivos existentes**, conservando nombres de archivo,
implementaciones y tests. Se ajustan los imports relativos y las cargas diferidas.

| Origen bajo `front/src/app/`                                 | Destino                        | Archivos |
| ------------------------------------------------------------ | ------------------------------ | -------- |
| `pages/login-page/`                                          | `features/public/login/`       | 3        |
| `pages/home-page/`                                           | `features/private/home/`       | 4        |
| `pages/profile-page/`                                        | `features/private/profile/`    | 3        |
| `features/catalog/components/` y `pages/`                    | `features/private/catalog/`    | 13       |
| `features/catalog/data/`, `models/`, `services/`, `storage/` | `shared/catalog/`              | 14       |
| `features/map/`                                              | `features/private/map/`        | 25       |
| `features/collection/`                                       | `features/private/collection/` | 23       |
| `features/sightings/`                                        | `features/private/sightings/`  | 40       |
| `features/settings/`                                         | `features/private/settings/`   | 11       |
| `features/admin/`, excepto `layout/`                         | `features/private/admin/`      | 23       |
| `features/admin/layout/`                                     | `layouts/admin-layout/`        | 4        |
| `features/session/`                                          | `shared/session/`              | 4        |
| `pages/not-found-page/` y `coming-soon-page/`                | `shared/pages/`                | 2        |

Se crean:

- `features/public/register/register-page.ts`, `.html`, `.scss` y `.spec.ts`.
- `features/public/public.routes.spec.ts`.
- `layouts/public-layout/public-layout.ts`.
- `shared/styles/_public-auth.scss`.
- Este documento.

Los cambios funcionales se limitan a `app.routes.ts`, los tres archivos trasladados
del login y los archivos nuevos. `app.spec.ts`, `app.routes.spec.ts`, los layouts
existentes y el resto de TypeScript trasladado ajustan imports. `src/styles.scss`
ajusta la ubicación de los estilos administrativos. El README y las guías técnicas
actualizan paths y enlazan la organización actual.

No se cambian la lógica de colecciones, mapa, avistamientos, preferencias o
administración; los valores de los mocks y los modelos de almacenamiento se
conservan. No hay migraciones ni cambios de claves o esquema de IndexedDB. Los
recursos oficiales, fotografías, fuentes, tokens, dependencias, backend y
configuraciones permanecen intactos.

## Verificaciones

Desde la raíz:

```bash
npm run build --prefix front
npm test --prefix front -- --watch=false
```

- Compilación de producción correcta y sin advertencias.
- **260 pruebas aprobadas en 31 archivos**, incluidas las 235 previas y 25 nuevas
  de formulario y rutas públicas. Cubren validación, confirmación reactiva,
  mostrar/ocultar, foco, ausencia de escrituras y HTTP, cierre de sesión,
  layouts y recuperación de destinos internos.
- Navegador Brave/Chromium contra el build de producción: login y registro en
  320, 375, 390, 430, 768, 1023, 1024 y 1440 px; los errores del registro también
  se comprueban en esos ocho anchos, sin desplazamiento horizontal.
- Acceso y separación de layouts en las 11 rutas del observador y nueve rutas
  administrativas probadas, más raíz y redirecciones por modo. Navegación normal
  con cinco botones y Home central conservados.
- Regresión administrativa completa: catálogo local, usuarios y revisiones mock,
  ubicaciones y mapa, fallos de almacenamiento e historial. Sus 72 combinaciones
  responsive siguen pasando tras los traslados.
- Registro sin llamadas de escritura a Storage o IndexedDB ni peticiones con
  nombre, correo o contraseña; sin navegación de envío ni sesión automática.
  Se comprueba vaciado de contraseñas y formulario vacío tras recargar.
- Comparación exacta de metadatos personales y SHA-256 de fotos de prueba en
  IndexedDB, incluidos datos ajenos, antes y después del registro y la navegación.
- Revisión de teclado y contraste en **17 vistas públicas**, con errores, aviso
  provisional y respaldo sin Google Fonts: etiquetas y descripciones, foco visible,
  salto al contenido y controles. Sin errores de consola.
- Revisión de imports, formato, diff y recursos originales; sin archivos temporales
  de navegador o compilación añadidos al repositorio.

Los guiones y capturas de estas comprobaciones se mantienen fuera del repositorio
en carpetas temporales, reutilizando las herramientas disponibles. No se añaden
dependencias de navegador al proyecto.

## Límites y pendientes

El formulario no permite registrarse realmente. Quedan pendientes el servicio de
cuentas, autenticación y autorización del backend, verificación de correo y
persistencia real. La longitud de contraseña indicada es una validación provisional
del formulario, no una política de seguridad de producción.

Los ensayos de navegador se realizaron en Brave/Chromium local; no incluyen
dispositivos físicos ni validación específica en Safari o Firefox, y no constituyen
una certificación completa de accesibilidad.

No se modifica NestJS ni se integran Supabase, bases de datos, funcionalidades
comunitarias o despliegues. No se realizan commit o push ni se inicia otra etapa.
