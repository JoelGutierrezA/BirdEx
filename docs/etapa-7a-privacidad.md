# Etapa 7A — Privacidad local

Implementada el 16 de noviembre de 2026. No se publica información, no hay sincronización ni cambios de backend, administración, catálogo, mapa personal o colecciones. Sin dependencias nuevas, commit ni push.

## Preferencias y reglas

- Perfil privado por defecto; control público/privado en Configuración y estado con acceso directo desde Mi Perfil.
- Avistamientos privados por defecto; controles de creación y edición para visibilidad individual y ubicación pública aproximada u oculta.
- Un avistamiento público requiere coordenadas válidas. Especie y fecha siguen siendo obligatorias; fotografía opcional. Se puede guardar privado sin ubicación.
- Cambiar el perfil no modifica los avistamientos ni publica listas personales.
- canAppearInCommunity exige perfil público, registro público con identificador y revisión válidos, especie conocida, fecha válida y coordenadas válidas. SightingsService.communityCandidates consulta solo registros existentes y especies actualmente visibles.
- communityRepresentation devuelve únicamente identificador, especie, fecha y ubicación aproximada u oculta. Excluye nombre del lugar, comentarios, fotos y coordenadas originales. La ubicación aproximada representa una celda de 0,1 grados; no ofrece precisión métrica uniforme.
- Todas las especies reciben la misma aproximación conservadora. Para nidos o especies sensibles se ofrece ubicación oculta. No hay clasificación automática de sensibilidad ni exposición exacta.

## Compatibilidad y almacenamiento

Se conservan las claves y adaptadores actuales (localStorage e IndexedDB), versión 1. La carga transforma avistamientos sin visibility o con el antiguo valor personal a private sin reescribir automáticamente el almacenamiento. Las preferencias antiguas sin profileVisibility se leen como privadas. Fotos y coordenadas originales se conservan.

La validación recupera registros completos de snapshots dañados y conserva el aviso y bloqueo de escritura existentes hasta recuperación explícita. No reinicia almacenamiento. Los errores de cuota, acceso, conflictos y fotos mantienen el manejo transaccional previo. Las preferencias se aplican en memoria si falla la escritura y muestran que no persistirán.

## Validación

- npm.cmd run build: correcto, compilación de producción.
- npm.cmd test -- --watch=false: 32 archivos, 273 pruebas correctas.
- Pruebas nuevas: elegibilidad, coordenadas límite, representación segura, ocultación, migración, defaults, preferencias persistidas, fallos de almacenamiento, edición pública/privada preservando fotos/coordenadas y cambios reactivos del perfil sin alterar registros o colecciones.
- Interacción DOM: selección privada inicial, rechazo público sin ubicación, foco del error, guardado privado sin coordenadas y feedback de configuración.
- Revisión estática: controles nativos etiquetados, fieldset/legend, mensajes con role status/alert, aria-describedby y estados expresados mediante texto; se mantienen breakpoints y anchos fluidos existentes.
- Revisión visual de escritorio/móvil pendiente: el host del navegador de automatización no estaba disponible.
- Entorno de validación: Node 26.13.0, npm 11.20.0; el repositorio declara Node ^24.15.0 y npm >=11. Las verificaciones anteriores pasaron con la versión instalada.

## Archivos

Creados:

- front/src/app/features/private/sightings/models/sighting-privacy.spec.ts
- front/src/app/features/private/sightings/models/sighting-privacy.ts
- docs/etapa-7a-privacidad.md (este informe).

Modificados:

- front/src/app/features/private/home/home-page.spec.ts
- front/src/app/features/private/profile/profile-page.html
- front/src/app/features/private/profile/profile-page.ts
- front/src/app/features/private/settings/models/preferences.ts
- front/src/app/features/private/settings/pages/settings-page/settings-page.html
- front/src/app/features/private/settings/pages/settings-page/settings-page.spec.ts
- front/src/app/features/private/settings/pages/settings-page/settings-page.ts
- front/src/app/features/private/settings/services/preferences.service.spec.ts
- front/src/app/features/private/settings/services/preferences.service.ts
- front/src/app/features/private/settings/storage/local-preferences-storage.ts
- front/src/app/features/private/sightings/components/delete-sighting/delete-unknown.spec.ts
- front/src/app/features/private/sightings/components/sighting-form/sighting-form.html
- front/src/app/features/private/sightings/components/sighting-form/sighting-form.scss
- front/src/app/features/private/sightings/components/sighting-form/sighting-form.ts
- front/src/app/features/private/sightings/models/sighting-validation.spec.ts
- front/src/app/features/private/sightings/models/sighting-validation.ts
- front/src/app/features/private/sightings/models/sighting.ts
- front/src/app/features/private/sightings/pages/sighting-detail-page/sighting-detail-page.html
- front/src/app/features/private/sightings/pages/sightings-interaction.spec.ts
- front/src/app/features/private/sightings/services/sightings.service.spec.ts
- front/src/app/features/private/sightings/services/sightings.service.ts
- front/src/app/features/private/sightings/storage/local-sighting-metadata.ts
- front/src/app/features/private/sightings/storage/local-sighting-repository.spec.ts
- front/src/app/features/private/sightings/storage/local-sighting-repository.ts

## Pendiente por alcance

No hay publicación real, perfiles consultables, Home comunitario, autenticación real ni envío de coordenadas. La clasificación de especies sensibles y las políticas de publicación definitivas quedan pendientes. No se inició la etapa 7B ni 7C.
