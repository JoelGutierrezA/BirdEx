export interface LegalDocument {
  readonly title: string;
  readonly draftVersion?: string;
  readonly introduction: string;
  readonly sections: readonly { readonly title: string; readonly paragraphs: readonly string[] }[];
}
export const TERMS: LegalDocument = {
  title: 'Términos y Condiciones de Uso de BirdEx',
  introduction: 'Borrador para revisión. Estado: No aprobado ni publicado. Ámbito inicial: Chile.',
  sections: [
    {
      title: 'Identificación del operador',
      paragraphs: [
        'BirdEx es una plataforma digital de exploración, observación y registro de aves.',
        'El servicio será administrado por JG Soluciones Digitales SpA, con domicilio y canal de contacto que se informarán antes de habilitar el registro público.',
      ],
    },
    {
      title: 'Descripción del servicio',
      paragraphs: [
        'BirdEx tiene como objetivo facilitar el conocimiento de las aves, la exploración geográfica y la organización de observaciones personales.',
        'Durante su desarrollo, algunas funcionalidades podrán utilizar datos demostrativos o almacenarse exclusivamente en el dispositivo del usuario.',
        'Las funcionalidades experimentales se identificarán cuando corresponda. BirdEx no garantiza que todos los servicios anunciados estén disponibles desde el registro inicial.',
      ],
    },
    {
      title: 'Registro y cuentas',
      paragraphs: [
        'Para crear una cuenta real, el usuario deberá proporcionar información válida, verificar su correo electrónico y cumplir los requisitos de registro.',
        'Cada usuario es responsable de proteger sus credenciales y comunicar oportunamente cualquier acceso no autorizado.',
        'Queda prohibida la suplantación de identidad y la creación de cuentas destinadas a evadir restricciones o perjudicar a terceros.',
        '[PENDIENTE: DEFINIR EDAD MÍNIMA Y CONDICIONES DE REGISTRO PARA MENORES]',
      ],
    },
    {
      title: 'Uso permitido de BirdEx',
      paragraphs: [
        'Los usuarios deberán utilizar la plataforma de manera legal, respetuosa y responsable.',
        'Se prohíbe:',
        '- Intentar acceder sin autorización a cuentas o sistemas.',
        '- Introducir contenido ilícito, fraudulento o que infrinja derechos de terceros.',
        '- Utilizar automatizaciones abusivas que afecten la disponibilidad del servicio.',
        '- Manipular deliberadamente información para perjudicar a otras personas.',
        '- Utilizar BirdEx para facilitar actividades que dañen la fauna o sus hábitats.',
      ],
    },
    {
      title: 'Fotografías, observaciones y propiedad intelectual',
      paragraphs: [
        'El usuario conservará los derechos que le correspondan sobre las fotografías y demás contenido original que genere.',
        'Antes de publicar contenido deberá contar con los derechos o autorizaciones necesarios.',
        'Cuando se habiliten publicaciones reales, BirdEx establecerá una licencia limitada para almacenar y mostrar el contenido autorizado dentro del servicio, sin transferir la propiedad intelectual del usuario.',
        'La plataforma podrá retirar o restringir contenido cuando existan fundamentos razonables para considerar que infringe derechos, vulnera estas condiciones o representa un riesgo.',
      ],
    },
    {
      title: 'Privacidad y ubicaciones',
      paragraphs: [
        'Los datos personales se tratarán conforme a la Política de Privacidad de BirdEx y a la legislación aplicable.',
        'Las ubicaciones relacionadas con avistamientos podrán requerir mecanismos de ocultamiento o aproximación para proteger tanto a los usuarios como a especies vulnerables.',
        'El registro de una cuenta no implica autorizar automáticamente la publicación de fotografías, ubicaciones o información personal.',
      ],
    },
    {
      title: 'Observación responsable de la naturaleza',
      paragraphs: [
        'BirdEx promueve la observación respetuosa de las aves y sus ecosistemas.',
        'Los usuarios deberán respetar las restricciones de acceso a áreas protegidas, propiedades privadas y zonas ambientalmente sensibles.',
        'No se debe alterar el comportamiento de las aves, intervenir nidos ni divulgar información que pueda facilitar su captura, persecución o perturbación.',
      ],
    },
    {
      title: 'Disponibilidad y exactitud de la información',
      paragraphs: [
        'BirdEx podrá realizar labores de mantenimiento, corregir errores o modificar funcionalidades durante su desarrollo.',
        'La información del catálogo tiene fines educativos y de consulta. Su exactitud puede variar y deberá contrastarse con fuentes especializadas cuando resulte necesario.',
        'Los datos almacenados únicamente en el navegador podrían perderse al eliminar la información local o cambiar de dispositivo.',
        'Nada de lo indicado limita derechos irrenunciables ni excluye responsabilidades que legalmente correspondan al operador.',
      ],
    },
    {
      title: 'Suspensión y eliminación de cuentas',
      paragraphs: [
        'BirdEx podrá restringir temporalmente una cuenta cuando existan indicios razonables de uso indebido, riesgos de seguridad o incumplimientos de estas condiciones.',
        'En casos graves o reiterados, podrá proceder a su suspensión o cierre, respetando la legislación aplicable.',
        'Los usuarios podrán solicitar el cierre de su cuenta mediante el canal de contacto oficial.',
        'La eliminación de una cuenta y la conservación de determinados registros se regirán por la Política de Privacidad y las obligaciones legales aplicables.',
      ],
    },
    {
      title: 'Modificaciones de las condiciones',
      paragraphs: [
        'BirdEx podrá actualizar estos términos para reflejar cambios legales, técnicos o funcionales.',
        'Las modificaciones relevantes serán comunicadas de manera apropiada. Cuando corresponda, se solicitará una nueva aceptación antes de continuar utilizando las funcionalidades afectadas.',
        'Se conservará la identificación de las versiones legales aceptadas por cada cuenta real.',
      ],
    },
    {
      title: 'Contacto y legislación aplicable',
      paragraphs: [
        'Estas condiciones se interpretarán conforme a la legislación chilena que resulte aplicable, sin perjuicio de las normas imperativas que protejan los derechos de los usuarios.',
        'Las consultas, reclamaciones y solicitudes relacionadas con el servicio podrán enviarse al canal oficial:',
        '[CORREO DE CONTACTO POR DEFINIR]',
        '[DOMICILIO DEL OPERADOR POR CONFIRMAR]',
        'Documento de trabajo. Su publicación definitiva requiere completar los datos pendientes, verificar su correspondencia con las funcionalidades reales y efectuar una revisión jurídica.',
      ],
    },
  ],
  draftVersion: '1.0.0',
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
        'El responsable de BirdEx es JG Soluciones Digitales SpA. El domicilio y el canal oficial de contacto siguen pendientes de definición y deberán completarse antes de habilitar el registro público.',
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
        'Canal oficial de consultas de privacidad: pendiente de definición. Deben completarse los medios de contacto y ejercicio de derechos de JG Soluciones Digitales SpA antes de poner en operación el servicio real. Este borrador no inventa un correo electrónico ni un domicilio.',
      ],
    },
  ],
};
