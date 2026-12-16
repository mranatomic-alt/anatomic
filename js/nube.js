/* ==========================================================================
   ANATOMIC — nube.js  (LOGIN REAL + BASE DE DATOS con Supabase)

   · Si js/config.js tiene SUPABASE_URL y SUPABASE_ANON_KEY  → modo PRODUCCIÓN.
     Si están vacíos                                         → modo DEMO
     (todo sigue funcionando con localStorage, como antes).

   · A.sb    → conexión con Supabase (Auth + API REST), sin librerías externas.
   · A.nube  → guarda en la base de datos lo que antes iba a localStorage:
               usuarios/roles, intentos de simulacro, avance, favoritos,
               contenido editado en el Panel y registro de actividad.
               El resto del código sigue usando A.al.obtener/guardar: aquí
               se interceptan esas claves y se sincronizan con la nube.

   Seguridad: aquí solo va la clave PÚBLICA (anon / publishable). Quién puede
   leer o escribir cada fila lo deciden las políticas RLS del archivo
   supabase/1-crear-base-de-datos.sql. Nunca pongas la clave service_role.
   ========================================================================== */
'use strict';

/* --------------------------------------------------------------------------
   Mensajes de Supabase traducidos al español
   -------------------------------------------------------------------------- */
const SB_MENSAJES = [
  [/invalid login credentials/i, 'Correo o contraseña incorrectos.'],
  [/email not confirmed/i, 'Aún no confirmas tu correo. Abre el enlace que te enviamos (revisa también Spam).'],
  [/user already registered|already been registered/i, 'Ese correo ya está registrado. Inicia sesión.'],
  [/password should be at least/i, 'La contraseña es muy corta (mínimo 8 caracteres, con letras y números).'],
  [/new password should be different/i, 'La nueva contraseña debe ser distinta de la anterior.'],
  [/rate limit|too many requests|over_email_send_rate_limit/i, 'Demasiados intentos seguidos. Espera unos minutos y vuelve a probar.'],
  [/signups not allowed|signup is disabled/i, 'El registro de nuevas cuentas está desactivado por la academia.'],
  [/unable to validate email|invalid format|email address .* is invalid/i, 'Ese correo no es válido.'],
  [/jwt expired|invalid jwt|token is expired/i, 'Tu sesión venció. Vuelve a ingresar.'],
  [/failed to fetch|networkerror|load failed/i, 'Sin conexión con el servidor. Revisa tu internet.'],
  [/relation .* does not exist|could not find the table/i, 'La base de datos aún no está creada: ejecuta supabase/1-crear-base-de-datos.sql en Supabase.'],
  [/invalid api key|no api key/i, 'La clave de Supabase en js/config.js no es correcta.']
];

const traducirError = (texto) => {
  const t = String(texto || '');
  for (const [patron, mensaje] of SB_MENSAJES) if (patron.test(t)) return mensaje;
  return t || 'Ocurrió un error inesperado con el servidor.';
};

/* ==========================================================================
   A.sb — Cliente ligero de Supabase (GoTrue + PostgREST)
   ========================================================================== */
