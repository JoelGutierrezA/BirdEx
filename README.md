# BirdEx

BirdEx es una plataforma web colaborativa para descubrir, registrar y coleccionar
aves, inspirada en una Pokédex. Su enfoque inicial son las aves de Chile, con
posibilidad de expansión a otros países.

Esta etapa contiene únicamente la base técnica: una pantalla inicial “BirdEx” y
un endpoint de salud. Las funcionalidades de enciclopedia, mapas, avistamientos,
colecciones, perfiles y autenticación quedan para etapas posteriores.

## Tecnologías

- **Frontend:** Angular 22.2.6 (CLI 22.2.7), componentes standalone, TypeScript 6.0.3,
  SCSS y Angular Router.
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
No se requiere ningún archivo `.env`, credencial o servicio externo en esta etapa.

## Desarrollo local

En una terminal, desde la raíz:

```bash
npm start --prefix front
```

Angular estará disponible en **http://localhost:4200**.

En otra terminal:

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

## Alcance y despliegue futuro

No se incluyen bases de datos, Supabase, autenticación, mapas, Docker ni CI/CD.
Las aplicaciones se compilan y ejecutan de manera independiente. Se conserva la
posibilidad de servir los archivos estáticos de Angular y ejecutar NestJS con
Node.js en un hosting compatible, incluido cPanel si el proveedor admite la
versión requerida de Node. No se configura ni publica ningún hosting en esta etapa.

Los detalles técnicos de esta base están en [docs/README.md](docs/README.md).
