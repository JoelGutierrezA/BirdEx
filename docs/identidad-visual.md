# Identidad visual WildDex

## Ubicación y uso

La paleta vive en `front/src/styles/_tokens.scss`. El archivo global
`front/src/styles.scss` la incorpora una sola vez con `@use './styles/tokens'`.
Los componentes consumen CSS Custom Properties y no repiten colores
hexadecimales. La etapa 3 añade tokens tipográficos globales para Outfit e Inter,
conservando la paleta, los espacios y la distribución de las pantallas existentes.

```scss
.action {
  color: var(--color-text-on-primary);
  background: var(--color-primary);
}
```

Los colores base oficiales permanecen exactamente así:

| Token | Valor |
| --- | --- |
| `--color-primary` | `#006D77` |
| `--color-secondary` | `#20B8B0` |
| `--color-nature` | `#70B62B` |
| `--color-exploration` | `#FFB703` |
| `--color-map` | `#219EBC` |
| `--color-deep-blue` | `#083D4B` |
| `--color-background` | `#F8FAF9` |
| `--color-surface` | `#FFFFFF` |
| `--color-border` | `#DFE8E6` |
| `--color-text` | `#172D33` |
| `--color-text-muted` | `#64777B` |

## Roles y variantes

| Token | Referencia o aplicación |
| --- | --- |
| `--color-success` | Verde naturaleza; acentos positivos acompañados por texto |
| `--color-warning` | Amarillo exploración |
| `--color-info` | Azul mapa |
| `--color-focus` | Azul profundo para el indicador de teclado |
| `--color-text-on-primary` | Superficie blanca sobre petróleo |
| `--color-primary-hover`, `--color-primary-soft` | Hover de botones y fondos claros de secciones |
| `--color-secondary-strong`, `--color-secondary-soft` | Interacciones secundarias y hover legible |
| `--color-success-text`, `--color-success-soft` | Etiquetas de hábitat y acceso destacado |
| `--color-warning-soft` | Acentos amarillos discretos con texto azul profundo |
| `--color-info-text`, `--color-info-soft` | Regiones, iconos geográficos y notas de distribución |
| `--color-text-secondary` | Texto secundario accesible en superficies claras |
| `--color-control-border` | Delimitación de inputs y selects |
| `--color-photo-caption-background`, `--color-photo-caption-muted` | Pie sobre fotografía con fondo opaco y texto claro |

Las variantes se derivan mediante `color-mix(in srgb, ...)` de los valores
oficiales. La paleta original no se altera. El gris oficial sobre el fondo
oficial alcanza aproximadamente **4,485:1**, por lo que no basta para texto
normal. `--color-text-secondary` mezcla 88 % de ese gris con 12 % del texto
principal y mantiene contraste en los fondos claros utilizados.

El turquesa, el verde naturaleza y el amarillo no se utilizan con texto blanco.
Los acentos claros se combinan con texto oscuro o se derivan variantes más
oscuras para contenido e interacciones. El blanco sobre el petróleo principal
alcanza aproximadamente **6,08:1**.

Los bordes suaves oficiales se reservan para separadores y tarjetas que ya
identifican sus enlaces mediante texto e iconos. Los controles de entrada usan
`--color-control-border`, con contraste superior a 3:1 por dentro y por fuera.

El foco utiliza contorno azul profundo de 3 px y una segunda línea blanca. En
las tarjetas el contorno se dibuja hacia dentro para evitar que `overflow:
hidden` lo recorte. La navegación activa conserva subrayado y mayor peso de
fuente; las etiquetas incluyen texto. Los estados no dependen solo del color.
Las etiquetas sobre fotografías son opacas para que su contraste no dependa
del contenido de la imagen.

## Preparación para futuros temas

Las variables base, semánticas y derivadas están agrupadas en un único `:root`.
Las derivadas referencian otras variables en tiempo de ejecución, de modo que
un tema futuro pueda redefinirlas sin modificar cada componente. No se incluye
tema oscuro, selector, persistencia ni detección del sistema. Los contrastes se
deberán volver a validar al incorporar otro tema.

## Sistema tipográfico — Etapa 3

`_tokens.scss` centraliza familias, pesos, tamaños y alturas de línea. Los estilos
globales aplican Outfit a títulos y subtítulos e Inter a lectura, navegación y
controles. Los componentes mantienen solo los ajustes propios de su contexto.

| Uso | Fuente y peso | Escritorio | Móvil |
| --- | --- | --- | --- |
| H1 | Outfit 700 | 40 px | 32 px |
| H2 | Outfit 600 | 30 px | 24 px |
| H3 | Outfit 600 | 22 px | 20 px |
| Subtítulos | Outfit 500 | 18 px | 18 px |
| Párrafos | Inter 400 | 16 px | 16 px |
| Secundarios | Inter 400 | 14 px | 14 px |
| Botones | Inter 600 | 15 px | 15 px |
| Navegación | Inter 500 | 15 px | 15 px |
| Etiquetas | Inter 500 | 13 px | 13 px |

Se incluyen Inter 400/500/600, Inter 400 italic para nombres científicos y Outfit
500/600/700 mediante Google Fonts con `display=swap`. Las alternativas son
`'Segoe UI', system-ui, sans-serif`. La compilación no descarga ni incrusta esas
fuentes: el navegador puede usar el respaldo si Google Fonts no responde.