A.sb = {
  activo() {
    return Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
  },

  base() {
    return String(CONFIG.SUPABASE_URL).trim().replace(/\/+$/, '');
  },

  /* Dirección a la que vuelven los enlaces de los correos (esta misma página). */
  urlRetorno() {
    return location.origin + location.pathname;
  },

  /* ---------- Sesión guardada ---------- */
  sesion() {
    return A.al.obtener(A.claves.sbToken, null);
  },

  guardarSesion(datos) {
    if (!datos || !datos.access_token) return null;
    const ses = {
      token: datos.access_token,
      refresh: datos.refresh_token,
      expira: datos.expires_at ? Number(datos.expires_at) * 1000
        : Date.now() + (Number(datos.expires_in) || 3600) * 1000,
      usuario: datos.user || null
    };
    A.al.guardar(A.claves.sbToken, ses);
    return ses;
  },

  borrarSesion() {
    A.al.borrar(A.claves.sbToken);
  },

  /* Devuelve una sesión vigente (renueva el token si está por vencer). */
  async sesionValida() {
    const ses = this.sesion();
    if (!ses || !ses.token) return null;
    if (ses.expira - 60000 > Date.now()) return ses;
    return this.renovar();
  },

  async renovar() {
    const ses = this.sesion();
    if (!ses || !ses.refresh) { this.borrarSesion(); return null; }
    if (this._renovando) return this._renovando;
    this._renovando = (async () => {
      try {
        const r = await fetch(`${this.base()}/auth/v1/token?grant_type=refresh_token`, {
          method: 'POST',
          headers: this.cabeceras(false),
          body: JSON.stringify({ refresh_token: ses.refresh })
        });
        const datos = await r.json().catch(() => ({}));
        if (!r.ok) { this.borrarSesion(); return null; }
        return this.guardarSesion(datos);
      } catch (e) {
        return ses; // sin internet: se reintenta luego
      } finally {
        this._renovando = null;
      }
    })();
    return this._renovando;
  },

  cabeceras(conUsuario = true) {
    const cab = { 'apikey': CONFIG.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
    const ses = conUsuario ? this.sesion() : null;
    if (ses && ses.token) cab['Authorization'] = 'Bearer ' + ses.token;
    return cab;
  },

  /* Petición genérica con renovación automática del token. */
  async pedir(ruta, opciones = {}, reintento = true) {
    if (opciones.conUsuario !== false) await this.sesionValida();
    let r;
    try {
      r = await fetch(this.base() + ruta, {
        method: opciones.metodo || 'GET',
        headers: { ...this.cabeceras(opciones.conUsuario !== false), ...(opciones.cabeceras || {}) },
        body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo)
      });
    } catch (e) {
      throw new Error(traducirError(e.message));
    }
    if (r.status === 401 && reintento && this.sesion()) {
      const nueva = await this.renovar();
      if (nueva) return this.pedir(ruta, opciones, false);
    }
    const texto = await r.text();
    let datos = null;
    try { datos = texto ? JSON.parse(texto) : null; } catch (e) { datos = texto; }
    if (!r.ok) {
      const msg = (datos && (datos.msg || datos.message || datos.error_description || datos.error)) || ('HTTP ' + r.status);
      const err = new Error(traducirError(r.status === 429 ? 'rate limit' : msg));
      err.estado = r.status;
      throw err;
    }
    return datos;
  },

  /* ---------- Base de datos (PostgREST) ---------- */
  seleccionar(tabla, filtros = '') {
    return this.pedir(`/rest/v1/${tabla}${filtros ? '?' + filtros : ''}`);
  },

  insertar(tabla, filas, { conflicto = '', ignorarDuplicados = false, combinar = false } = {}) {
    const prefer = ['return=minimal'];
    if (combinar) prefer.push('resolution=merge-duplicates');
    if (ignorarDuplicados) prefer.push('resolution=ignore-duplicates');
    return this.pedir(`/rest/v1/${tabla}${conflicto ? '?on_conflict=' + conflicto : ''}`, {
      metodo: 'POST', cuerpo: filas, cabeceras: { 'Prefer': prefer.join(',') }
    });
  },

  actualizar(tabla, id, campos, columna = 'id') {
    return this.pedir(`/rest/v1/${tabla}?${columna}=eq.${encodeURIComponent(id)}`, {
      metodo: 'PATCH', cuerpo: campos, cabeceras: { 'Prefer': 'return=minimal' }
    });
  },

  eliminar(tabla, id, columna = 'id') {
    return this.pedir(`/rest/v1/${tabla}?${columna}=eq.${encodeURIComponent(id)}`, { metodo: 'DELETE' });
  },

  rpc(funcion, args = {}) {
    return this.pedir(`/rest/v1/rpc/${funcion}`, { metodo: 'POST', cuerpo: args });
  },

  /* ---------- Autenticación (GoTrue) ---------- */

  /* Registro. Devuelve { usuario, conSesion } (conSesion = false si Supabase
     pide confirmar el correo antes de entrar). */
  async registrar(correo, clave, metadatos, { guardar = true } = {}) {
    const datos = await this.pedir('/auth/v1/signup?redirect_to=' + encodeURIComponent(this.urlRetorno()), {
      metodo: 'POST', conUsuario: false,
      cuerpo: { email: correo, password: clave, data: metadatos }
    });
    const usuario = datos.user || datos;
    /* Con "Confirm email" activo, Supabase no avisa de correos repetidos:
       devuelve un usuario sin identidades. */
    if (usuario && Array.isArray(usuario.identities) && usuario.identities.length === 0) {
      throw new Error('Ese correo ya está registrado. Inicia sesión.');
    }
    if (datos.access_token && guardar) this.guardarSesion(datos);
    return { usuario, conSesion: Boolean(datos.access_token) };
  },

  async ingresar(correo, clave) {
    const datos = await this.pedir('/auth/v1/token?grant_type=password', {
      metodo: 'POST', conUsuario: false, cuerpo: { email: correo, password: clave }
    });
    this.guardarSesion(datos);
    return datos.user;
  },

  async usuarioActual() {
    return this.pedir('/auth/v1/user');
  },

  async cambiarClave(nueva) {
    return this.pedir('/auth/v1/user', { metodo: 'PUT', cuerpo: { password: nueva } });
  },

  async recuperarClave(correo) {
    return this.pedir('/auth/v1/recover?redirect_to=' + encodeURIComponent(this.urlRetorno()), {
      metodo: 'POST', conUsuario: false, cuerpo: { email: correo }
    });
  },

  async salir() {
    const ses = this.sesion();
    this.borrarSesion();
    if (ses && ses.token) {
      try {
        await fetch(`${this.base()}/auth/v1/logout`, {
          method: 'POST',
          headers: { 'apikey': CONFIG.SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + ses.token }
        });
      } catch (e) { /* sin conexión: la sesión local ya se borró */ }
    }
  },

  /* Enlaces de los correos (confirmar cuenta / recuperar contraseña) vuelven
     con #access_token=…&type=… en la dirección. Se leen ANTES de que arranque
     el enrutador y se limpia la dirección. */
  leerEnlaceDeCorreo() {
    const h = location.hash.replace(/^#\/?/, '');
    if (!/(^|&)(access_token|error_description|error_code)=/.test(h)) return;
    const p = new URLSearchParams(h);
    if (p.get('access_token')) {
      this.guardarSesion({
        access_token: p.get('access_token'),
        refresh_token: p.get('refresh_token'),
        expires_at: p.get('expires_at'),
        expires_in: p.get('expires_in')
      });
      this.enlace = { tipo: p.get('type') || 'signup' };
    } else {
      this.enlace = { error: p.get('error_description') || p.get('error_code') || 'enlace no válido' };
    }
    history.replaceState(null, '', location.pathname + location.search + '#/inicio');
  }
};

/* Modo actual: 'demo' (JSON + localStorage) o 'produccion' (Supabase) */
A.modo = A.sb.activo() ? 'produccion' : 'demo';
if (A.modo === 'produccion') A.sb.leerEnlaceDeCorreo();

/* ==========================================================================
   A.nube — Sincronización de datos con la base de datos
   ========================================================================== */
const copiar = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const PERFIL_CAMPOS = ['nombre', 'rol', 'estado', 'proceso', 'area', 'carrera'];

A.nube = {
  cache: {},          // clave de localStorage → valor (solo en producción)
  cola: Promise.resolve(),
  ranking: null,

  /* ¿Esta clave de A.al se guarda en la nube? */
  ruta(clave) {
    if (A.modo !== 'produccion' || typeof clave !== 'string') return null;
    if (clave === A.claves.usuarios) return { tipo: 'usuarios' };
    if (clave === A.claves.actividad) return { tipo: 'actividad' };
    if (clave === A.claves.ediciones) return { tipo: 'ediciones' };
    const m = clave.match(/^anatomic_(intentos|progreso|favoritos)_(.+)$/);
    if (m) return { tipo: m[1], uid: m[2] };
    return null;
  },

  esEditor() { return Boolean(A.usuario && ['admin', 'editor'].includes(A.usuario.rol)); },
  esAdmin() { return Boolean(A.usuario && A.usuario.rol === 'admin'); },

  /* Encola una escritura para que se envíen en orden y avisa si falla. */
  encolar(tarea) {
    this.cola = this.cola.then(tarea).catch((e) => {
      console.error('[ANATOMIC nube]', e);
      A.toast('No se pudo guardar en la base de datos: ' + e.message, 'error');
    });
    return this.cola;
  },

  /* Espera a que terminen las escrituras pendientes (p. ej. antes de salir). */
  esperar() { return this.cola; },

  /* ---------- Escrituras (llamadas desde A.al.guardar) ---------- */
  enviar(ruta, clave, anterior, valor) {
    const uid = A.usuario && A.usuario.id;
    switch (ruta.tipo) {
      case 'intentos': {
        if (ruta.uid !== uid) return;
        const previos = new Set((anterior || []).map((i) => i.id));
        const nuevos = (valor || []).filter((i) => i && i.id && !previos.has(i.id));
        if (!nuevos.length) return;
        this.encolar(async () => {
          await A.sb.insertar('intentos', nuevos.map((i) => ({
            usuario_id: uid,
            local_id: String(i.id),
            tipo: i.tipo || null,
            evaluacion: i.simulacroNombre || null,
            aciertos: Number(i.aciertos) || 0,
            total: Number(i.total) || 0,
            datos: i,
            fecha: i.fecha || new Date().toISOString()
          })), { conflicto: 'usuario_id,local_id', ignorarDuplicados: true });
          this.ranking = null;
        });
        return;
      }
      case 'progreso':
      case 'favoritos': {
        if (ruta.uid !== uid) return;
        const fila = { usuario_id: uid, actualizado_en: new Date().toISOString() };
        fila[ruta.tipo] = valor;
        this.encolar(() => A.sb.insertar('datos_estudiante', [fila], { conflicto: 'usuario_id', combinar: true }));
        return;
      }
      case 'usuarios': {
        const antes = new Map((anterior || []).map((u) => [u.id, u]));
        const ahora = new Map((valor || []).map((u) => [u.id, u]));
        for (const [id, u] of ahora) {
          const previo = antes.get(id);
          if (!previo) continue; // las cuentas nuevas se crean con A.nube.crearUsuario
          const cambios = {};
          PERFIL_CAMPOS.forEach((c) => { if ((u[c] ?? '') !== (previo[c] ?? '')) cambios[c] = u[c] ?? ''; });
          if (Object.keys(cambios).length) this.encolar(() => A.sb.actualizar('perfiles', id, cambios));
        }
        for (const id of antes.keys()) {
          if (!ahora.has(id)) this.encolar(() => A.sb.eliminar('perfiles', id));
        }
        return;
      }
      case 'actividad': {
        if (!this.esEditor()) return;
        const firma = (r) => [r.fecha, r.accion, r.detalle].join('|');
        const previos = new Set((anterior || []).map(firma));
        const nuevos = (valor || []).filter((r) => !previos.has(firma(r)));
        if (!nuevos.length) return;
        this.encolar(() => A.sb.insertar('actividad_admin', nuevos.map((r) => ({
          usuario: r.usuario, accion: r.accion, detalle: r.detalle || '', fecha: r.fecha
        }))));
        return;
      }
      case 'ediciones': {
        if (!this.esEditor()) return;
        const a = anterior || {};
        const b = valor || {};
        const nombres = new Set([...Object.keys(a), ...Object.keys(b)]);
        for (const nombre of nombres) {
          if (!(nombre in b)) {
            this.encolar(() => A.sb.eliminar('contenido', nombre, 'nombre'));
          } else if (JSON.stringify(a[nombre]) !== JSON.stringify(b[nombre])) {
            const fila = { nombre, valor: b[nombre], actualizado_en: new Date().toISOString(), actualizado_por: uid };
            this.encolar(() => A.sb.insertar('contenido', [fila], { conflicto: 'nombre', combinar: true }));
          }
        }
        return;
      }
      default:
    }
  },

  /* ---------- Lecturas ---------- */

  /* Contenido editado en el Panel (público): se lee antes de pintar la página. */
  async cargarContenido() {
    try {
      const filas = await A.sb.seleccionar('contenido', 'select=nombre,valor');
      const ediciones = {};
      (filas || []).forEach((f) => { ediciones[f.nombre] = f.valor; });
      this.cache[A.claves.ediciones] = ediciones;
      this.conectado = true;
    } catch (e) {
      this.cache[A.claves.ediciones] = {};
      this.conectado = false;
      this.errorConexion = e.message;
      console.error('[ANATOMIC nube]', e);
    }
  },

  perfilAUsuario(p) {
    return {
      id: p.id,
      nombre: p.nombre || 'Estudiante',
      correo: p.correo || '',
      rol: p.rol || 'estudiante',
      estado: p.estado || 'activo',
      proceso: p.proceso || 'ordinario',
      area: p.area || 'sociales',
      carrera: p.carrera || '',
      creadoEn: p.creado_en
    };
  },

  async recargarPerfiles() {
    const perfiles = await A.sb.seleccionar('perfiles', 'select=*&order=creado_en.desc');
    this.cache[A.claves.usuarios] = (perfiles || []).map((p) => this.perfilAUsuario(p));
    return this.cache[A.claves.usuarios];
  },

  /* Datos de la persona con sesión (y de todos, si es admin). */
  async cargarUsuario() {
    const tareas = [
      this.recargarPerfiles(),
      A.sb.seleccionar('intentos', 'select=usuario_id,datos&order=fecha.desc&limit=10000'),
      A.sb.seleccionar('datos_estudiante', 'select=usuario_id,progreso,favoritos'),
      this.esEditor()
        ? A.sb.seleccionar('actividad_admin', 'select=usuario,accion,detalle,fecha&order=fecha.desc&limit=300')
        : Promise.resolve(null)
    ];
    const [, intentos, datos, actividad] = await Promise.all(tareas);

    const porUsuario = {};
    (intentos || []).forEach((f) => {
      (porUsuario[f.usuario_id] = porUsuario[f.usuario_id] || []).push(f.datos);
    });
    Object.entries(porUsuario).forEach(([uid, lista]) => {
      this.cache[A.claves.intentos(uid)] = lista.slice(0, 80);
    });
    (datos || []).forEach((f) => {
      this.cache[A.claves.progreso(f.usuario_id)] = f.progreso || {};
      this.cache[A.claves.favoritos(f.usuario_id)] = f.favoritos || [];
    });
    if (actividad) this.cache[A.claves.actividad] = actividad;
    this.cargarRanking();
  },

  async cargarRanking() {
    try {
      this.ranking = await A.sb.rpc('ranking_estudiantes');
    } catch (e) {
      this.ranking = [];
    }
    return this.ranking;
  },

  /* Al cerrar sesión se borra de memoria todo lo personal. */
  limpiarUsuario() {
    const ediciones = this.cache[A.claves.ediciones];
    this.cache = { [A.claves.ediciones]: ediciones };
    this.ranking = null;
  },

  /* Admin: crear una cuenta (usa el registro público, así no hace falta
     ninguna clave secreta). La persona recibe correo de confirmación si
     "Confirm email" está activo en Supabase. */
  async crearUsuario(v) {
    const correo = String(v.correo || '').trim().toLowerCase();
    if (!A.auth.correoValido(correo)) throw new Error('Correo no válido: ' + correo);
    if (!A.auth.claveValida(v.clave)) throw new Error('La contraseña inicial necesita 8+ caracteres con letras y números.');
    const { usuario } = await A.sb.registrar(correo, v.clave, {
      nombre: v.nombre || correo, proceso: v.proceso || 'ordinario',
      area: v.area || 'sociales', carrera: v.carrera || ''
    }, { guardar: false });
    const rol = ['admin', 'editor'].includes(v.rol) ? v.rol : 'estudiante';
    if (rol !== 'estudiante' && usuario && usuario.id) {
      await A.sb.actualizar('perfiles', usuario.id, { rol });
    }
    return usuario;
  }
};

/* ---------- Intercepción de A.al en producción ---------- */
(() => {
  const original = { obtener: A.al.obtener, guardar: A.al.guardar, borrar: A.al.borrar };

  A.al.obtener = (clave, defecto = null) => {
    if (!A.nube.ruta(clave)) return original.obtener.call(A.al, clave, defecto);
    const v = A.nube.cache[clave];
    return v === undefined ? defecto : copiar(v);
  };

  A.al.guardar = (clave, valor) => {
    const ruta = A.nube.ruta(clave);
    if (!ruta) return original.guardar.call(A.al, clave, valor);
    const anterior = A.nube.cache[clave];
    A.nube.cache[clave] = copiar(valor);
    A.nube.enviar(ruta, clave, anterior, copiar(valor));
    return true;
  };

  A.al.borrar = (clave) => {
    if (!A.nube.ruta(clave)) return original.borrar.call(A.al, clave);
    delete A.nube.cache[clave]; // en la base, el borrado del perfil elimina en cascada
  };
})();

/* ---------- Antes de leer los JSON, traer el contenido editado de la base ---------- */
(() => {
  const cargarOriginal = A.cargarDatos;
  A.cargarDatos = async () => {
    if (A.modo === 'produccion') await A.nube.cargarContenido();
    return cargarOriginal();
  };
})();
