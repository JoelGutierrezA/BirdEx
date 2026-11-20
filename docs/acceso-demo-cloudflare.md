# Acceso de demostración en Cloudflare Pages

El frontend permite entrar desde `/login` con **Entrar a BirdEx**, sin correo ni contraseña. La sesión de observador demo navega a `/home` y utiliza las funcionalidades y la persistencia local existentes. El cierre de sesión conserva esos datos locales. El login y el interior muestran **Modo demostración**.

## Habilitar en producción

En Cloudflare, abrir **Workers & Pages → proyecto BirdEx → Settings → Environment variables**, seleccionar el entorno **Production** y configurar:

```dotenv
APP_MODE=demo
DEMO_ACCESS_ENABLED=true
```

Ambas variables son necesarias para habilitar el acceso demo publicado. No se activa por omitir la configuración. Mantener el directorio raíz `front`, el comando de compilación `npm run build` y la salida `dist/birdex/browser`, con Node 24 compatible con `front/package.json`.

Crear un despliegue que compile el código de este ajuste. Las variables se incorporan durante la compilación; cambiar solamente las variables o volver a publicar un artefacto antiguo no cambia su comportamiento. Esta entrega no modifica la configuración remota ni publica automáticamente el sitio, y no realiza commit ni push.

Destino esperado: `https://birdex-c2n.pages.dev/login`. No hace falta cambiar Render (`https://birdex-api.onrender.com`) ni Supabase para utilizar la demostración.

Referencia: [Configuración de compilación de Cloudflare Pages](https://developers.cloudflare.com/pages/configuration/build-configuration/).

## Separación de la cuenta real

- No se inicializa Supabase Auth en modo demo, ni se crean usuarios o tokens.
- Las operaciones de cuentas reales del servicio de autenticación se rechazan antes de enviar solicitudes.
- La sesión demo solo habilita las pantallas locales existentes. No concede acceso al administrador en producción, incluso si se manipula la bandera local de administrador.
- Los guards y credenciales de NestJS y PostgreSQL permanecen intactos. La sesión demo no constituye una identidad válida para el backend.
- Los datos locales pertenecen al navegador y dispositivo, no se atribuyen a una cuenta autenticada ni se suben a Supabase.

Para reactivar el login real, configurar `APP_MODE=real` y `DEMO_ACCESS_ENABLED=false`, conservar las variables públicas de Supabase y API requeridas por ese modo y compilar/desplegar nuevamente. La integración real sigue presente.

## Verificación

Las pruebas relacionadas cubren entrada sin campos de credenciales, apertura de Home, cierre de sesión, restauración de sesión, navegación demo, bloqueo administrativo y ausencia de llamadas a cuentas reales. También se validan los indicadores públicos de compilación y su rechazo ante combinaciones incorrectas.

Comandos desde `front`, con Node 24:

```sh
npm run test -- --watch=false
npm run test:config
npm run build
npm run verify:build
```

Después del despliegue, comprobar `/login` → **Entrar a BirdEx** → `/home`, la identificación de demostración, las pantallas locales y **Cerrar sesión**. La comprobación del dominio publicado queda pendiente hasta desplegar este código con las dos variables indicadas.

Resultado local: **407 pruebas Angular y 8 pruebas de configuración exitosas**, compilación de producción exitosa y verificación de los 25 recursos públicos y salida SPA exitosa. Permanece la advertencia de presupuesto del bundle inicial: 598,40 kB frente al umbral de advertencia de 500 kB. No impide la compilación y no se alteró el presupuesto.
