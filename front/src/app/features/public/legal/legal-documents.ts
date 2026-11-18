export interface LegalDocument {
  readonly title: string;
  readonly introduction: string;
  readonly sections: readonly { readonly title: string; readonly paragraphs: readonly string[] }[];
}
export const TERMS: LegalDocument = {
  title: 'Términos y Condiciones de Uso de BirdEx',
  introduction:
    'Borrador para la demostración de BirdEx. Requiere revisión jurídica y completar los datos del responsable antes de poner en operación una plataforma con cuentas y publicación real.',
  sections: [
    {
      title: 'Introducción',
      paragraphs: [
        'BirdEx es una plataforma de observación, registro, aprendizaje y exploración de aves. Permite consultar especies y organizar descubrimientos y encuentros personales, promoviendo una relación respetuosa con la naturaleza.',
      ],
    },
    {
      title: 'Naturaleza del servicio',
      paragraphs: [
        'Actualmente funcionan el catálogo, mapas, colecciones y registros personales locales. Los perfiles y avistamientos comunitarios son ejemplos ficticios identificados como demostración. El registro valida un formulario, pero no crea una cuenta real.',
        'No hay autenticación real, base de datos de usuarios ni publicación remota efectiva de tus avistamientos. La sincronización, gestión centralizada de cuentas y publicación autorizada son funciones futuras, sujetas a condiciones y avisos actualizados.',
      ],
    },
    {
      title: 'Registro y cuentas',
      paragraphs: [
        'En la demostración puedes completar el formulario y explorar la aplicación sin que se cree una cuenta. No uses una contraseña que utilices en otros servicios. Las contraseñas se vacían al validar correctamente el formulario o abandonar la página; no se guardan como credenciales.',
        'Cuando existan cuentas reales, se informarán sus requisitos de habilitación, verificación, seguridad y cierre. Se exigirá información apropiada y el uso legítimo de la cuenta. Los requisitos de edad y representación que correspondan deberán definirse y revisarse antes de habilitar ese servicio.',
      ],
    },
    {
      title: 'Uso permitido',
      paragraphs: [
        'Utiliza BirdEx de forma respetuosa, responsable y conforme a la legislación aplicable. No ingreses contenido ilícito, engañoso, discriminatorio o que vulnere derechos de otras personas. No intentes acceder a información ajena, interferir con el servicio ni evadir sus medidas de seguridad.',
      ],
    },
    {
      title: 'Registro de avistamientos',
      paragraphs: [
        'Revisa la especie, fecha, ubicación y fotografías que ingresas y corrige los errores que detectes. No atribuyas observaciones inventadas a personas reales. La especie y la fecha son obligatorias; la fotografía es opcional. Puedes conservar registros privados sin ubicación.',
        'La preferencia pública exige una ubicación válida y las demás condiciones de privacidad. Configurar esa preferencia en esta demostración no equivale a publicar ni compartir información con otras personas.',
      ],
    },
    {
      title: 'Fotografías y propiedad intelectual',
      paragraphs: [
        'Debes contar con los derechos o autorizaciones necesarios para utilizar y, en el futuro, publicar imágenes. Conservas los derechos sobre tus fotografías originales: estos términos no establecen una cesión automática de propiedad intelectual.',
        'Cuando se habilite la publicación real y autorices compartir un contenido, se deberá formalizar una licencia limitada y no exclusiva para alojarlo y mostrarlo exclusivamente en las funciones autorizadas de BirdEx. Su alcance, duración y efectos de retirar el contenido deberán informarse antes de esa publicación. Esta demostración no activa una licencia de publicación de tus archivos locales.',
        'Las fotografías de referencia del catálogo conservan sus atribuciones y licencias propias. Su presencia en BirdEx no autoriza usos ajenos a esas licencias.',
      ],
    },
    {
      title: 'Privacidad y visibilidad',
      paragraphs: [
        'El perfil y cada avistamiento tienen preferencias de visibilidad independientes y son privados por defecto. Un perfil público no convierte automáticamente en públicos los registros, ni publica tus listas personales.',
        'Las futuras vistas comunitarias solo podrán mostrar datos autorizados conforme a la Política de Privacidad. Las ubicaciones públicas pueden ser aproximadas u ocultas; las coordenadas originales permanecen en el registro personal local. Consulta la política enlazada al final de este documento.',
      ],
    },
    {
      title: 'Protección de aves y ecosistemas',
      paragraphs: [
        'Observa a distancia y respeta restricciones de acceso y conservación. Evita perturbar nidos, alterar hábitats o acercarte indebidamente a especies vulnerables. No divulgues ubicaciones sensibles. Utiliza la opción de ubicación protegida cuando la difusión pueda dañar a las aves, su entorno o a las personas.',
      ],
    },
    {
      title: 'Calidad de la información',
      paragraphs: [
        'Las identificaciones, fechas, ubicaciones y asociaciones geográficas pueden contener errores. La distribución potencial del catálogo no confirma un avistamiento. Los ejemplos comunitarios actuales son ficticios y no constituyen evidencia científica verificada.',
        'La información orienta la exploración y el aprendizaje; no reemplaza la comprobación en terreno ni recomendaciones profesionales cuando sean necesarias.',
      ],
    },
    {
      title: 'Responsabilidades y limitaciones',
      paragraphs: [
        'Eres responsable de tus decisiones de observación y del contenido que ingresas. Considera los riesgos del terreno, las normas de acceso y la seguridad de otras personas. El almacenamiento local puede perderse al borrar datos del navegador, cambiar de dispositivo o fallar el almacenamiento; actualmente no hay respaldo centralizado.',
        'BirdEx deberá asumir las obligaciones que legalmente le correspondan. Este borrador no pretende excluir derechos irrenunciables ni responsabilidades que imponga la ley. No garantiza disponibilidad continua, exactitud absoluta o ausencia de fallos.',
      ],
    },
    {
      title: 'Modificaciones y contacto',
      paragraphs: [
        'Las modificaciones futuras se identificarán mediante una nueva versión y un aviso accesible. Los cambios relevantes para una operación real deberán informarse antes de su aplicación y recabarse las confirmaciones que correspondan; no se presume una aceptación de tratamientos opcionales por el mero uso del sitio.',
        'Pendiente de definición antes de una operación real: nombre o razón social del responsable, RUT cuando corresponda, domicilio y canal oficial de contacto. No hay datos jurídicos ni correo oficial confirmados en este borrador.',
      ],
    },
  ],
};
export const PRIVACY: LegalDocument = {
  title: 'Política de Privacidad y Tratamiento de Datos Personales',
  introduction:
    'Borrador sujeto a revisión legal. Describe la demostración actual y separa expresamente los tratamientos futuros de la información organizacional todavía pendiente.',
  sections: [
    {
      title: 'Introducción',
      paragraphs: [
        'BirdEx busca que puedas comprender qué información utilizas y decidir su visibilidad. Esta política debe mantenerse coherente con las funciones realmente disponibles.',
        'Al 18 de noviembre de 2026, el marco chileno incluye la Ley 19.628 vigente. Este borrador prepara la adaptación a la Ley 21.719, cuya entrada en vigencia está prevista para el 1 de diciembre de 2026. Debe revisarse antes de esa fecha y de cualquier puesta en producción.',
      ],
    },
    {
      title: 'Responsable del tratamiento',
      paragraphs: [
        'Pendiente de definición: identidad o razón social del responsable, RUT cuando corresponda, domicilio y representante o contacto habilitado. Esos datos deberán completarse antes de operar con cuentas reales. Este espacio no identifica una empresa ni una persona jurídica inexistente.',
      ],
    },
    {
      title: 'Información que puede tratar BirdEx',
      paragraphs: [
        'Actualmente, las preferencias, descubrimientos, colecciones, listas y metadatos de avistamientos —especie, fecha, comentarios y coordenadas opcionales— se conservan en el navegador. Las fotografías personales se guardan localmente en IndexedDB. La sesión de demostración también utiliza una preferencia local.',
        'El nombre y correo que escribes en el registro se utilizan para validar el formulario. Pueden conservarse temporalmente en memoria al abrir estos documentos y regresar al registro, hasta consumir ese borrador o recargar la aplicación. No se guardan como una cuenta ni se envían a un servicio de registro. Las contraseñas solo se usan durante la edición del formulario y se vacían al salir o completar su validación.',
        'Con cuentas reales podrían tratarse nombre de usuario, correo y credenciales de acceso mediante mecanismos que todavía deben definirse, además de preferencias, fotografías, avistamientos, fechas, ubicaciones y colecciones. Esto no significa que esos datos ya se almacenen en servidores.',
      ],
    },
    {
      title: 'Finalidades del tratamiento',
      paragraphs: [
        'En la demostración se utilizan los datos locales para mostrar tu progreso, organizar colecciones, registrar encuentros y aplicar preferencias de privacidad. El catálogo y los mapas permiten explorar especies y lugares; las pantallas comunitarias utilizan mocks.',
        'En una operación futura se prevén gestión de cuentas, registro y consulta de avistamientos, colecciones personales, publicación autorizada de perfiles y observaciones, y seguridad y mantenimiento del servicio. Cada finalidad deberá precisar los datos necesarios y su base jurídica. No se contemplan finalidades publicitarias en esta implementación.',
      ],
    },
    {
      title: 'Bases de licitud y consentimiento',
      paragraphs: [
        'Todo tratamiento deberá contar con una base jurídica adecuada y una finalidad delimitada. Las operaciones necesarias para prestar el servicio y aquellas amparadas en obligaciones legales deberán identificarse por separado de las que requieran consentimiento específico.',
        'Aceptar los Términos y Condiciones no concede una autorización general e ilimitada para tratar datos. Confirmar la lectura de esta política tampoco equivale a ese consentimiento. Los tratamientos opcionales que lo requieran deberán contar con controles independientes y una información clara sobre su alcance y retiro.',
      ],
    },
    {
      title: 'Privacidad de perfiles',
      paragraphs: [
        'El perfil es privado por defecto. La preferencia pública prepara la consulta de un perfil y su álbum en futuras funciones; no autoriza por sí sola todos los registros o listas. Actualmente, el perfil personal y su vista previa permanecen locales y los observadores consultables son ficticios.',
      ],
    },
    {
      title: 'Privacidad de avistamientos',
      paragraphs: [
        'Los avistamientos son privados por defecto. Puedes marcar individualmente un registro como público si tiene ubicación válida; la visibilidad efectiva requiere también perfil público y especie disponible. Cambiar el perfil no cambia las preferencias individuales.',
        'La ubicación pública se aproxima o se oculta. Cuando está oculta, se muestra como protegida y no genera un pin comunitario. Una ubicación aproximada no garantiza anonimato absoluto: otros datos y el contexto pueden permitir identificar lugares o personas. Esta preferencia no produce una publicación real en la versión actual.',
      ],
    },
    {
      title: 'Datos de ubicación',
      paragraphs: [
        'Las ubicaciones pueden revelar recorridos, hábitos u otros aspectos personales y requieren especial cuidado. La geolocalización del dispositivo solo se solicita al activar las funciones que la necesitan; el permiso del navegador no sustituye la información sobre su finalidad.',
        'Las coordenadas originales pertenecen al registro personal local y se separan de la representación pública derivada. Los filtros y mapas comunitarios usan únicamente esa representación autorizada. Evita incluir ubicaciones sensibles en comentarios, imágenes o nombres de lugares.',
      ],
    },
    {
      title: 'Fotografías',
      paragraphs: [
        'Una fotografía puede identificar personas, propiedades o lugares y contener metadatos geográficos. No subas imágenes ajenas sin derechos o autorizaciones y revisa su contenido y metadatos antes de un eventual uso público.',
        'La validación actual comprueba formatos y tamaño, pero no garantiza una eliminación automática de metadatos. Las fotos personales siguen siendo locales; las vistas públicas de demostración utilizan referencias del catálogo con atribuciones. Antes de permitir publicación real deberán definirse y aplicarse las protecciones necesarias.',
      ],
    },
    {
      title: 'Almacenamiento y conservación',
      paragraphs: [
        'Se utiliza localStorage para preferencias y datos locales e IndexedDB para fotografías. La información puede persistir al recargar en el mismo navegador, pero no se sincroniza entre equipos ni tiene respaldo centralizado. Borrar los datos del sitio o fallos de acceso, capacidad o almacenamiento pueden impedir conservarla.',
        'La configuración actual permite solicitar la eliminación de colecciones, descubrimientos, avistamientos y fotografías locales; las preferencias y la sesión se conservan. Los avisos informan si no se pudo completar una operación. Esta función no equivale a un mecanismo de eliminación de una cuenta remota.',
        'No hay una base de datos de cuentas ni un registro central de estas confirmaciones. Los plazos y criterios de conservación futuros, incluyendo archivos, respaldos y solicitudes de eliminación, están pendientes de definición e información antes de su implementación.',
      ],
    },
    {
      title: 'Derechos de las personas',
      paragraphs: [
        'Se respetarán los derechos de acceso, rectificación, supresión y oposición en los términos del marco aplicable, así como portabilidad, bloqueo y otros derechos cuando resulten exigibles conforme al nuevo régimen.',
        'Actualmente no existe un portal ni un canal oficial de solicitudes de derechos sobre cuentas reales. Antes de tratar datos de forma centralizada deberán habilitarse medios efectivos de ejercicio, verificación de identidad y respuesta. Las herramientas locales de edición y eliminación no sustituyen esas obligaciones.',
      ],
    },
    {
      title: 'Seguridad de los datos',
      paragraphs: [
        'La evolución del servicio deberá aplicar minimización, acceso limitado y medidas técnicas y organizativas acordes con los riesgos. El almacenamiento en un dispositivo compartido requiere especial atención.',
        'Este borrador no afirma la existencia de cifrado de almacenamiento, infraestructura certificada, auditorías o garantías de seguridad que no se hayan implementado y comprobado. Los controles actuales no eliminan todos los riesgos.',
      ],
    },
    {
      title: 'Servicios de terceros',
      paragraphs: [
        'Los mapas usan MapLibre y el estilo Liberty de OpenFreeMap. La tipografía se carga desde Google Fonts. Al solicitar recursos externos, los proveedores pueden recibir datos de conexión como la dirección IP y datos técnicos del navegador, según el funcionamiento de sus servicios.',
        'Las miniaturas del catálogo se sirven como recursos locales. Sus atribuciones enlazan a fuentes como Wikimedia Commons y a las licencias correspondientes; abrir esos enlaces implica visitar sitios externos.',
        'No se declaran contratos con encargados, localizaciones de servidores o transferencias internacionales que no hayan sido evaluados. Su identificación y las garantías que correspondan deberán revisarse antes de la operación real. No se envían tus registros personales a una API de cuentas en esta demostración.',
      ],
    },
    {
      title: 'Cambios en la política',
      paragraphs: [
        'Las versiones futuras deberán explicar los cambios y avisarse de manera accesible. Incorporar cuentas, almacenamiento centralizado, nuevos proveedores o publicación real requerirá actualizar esta información antes de su uso y obtener los consentimientos específicos que procedan. Una confirmación anterior no habilita por sí sola nuevas finalidades.',
      ],
    },
    {
      title: 'Contacto',
      paragraphs: [
        'Canal oficial de consultas de privacidad: pendiente de definición. Deben completarse el responsable y los medios de contacto y ejercicio de derechos antes de poner en operación el servicio real. Este borrador no inventa un correo electrónico, domicilio ni identidad jurídica.',
      ],
    },
  ],
};
