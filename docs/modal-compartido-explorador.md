# Modal compartido de avistamientos

Ajuste del 16 de noviembre de 2026. Se conservaron los cambios pendientes del Home. Sin commit ni push.

## Implementación

El modal del Home ya estaba extraído como CommunitySightingDetail. El explorador reutiliza exactamente ese componente, sin otra implementación de presentación ni reglas de privacidad.

CommunitySightingCard incorpora la opción detailAvailable (false por defecto) y emite el botón que inició la apertura. El explorador la habilita y pasa al modal el registro público correspondiente y el elemento al que devolver el foco. El modal no ofrece otro botón «Ver detalle» dentro de sí mismo; las fichas de especie y las demás tarjetas mantienen su comportamiento.

El estado de apertura es independiente de búsqueda, especie, región, fechas, orden y página. Abrir/cerrar no cambia ninguno de ellos, no recarga el listado ni modifica su paginación de diez registros. El registro del modal se resuelve desde los DTO públicos vigentes; si pierde autorización o desaparece, el modal se retira automáticamente.

Se mantienen imagen/referencia y atribución, nombres común/científico, observador, fecha, ubicación pública, comentario compartido e identificadores e iniciales ya disponibles. «Ubicación protegida» y la identificación de coordenadas aproximadas siguen siendo las del componente compartido. No se consultan datos privados ni coordenadas originales.

Se conserva el diálogo nativo con showModal, Escape, cierre visible, foco inicial, ciclo de Tab y retorno del foco. Se añadió inert a las ramas del fondo mientras está abierto, retirándolo al cerrar y preservando los atributos inert que existieran previamente. Esto se aplica al mismo modal en Home y explorador. El ancho adaptable y altura máxima con desplazamiento permanecen sin rediseño.

## Archivos modificados por este ajuste

- front/src/app/features/private/community/components/community-sighting-card/community-sighting-card.ts
- front/src/app/features/private/community/components/community-sighting-card/community-sighting-card.html
- front/src/app/features/private/community/components/community-sighting-card/community-sighting-card.scss
- front/src/app/features/private/community/components/community-sighting-detail/community-sighting-detail.ts
- front/src/app/features/private/community/pages/community-explorer-page/community-explorer-page.ts
- front/src/app/features/private/community/pages/community-explorer-page/community-explorer-page.html
- front/src/app/features/private/community/pages/community-explorer-page/community-explorer-page.spec.ts
- docs/modal-compartido-explorador.md (nuevo informe).

## Verificación

- Compilación Angular de producción: correcta.
- Suite completa: 39 archivos, 322 pruebas aprobadas.
- Tres nuevas pruebas del explorador verifican datos del registro elegido, ubicaciones protegidas, ausencia de coordenadas originales, cierre/Escape, foco inicial y restaurado, bloqueo/restauración del fondo, revocación de acceso, navegación a especies/perfiles y conservación de filtros, orden y página 2 de 3 con diez resultados por página.
- Las pruebas existentes del Home continúan verificando apertura y cierre del mismo modal, selección independiente, accesibilidad y campos públicos.
- git diff --check: correcto.

La revisión visual en móvil y escritorio queda pendiente: la herramienta devolvió «The browser access host is unavailable». Se conservaron y revisaron estáticamente los estilos responsive existentes; no se afirma una revisión visual real.

No se modificaron mapas, catálogo, colecciones, servicios, privacidad, datos mock, backend o navegación. Sin nuevas dependencias ni inicio de Etapa 8.
