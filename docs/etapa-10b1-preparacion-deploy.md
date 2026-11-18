# Etapa 10B.1 — Preparación del despliegue

Fecha: 18 de noviembre de 2026. **Preparado y probado localmente; no desplegado.**

## 1. Alcance y decisiones vigentes

Se leyó la auditoría [10A](etapa-10a-arquitectura-datos.md) antes de implementar. Se preparan Angular para Cloudflare Pages y Nest para Render. No se crean cuentas/proyectos externos, se publican servicios, contratan planes, conectan bases de datos, implementan Auth ni sustituyen mocks. No hay entidades de dominio ni migraciones nuevas. No se modifican archivos .env existentes ni datos del navegador.

Arquitectura aprobada: Pages → Angular; Angular → Nest en Render; futuro Supabase Auth + PostgreSQL/PostGIS + Storage; TypeORM sujeto a compatibilidad.

Decisión posterior a 10A que prevalece sobre su recomendación de revisión previa: **publicación inmediata de registros elegibles y moderación posterior**. La futura consulta pública no exigirá aprobación administrativa previa. Una retirada posterior excluirá el registro. No se implementa ese flujo ahora ni se cambia la comunidad demo. Se mantienen perfiles y avistamientos privados por defecto y coordenadas públicas únicamente aproximadas u ocultas. Revisión automatizada de fotografías es una posibilidad futura, no una dependencia actual.

## 2. Auditoría de configuración

| Elemento revisado | Hallazgo / ajuste |
| --- | --- |
| front/package.json y lockfile | Angular 22.2.6, CLI 22.2.7, TS 6.0.3, Vitest 5.1.0 fijados por lock; scripts de configuración pública/verificación añadidos, sin nuevas dependencias |
| front/angular.json | Builder application, producción predeterminada, sin SSR; conserva assets, presupuestos y optimización existentes; se añade fileReplacement de entorno |
| front/src/environments | No existía mecanismo de entorno; ahora entorno local y productivo con configuración pública generada |
| app.config.ts / rutas | HttpClient y Router existentes conservados; rutas públicas/internas y mocks intactos |
| Sesión demo | No es autenticación. Administrador demo bloqueado en producción, conservado en desarrollo |
| back/package.json y lockfile | Nest 12.5.0, CLI 12.0.13, TS 6.0.3, Vitest 4.1.12; start:prod existente ejecuta node dist/main.js |
| back/tsconfig*.json | NodeNext/ESM, decoradores; build rootDir=src produce dist/main.js, no dist/src/main.js |
| main.ts / app.module.ts | Sin módulos persistentes; escucha explícita 0.0.0.0 y PORT validado; AppModule no cambia |
| CORS | Antes solo constantes locales; ahora lista exacta por variable y validación al arrancar |
| .gitignore | Ya excluía .env/.env.*, claves y builds; conserva excepción .env.example y añade configuración pública generada y caché local .wrangler |
| Despliegue previo | No se encontraron configuraciones de Render/Pages que hubiera que eliminar; se añade un único render.yaml |
| Node | .nvmrc raíz ya indicaba 24.21.0; se añaden .node-version en las dos raíces de servicio |

No se reemplazan fotos, iconos, logo, tipografías o GeoJSON. No cambian contratos de servicios, datos personales, mapas ni diseño WildDex. El único cambio visible condicionado a entorno es ocultar el acceso administrativo demo en producción.

## 3. Cloudflare Pages

Configuración futura del panel (sin crear el proyecto todavía):

| Campo | Valor |
| --- | --- |
| Root directory | front |
| Instalación reproducible | npm ci --no-audit --no-fund |
| Build command | npm ci --no-audit --no-fund && npm run build && npm run verify:build |
| Build output directory, relativo a front | **dist/birdex/browser** |
| Node | **24.21.0**, mediante .node-version y NODE_VERSION si se configura en el panel |
| Publicación | Directorio que contiene index.html, no dist/birdex ni todo el monorepo |

La ruta de salida se comprobó ejecutando el build y examinando sus archivos; no se dedujo solo del nombre de proyecto. El CLI informa dist/birdex como raíz, dentro de la cual existe browser/index.html.

Pages puede realizar instalación automática durante su preparación: mantener lockfile y Node fijados; el npm ci explícito del comando asegura instalación reproducible aunque esa preparación varíe. No usar npm install como sustituto del lockfile.

### SPA y rutas