La altura de línea es 1,7 en lectura, 1,2 en encabezados y 1,5 en controles y
contenido compacto. El panel del mapa utiliza títulos de tarjeta de 20 px y los
encabezados de filtros conservan un tamaño adecuado a su espacio. El texto
secundario sigue usando la variante accesible existente, sin cambiar el gris oficial.

La carga real de los siete estilos de fuente, los tamaños H1 en móvil/escritorio
y el funcionamiento al bloquear Google Fonts se comprobaron en navegador el
15 de noviembre de 2026. El recorrido de 35 combinaciones entre 320 y 1440 px
no presentó desbordamientos ni errores de consola. Más resultados en [mapa.md](mapa.md).

## Validación

Se verificaron los criterios de contraste de
[texto WCAG 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html),
[componentes e iconos WCAG 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
y [foco visible WCAG 2.4.7](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html).

Comprobaciones realizadas el 14 de noviembre de 2026:

- Angular compila sin errores SCSS ni advertencias de presupuesto.
- Las 28 pruebas existentes de frontend pasan; también pasan las 5 del backend.
- Colores oficiales contrastados con los valores computados del navegador.
- 2079 comprobaciones de texto, incluidas variantes hover, estados vacíos y placeholder.
- Contraste mínimo observado: **4,73:1** en texto normal y **5,49:1** en texto grande.
- 36 comprobaciones de controles; mínimo de bordes: **4,80:1**.
- Iconos informativos e interactivos comprobados por encima de 3:1.
- Foco revisado en botón principal, enlace sobre fotografía, búsqueda y tarjeta.
- Portada, catálogo, ficha, pantallas provisionales y páginas no encontradas
  revisadas a 1440, 1024, 768, 390 y 320 px: 35 combinaciones sin desbordamiento.
- Búsqueda y filtros combinados, navegación y regreso a catálogo conservan su funcionamiento.
- Sin errores de consola en el recorrido del navegador.

Las comprobaciones usan luminancia relativa sRGB sobre colores computados sin
redondear antes de comparar los umbrales. Las cifras de esta documentación se
presentan con dos decimales. Esta validación se refiere a los contrastes y a los
estados visuales revisados, no a una auditoría completa de todos los criterios WCAG.

## Archivos de la aplicación inicial de la paleta

Nuevos:

- `front/src/styles/_tokens.scss`.
- `docs/identidad-visual.md`.

Modificados:

- `front/src/styles.scss`.
- `front/src/app/app.scss`.
- `front/src/app/features/private/home/home-page.scss`.
- `front/src/app/features/private/catalog/components/bird-card/bird-card.scss`.
- `front/src/app/features/private/catalog/components/catalog-filters/catalog-filters.scss`.
- `front/src/app/features/private/catalog/pages/catalog-page/catalog-page.scss`.
- `front/src/app/features/private/catalog/pages/bird-detail-page/bird-detail-page.scss`.
- `front/src/app/shared/components/bird-image/bird-image.ts` (solo estilos).
- `front/src/app/shared/components/photo-credit/photo-credit.ts` (solo estilos).

La aplicación inicial de la paleta no modificó HTML, rutas, lógica TypeScript,
modelos, mocks, dependencias, backend, logotipo ni configuración Git o de despliegue.
Los cambios posteriores de la etapa 3 se describen en [mapa.md](mapa.md).

## Integración posterior del logo proporcionado

Se incorporan los recursos originales de `front/src/assets/`: `Logo BirdEx S.png`
en el encabezado, e `Icono BirdEx.png` en el pie de página y como favicon. Angular copia
esta carpeta a `assets/` al compilar. Los PNG conservan sus archivos, colores y
transparencia originales; el tamaño visible del logo se adapta mediante CSS,
manteniendo su proporción y texto alternativo. La navegación a inicio se conserva.
Si Angular ya estaba iniciado antes de modificar `angular.json`, es necesario
reiniciar `ng serve` para que reconozca la nueva carpeta de recursos.

Debajo del icono del footer se muestran Instagram y Facebook con el color
principal y bordes de la interfaz. Se reutiliza el componente de iconos SVG.
Las URL de los perfiles están pendientes: por ahora son elementos visuales con
etiquetas accesibles, sin enlaces externos configurados.

## Navegación responsive

Hasta 768 px, el encabezado mantiene el logo a la izquierda y muestra un botón
de menú a la derecha. El desplegable utiliza los mismos enlaces y los tokens
WildDex, con indicador de página activa y foco visible. En escritorio los
enlaces siguen visibles en una fila.

El botón expone `aria-expanded` y `aria-controls`. El menú se cierra al elegir un
enlace, navegar, pulsar Escape, interactuar fuera o cambiar el tamaño de ventana.
Escape devuelve el foco al botón; el desplegable cerrado queda fuera del recorrido
de teclado en móvil. Se conserva la semántica nativa de botón, navegación y enlaces.

La compilación y las 32 pruebas frontend pasan. La navegación se comprobó en
320, 390, 650 y 768 px para móvil, y 769, 1024 y 1440 px para escritorio, además
de gestos táctiles y uso de Enter, Tab y Escape. No se detectaron desbordamientos
ni errores de consola en estas comprobaciones.
