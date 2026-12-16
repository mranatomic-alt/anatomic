/* ==========================================================================
   ANATOMIC — config.js
   Configuración centralizada: aquí se editan nombre, enlaces de WhatsApp,
   redes, contacto, modo producción (Supabase) y rutas del logo.
   No coloques claves secretas: solo la clave pública ANON de Supabase.
   ========================================================================== */

const CONFIG = {
  /* --- Identidad de la academia --- */
  nombreAcademia: 'ACADEMIA ANATOMIC',
  nombreCorto: 'ANATOMIC',
  eslogan: 'Tu preparación universitaria comienza aquí',
  ciudad: 'Arequipa, Perú',
  universidadObjetivo: 'UNSA — Universidad Nacional de San Agustín de Arequipa',

  /* --- Enlaces de WhatsApp (comunidad) --- */
  grupoWhatsApp: 'https://chat.whatsapp.com/LQaA1N66hghFoq7GNnT4aa',      // GRUPO
  canalWhatsApp: 'https://whatsapp.com/channel/0029VanhjNMCRs1t69Lgzy2B', // CANAL

  /* --- Contacto institucional --- */
  whatsappNumero: '51987915899',     // +51 987 915 899 (formato wa.me)
  whatsappDisplay: '+51 987 915 899',
  correo: 'mr.anatomic@gmail.com',
  telefonoFijo: '',                  // opcional: teléfono fijo de la academia

  /* --- Redes sociales (reemplaza '#' con tus enlaces) --- */
  redes: {
    facebook: '#',
    instagram: '#',
    tiktok: '#',
    youtube: '#'
  },

  /* --- Unión Premium --- */
  PREMIUM_ENABLED: false,            // true = muestra planes y suscripción

  /* --- LOGIN REAL (Supabase) ---------------------------------------------
     Vacío  → modo DEMO (los datos se guardan solo en el navegador).
     Lleno  → modo PRODUCCIÓN: cuentas reales, resultados guardados en la
              base de datos y Panel de administración compartido.
     Pega aquí los 2 datos de Supabase (ver GUIA-PASO-A-PASO.md, paso 3):
       · SUPABASE_URL      → "Project URL", p. ej. https://abcdxyz.supabase.co
       · SUPABASE_ANON_KEY → la clave "Publishable" (empieza con sb_publishable_)
                             o la "anon" antigua (empieza con eyJ...).
     ⚠️ NUNCA pegues la clave "secret" ni la "service_role".
     ------------------------------------------------------------------------ */
  SUPABASE_URL: 'https://cwpqkrjwisdxsohouzla.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_BwP7zfacon4IFwfmpMgsGQ_k6-NScZ4',

  /* --- Rutas del logotipo --- */
  logoClaro: 'assets/logo/anatomic-logo.png',        // sobre fondos claros
  logoOscuro: 'assets/logo/anatomic-logo-oscuro.png', // placa clara p/ fondos oscuros
  logoSvg: 'assets/logo/anatomic-logo.svg',
  favicon: 'assets/logo/favicon.png',
  bannerHero: 'assets/img/banner-principal.png',

  /* --- Estado demo (mostrado en el aviso del modo demo) --- */
  modoAviso: 'Modo demostración: los datos se guardan en este navegador (localStorage). Configura Supabase en js/config.js para el login real.'
};

/* Congelar la configuración para evitar cambios accidentales en runtime */
Object.freeze(CONFIG);