Se conserva `<base href="/">`. No se añade `_redirects` ni un 404.html raíz: Pages tiene fallback SPA implícito cuando no existe ese 404. Los recursos existentes se sirven como archivos y las rutas de aplicación llegan al Router. No se añade una regla general que reescriba archivos existentes a index.html. [Comportamiento oficial de Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/).

Las pruebas de Router cubren entrada directa a /, /login, /registro, /recuperar-contrasena, /terminos-y-condiciones, /politica-de-privacidad, /home, /aves, /mapa y /mi-birdex. Las cuatro últimas conservan redirección al login para invitados; servir index.html no debe saltarse los guards. Tras entrada demo de observador se mantienen las rutas internas existentes.

Antes de publicar debe repetirse la recarga directa en el dominio real, incluidos navegación hacia atrás, rutas con query y retorno del login. La simulación local no certifica CDN, TLS, dominio o caché de Cloudflare reales.

Se ejecutó **Wrangler 4.164.0 en modo Pages local**, sin login ni publicación: `wrangler pages dev front/dist/birdex/browser --ip 127.0.0.1 --port 4173 --show-interactive-dev-session=false --log-level error` desde la raíz. Las diez rutas devolvieron el HTML Angular con HTTP 200. Se verificaron 26 respuestas de imágenes/GeoJSON/CSS/worker contra los archivos compilados, sin reescritura a HTML. El Router se verifica separadamente con sus pruebas; la comprobación HTTP no sustituye renderizado visual en navegador. Se detuvo el emulador al finalizar. La herramienta fue temporal, sin añadirla a dependencias de front/back.

### Recursos

`npm run verify:build` compara byte a byte los 25 archivos public/assets aplicables con el build: 12 fotos locales, logo, iconos oficiales y GeoJSON/licencia; compara también el worker MapLibre con node_modules. Omite .gitkeep/.DS_Store, que no son recursos de producto. Comprueba index, base, referencias HTML, CSS y ausencia de 404.html raíz.

Worker: assets/maplibre/maplibre-gl-worker.mjs. Fuentes Outfit/Inter siguen enlazadas a Google Fonts; se preservan los estilos de respaldo, no se convierten en archivos locales. Google Fonts y mapas base OpenFreeMap necesitan red; su disponibilidad externa no queda garantizada por el build.

## 4. Entornos públicos Angular

`src/environments/environment.ts`: desarrollo, API local http://localhost:3000/api, Supabase vacío y administrador demo local habilitado.

`environment.production.ts`: configuración pública generada al build, production=true y **adminDemoEnabled=false fijo**, fuera de los valores configurables. El token APP_ENVIRONMENT permite consumir/testear la configuración sin añadir clientes HTTP/Auth nuevos.

`npm run config:public` ejecuta Node con --env-file-if-exists=.env. Lee variables de proceso y, opcionalmente, .env local; las variables de plataforma prevalecen. Solo serializa una lista permitida a public-config.generated.ts, ignorado por Git. No copia process.env completo. Los scripts build/start/watch/test preparan ese archivo; usar los comandos npm documentados, no ng build directo en checkout limpio.

| Variable | Actualidad y validación |
| --- | --- |
| API_BASE_URL | URL pública del backend con prefijo /api; opcional/vacía mientras no haya integración. Si existe en build productivo, HTTPS, sin credenciales/query/fragmento |
| SUPABASE_URL | URL HTTPS del proyecto sin path/query/credenciales; vacía si no está configurado |
| SUPABASE_PUBLISHABLE_KEY | Solo formato sb_publishable_; no service-role, sb_secret_ ni JWT legacy. Debe acompañar SUPABASE_URL |
| APP_MODE | demo por defecto; real produce error de configuración porque aún no existe adaptador real |

Todas estas variables son **públicas**. Nunca DATABASE_URL, MIGRATION_DATABASE_URL, clave privada de Auth o service-role en Pages/Angular. La validación de formato no sustituye comprobar que la clave pertenece al proyecto correcto. Los valores vacíos permiten compilar la demo desconectada; no certifican una integración.

Definirlas en Pages antes del build; un cambio requiere recompilar. No hay configuración remota en runtime ni cliente Supabase Auth. Producción y previews pueden tener diferentes valores en el panel con el mismo build productivo; un futuro staging usará esa misma política sin admin demo, sin configuración redundante adicional.

El acceso administrativo se oculta en login, se bloquea en el guard y se rechaza en DemoSessionService, incluyendo un valor admin ya almacenado. Ninguna variable habilita admin en producción. Las pruebas verifican defensa aun si el flag de admin es true junto a production=true. No se toca almacenamiento personal; la sesión local conserva su clave/esquema.

## 5. Render

Blueprint preparado en [render.yaml](../render.yaml):

- Un Web Service node, rootDir back, **plan free** explícito; sin bases, discos o servicios pagos.
- buildCommand: `npm ci --no-audit --no-fund && npm run build`.
- startCommand: `npm run start:prod`, que usa `node dist/main.js`; entrada verificada por compilación y arranque real local.
- healthCheckPath: `/api/health`.
- NODE_VERSION=24.21.0, NODE_ENV=production; Render proporciona PORT, no se fija artificialmente en el Blueprint.
- CORS_ORIGINS debe introducirse por el propietario (sync:false), sin dominio ficticio.
- autoDeployTrigger="off"; no migración, hook de release ni comando de publicación. Importar/aplicar un Blueprint sí crearía infraestructura y requiere una acción posterior del propietario; no se ha ejecutado.

La estructura se contrasta con la [referencia Blueprint](https://render.com/docs/blueprint-spec). El panel puede configurarse con los mismos valores si no se usa Blueprint. Elegir región próxima a la futura BD antes de crear el servicio.

`readServerConfig` valida NODE_ENV, PORT entero 1–65535 y CORS. Nest escucha en 0.0.0.0. Un fallo de arranque termina con código distinto de cero y mensaje genérico sin volcar configuración/stack. Respuestas HTTP conservan el manejo estándar de Nest; no hay filtro que exponga errores internos al cliente.

### Salud y readiness

GET /api/health devuelve exclusivamente `{ "status": "ok" }`. Se probó también desde dist/main.js en NODE_ENV=production y puerto local específico. Es liveness del proceso: **no comprueba PostgreSQL, Auth o Storage**.

Readiness pendiente para una etapa con dependencias reales: endpoint separado con timeouts y estado agregado mínimo, sin URL/credenciales/detalles de conexión en respuesta. No implementado ni configurado como health check ahora.

## 6. Variables backend y CORS

`back/.env.example` es documentación sin secretos; no carga automáticamente .env ni modifica uno existente. Render inyecta variables de proceso. Para probar un .env local elegido expresamente, tras compilar: `node --env-file=.env dist/main.js`. Desarrollo habitual `npm run start:dev` sigue usando defaults/variables de shell.

| Variable | Consumida ahora | Regla |
| --- | --- | --- |
| NODE_ENV | Sí | development/test/production; local predeterminado development |
| PORT | Sí | 3000 local por defecto; Render inyecta el suyo |
| CORS_ORIGINS | Sí | Lista exacta separada por comas; sin wildcard, path, query, credenciales o barra final |
| DATABASE_URL | No, futura | Rol mínimo runtime; jamás rol maestro de migración |
| DB_POOL_MAX | No, futura | Ejemplo 5, ajustar a cuota y réplicas; hoy no hay pool |
| AUTH_ISSUER, AUTH_AUDIENCE, JWKS_URL | No, futuras | Validación JWT asimétrica cuando exista Auth |
| SUPABASE_URL | No, futura | Proyecto real pendiente |
| MIGRATION_DATABASE_URL | No, futura | Credencial distinta solo release/CI; no runtime |
| STORAGE_BUCKET_ORIGINALS/DERIVATIVES | No, ejemplos comentados | Storage aún no integrado |
| SUPABASE_SERVICE_ROLE_KEY | No, ejemplo comentado | Solo servidor y operación justificada futura; no requerido para arrancar |

Sin CORS_ORIGINS en desarrollo/test, se conservan http://localhost:4200 y http://127.0.0.1:4200. Con variable explícita se usa exactamente esa lista. Producción exige una lista no vacía y únicamente HTTPS; no hereda localhost ni acepta cualquier preview. Falta/valor inválido impide arrancar, sin mostrar el valor recibido.

Cuando exista Pages, añadir su **origen real exacto** y luego el dominio personalizado, separados por coma. No incluir ruta /login o /api. No inventar URLs antes de obtenerlas. Para un frontend local contra Render productivo utilizar un backend local o un entorno de prueba expresamente configurado; producción exige HTTPS.

No se habilitan cookies/credentials en CORS, porque no se implementa Auth. CORS no impide clientes no navegador ni sustituye autorización. Orígenes no permitidos reciben respuesta sin Access-Control-Allow-Origin; health sigue accesible para el monitor. Preflight y coincidencia exacta están probados.

## 7. Compatibilidad PostgreSQL/TypeORM

No se añaden dependencias de BD a front/back, ni DataSource runtime, entidades o migraciones. Se verificaron metadatos del registro npm y una prueba aislada en tmp/typeorm-compat (ignorado, fuera de aplicaciones).

| Componente probado | Versión |
| --- | --- |
| Node | 24.21.0 |
| TypeScript | 6.0.3 (misma versión que lockfiles) |
| @nestjs/common y core | 12.5.0 (mismo backend) |
| @nestjs/typeorm | 12.0.3 |
| TypeORM | 1.1.3 |
| pg | 8.23.1 |
| reflect-metadata | 0.2.2 |

El registro declara @nestjs/typeorm compatible con Nest 12 y TypeORM ^0.3.0 o ^1.0.0-dev. TypeORM 1.1.3 admite Node >=24.11.0 en la rama actual; pg admite Node >=16. La prueba compila TS con NodeNext, ESM y metadata/decoradores, crea contexto Nest con TypeOrmModule y obtiene DataSource/PostgresDriver. Usa manualInitialization=true, entities=[], synchronize=false y migrationsRun=false; comprueba isInitialized=false. **No llama initialize, no emite SQL ni abre una conexión**.

Resultado: compatibilidad básica de compilación/carga/DI comprobada, candidata **1.1.3 + @nestjs/typeorm 12.0.3 + pg 8.23.1**. No demuestra consultas, PostGIS, migraciones, RLS o TLS reales. Repetir prueba con versiones fijadas antes de incorporar dependencias a back. Puede reproducirse en un directorio temporal independiente instalando exactamente esas versiones y ejecutando tsc seguido del JS ESM; no trasladar el fixture como módulo de dominio.

Fuentes: [Nest y TypeORM](https://docs.nestjs.com/techniques/database), [opciones DataSource](https://typeorm.io/docs/data-source/data-source-options/), [driver PostgreSQL](https://typeorm.io/docs/drivers/postgres/). Los metadatos se consultaron mediante npm view, no se dedujo compatibilidad de la coincidencia de números mayores.

### Conexión futura a Supabase

- Directa si la red admite su direccionamiento; Supavisor **Session Mode** como alternativa IPv4 para Nest persistente. Obtener URL real del panel, no construir hostname/contraseña por aproximación.
- TLS con validación de certificado y CA apropiada; no rejectUnauthorized:false. La prueba aislada solo valida que se acepta la opción, no realiza handshake.
- Pool pequeño con límites/timeouts, liberación de conexiones y cálculo por todas las réplicas. No heredar identidad RLS entre sesiones del pool.
- Rol runtime con mínimo privilegio, sin BYPASSRLS y distinto del propietario; migraciones con otro rol/URL. No usar contraseña maestra como credencial normal.
- Modo transacción requiere validación específica de prepared statements/contexto transaccional; no sustituir Session Mode automáticamente.
- synchronize y migrationsRun siempre false; migraciones futuras versionadas/revisadas, tarea de release única, respaldo previo y bloqueo/coordinación. Render Free no ofrece preDeployCommand pago: prever CI o ejecución controlada posterior, nunca arrancar migrando.

Ver [conexiones oficiales de Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres). Crear proyecto, habilitar PostGIS, roles, RLS y secretos queda pendiente de otra subetapa autorizada.

## 8. Seguridad y límites de publicación

Los guards siguen siendo demo, no una frontera de seguridad. Aunque admin queda bloqueado en el build productivo, sus módulos/assets pueden estar presentes en el bundle. No hay datos administrativos reales, credenciales o endpoints de dominio que proteger todavía. **No habilitar administración pública real** hasta JWT/RBAC y autorización por objeto de servidor; no publicar datos privados reales confiando en un guard Angular.

El observador demo sigue habilitado para mantener funcionalidades actuales. APP_MODE=real falla en vez de simular autenticación. Mocks, registro y recuperación continúan siendo demostrativos. No afirmar que una URL de entorno conecta Auth/BD por sí sola.

Se revisan exclusiones de .env/claves/config generada y diff sin secretos. No se leen/imprimen credenciales locales. HTTPS lo terminarán los proveedores; TLS público, CSP, dominios, redirects Auth y autorización reales siguen pendientes de validación externa.

### Servicios gratuitos

Límites consultados en fuentes oficiales; sujetos a cambio:

- Pages Free: 500 builds/mes, uno simultáneo y 20 minutos por build. [Límites Pages](https://developers.cloudflare.com/pages/platform/limits/).
- Render Free: pausa tras 15 minutos sin tráfico, arranque frío y 750 horas/mes por workspace; disco efímero. No guardar fotos, tareas o sesiones en filesystem ni mantener procesos de limpieza como única garantía. [Render Free](https://render.com/docs/free).
- Supabase Free: 500 MB de BD y 1 GB de archivos, cuotas Auth/egress y pausa por inactividad. Revisar consumo antes de activar fotos. [Plan Supabase](https://supabase.com/pricing).
- Respaldos de BD no incluyen objetos Storage; planificar copia separada, cifrada y restauración probada. No asumir backups automáticos suficientes en Free. [Backups](https://supabase.com/docs/guides/platform/backups).
- SMTP Auth predeterminado es de prueba, con destinatarios/cuotas restringidos; correo productivo requiere configuración posterior. [SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

No se contrata nada; el Blueprint solo define free. Un piloto gratuito no equivale a servicio productivo con SLA.

## 9. Validaciones realizadas

Comandos desde cada raíz de aplicación, con Node 24.21.0 y npm 11.20.0; en Windows se invoca npm.cmd o el CLI npm mediante el ejecutable Node seleccionado.

| Comprobación | Resultado |
| --- | --- |
| npm ci --no-audit --no-fund en front/back | Correcto con lockfiles existentes; sin cambios de dependencias/locks |
| front: npm run build | Correcto; dist/birdex/browser/index.html; initial aproximadamente 362 kB, sin error de presupuestos |
| back: npm run build | Correcto; dist/main.js ESM |
| front: npm test -- --watch=false | **43 archivos, 362 pruebas aprobadas** |
| front: npm run test:config | **3 pruebas aprobadas**: lista pública, valores HTTPS, rechazo de modo real/claves privadas |
| back: npm test | **2 archivos, 15 pruebas aprobadas** |
| back: npm run test:e2e | **1 archivo, 6 pruebas aprobadas**: health, CORS local, ajeno, preflight y lista configurada |
| back: npm run lint | Correcto: oxlint con comprobación de tipos |
| npm run verify:build | Correcto: 25 recursos idénticos, 12 fotos, logo/iconos, GeoJSON, CSS, fuentes externas y worker |
| Pages local, Wrangler 4.164.0 | Diez rutas directas y 26 recursos HTTP correctos; sin publicación ni recursos reescritos a HTML |
| Arranque local del JS Nest compilado | Correcto con NODE_ENV=production, PORT de prueba, health y CORS exacto; proceso detenido después |
| Prueba aislada TypeORM | Compilación y contexto Nest correctos, sin conexión/entidades/migraciones |
| Variables e ignorados | Ejemplos sin secretos; config generada y .env fuera de Git; sin credenciales productivas incorporadas |
| git diff --check | Sin errores de whitespace |

La máquina tenía Node 26 global: se obtuvo Node 24 temporal para las validaciones, sin cambiar instalación global o engines del proyecto. Los primeros intentos encontraron restricciones de acceso al caché npm; se repitió la instalación con acceso autorizado y Node 24 explícito. npm informó scripts opcionales sin aprobación, sin impedir compilación/pruebas. No se aprobaron nuevos scripts ni alteraron lockfiles.

## 10. Estado y pasos manuales pendientes

| Nivel | Estado |
| --- | --- |
| Configuración preparada | Entornos, ejemplos, Node, CORS, Blueprint y documentación |
| Probada localmente | Instalaciones, builds, suites, recursos, Router, emulador Pages, proceso Nest y compatibilidad ORM sin BD |
| Pendiente de servicios reales | Dominios, TLS público, CORS definitivo, Supabase/Auth/Storage/DB, permisos, correo y respaldo |
| Desplegada y verificada públicamente | **Ninguna**; no se realizó despliegue |

Acciones posteriores del propietario, cuando autorice publicación:

1. Elegir repositorio/rama y crear Pages usando root front, Node y comandos anteriores. Revisar que se publique browser/index.html y que admin demo esté bloqueado.
2. Registrar el origen HTTPS real de Pages; crear servicio Render gratuito mediante Blueprint o panel, completar CORS_ORIGINS y revisar región. Importar Blueprint no es solo una validación: crea servicio; no se ha hecho en esta tarea.
3. Obtener URL real de Render y fijar API_BASE_URL con /api en Pages; recompilar. Aún no hay consumo de API de dominio ni Auth por configurar solo esa variable.
4. Comprobar health por HTTPS, CORS permitido/denegado, rutas directas y recursos en los dominios reales; repetir si se añade dominio personalizado.
5. Antes de cuentas reales, completar la siguiente subetapa de Supabase, permisos, privacidad, correo y respaldo; conectar secretos únicamente en su servicio correspondiente.

No commit ni push; no se inicia la siguiente subetapa.
