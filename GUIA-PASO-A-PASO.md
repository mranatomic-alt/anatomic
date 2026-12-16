# Guía paso a paso: publicar ANATOMIC con login real

Esta guía es para hacerlo **sin saber programar**. Solo vas a copiar, pegar y hacer clic.
Tiempo aproximado: **30 a 40 minutos**. Todo es **gratis**.

Al terminar tendrás:

- Tu plataforma en internet, en una dirección como `https://tuusuario.github.io/anatomic/`
- Estudiantes que se registran con su correo y contraseña de verdad.
- Los resultados de cada simulacro guardados por estudiante (aunque cambien de celular o computadora).
- Tu Panel de administración viendo a **todos** los estudiantes y sus resultados.

Vas a usar dos servicios:

| Servicio | Para qué sirve |
| --- | --- |
| **GitHub** | Guarda los archivos de la página y la publica en internet (GitHub Pages). |
| **Supabase** | Es la base de datos: guarda las cuentas, las contraseñas y los resultados. |

---

## PASO 1 · Crear la base de datos en Supabase (10 min)

1. Entra a **https://supabase.com** y toca **Start your project**. Crea tu cuenta (puedes usar "Continue with GitHub" si ya tienes GitHub).
2. Toca **New project** y llena:
   - **Name:** `anatomic`
   - **Database Password:** inventa una contraseña larga y **guárdala** en un lugar seguro.
   - **Region:** `South America (São Paulo)` (la más cercana a Arequipa).
   - Toca **Create new project** y espera 1–2 minutos a que termine.
3. En el menú de la izquierda entra a **SQL Editor** (icono `>_`).
4. Toca **New query** (o el botón **+**).
5. Abre en tu computadora el archivo **`supabase/1-crear-base-de-datos.sql`** (con el Bloc de notas), selecciona todo (**Ctrl + A**), cópialo (**Ctrl + C**) y pégalo en Supabase (**Ctrl + V**).
6. Toca **Run** (o **Ctrl + Enter**). Debe decir **"Success. No rows returned"**. ✅
   - Si aparece un aviso sobre "operaciones destructivas" o "RLS", toca **Run this query** para confirmar. Es normal.

## PASO 2 · Configurar el inicio de sesión (3 min)

1. Menú izquierdo → **Authentication** → **Sign In / Providers** (o **Providers**) → **Email**.
2. Deja **Enable Email provider** encendido.
3. **Recomendado:** apaga **Confirm email** y toca **Save**.
   - *¿Por qué?* El servidor de correos gratuito de Supabase solo envía **unos pocos correos por hora**. Si lo dejas encendido, cuando se registren muchos estudiantes a la vez, a varios no les llegará el correo de confirmación y no podrán entrar.
   - Con **Confirm email** apagado, el estudiante entra apenas se registra.
   - El enlace de **"¿Olvidaste tu contraseña?"** sí envía correo y funciona igual (con ese mismo límite de pocos por hora).

## PASO 3 · Copiar tus 2 datos de Supabase (2 min)

1. Arriba en Supabase toca el botón **Connect** (o ve a **Project Settings → API Keys**).
2. Copia estos dos datos y pégalos en un Bloc de notas:
   - **Project URL** → se ve así: `https://abcdefghijk.supabase.co`
   - **Publishable key** → empieza con `sb_publishable_...`
     (si solo ves la clave **anon**, que empieza con `eyJ...`, también sirve).

> ⚠️ **Nunca copies la clave "secret" ni la "service_role".** Esa clave abre toda la base de datos y no debe ir en la página.
> La *publishable* sí es pública: está hecha para ir en la página, y la seguridad la ponen las reglas del Paso 1.

## PASO 4 · Pegar los datos en la plataforma (2 min)

1. Descomprime el zip **`anatomic-plataforma-v3.zip`**. Verás la carpeta `anatomic`.
2. Abre **`anatomic/js/config.js`** con el Bloc de notas.
3. Busca estas dos líneas:

   ```js
   SUPABASE_URL: '',
   SUPABASE_ANON_KEY: '',
   ```

4. Pega tus datos **entre las comillas**, así:

   ```js
   SUPABASE_URL: 'https://abcdefghijk.supabase.co',
   SUPABASE_ANON_KEY: 'sb_publishable_xxxxxxxxxxxxxxxx',
   ```

5. Guarda el archivo (**Ctrl + S**). Revisa que las comillas `'` y la coma `,` del final sigan ahí.

## PASO 5 · Subir la plataforma a GitHub (10 min)

1. Entra a **https://github.com** y crea tu cuenta (o inicia sesión).
2. Arriba a la derecha toca **+** → **New repository**.
   - **Repository name:** `anatomic` (este nombre aparecerá en la dirección web).
   - Marca **Public** (GitHub Pages gratis necesita repositorio público).
   - Toca **Create repository**.
3. En la página del repositorio nuevo, toca el enlace **uploading an existing file**.
4. Abre la carpeta `anatomic` en tu computadora, selecciona **todo lo que hay DENTRO** (`index.html`, `css`, `js`, `data`, `assets`, `supabase`, `README.md`, …) y **arrástralo** a la página de GitHub.
   - Importante: arrastra el **contenido** de la carpeta, no la carpeta misma. El archivo `index.html` debe quedar en la raíz del repositorio.
   - Usa Chrome o Edge (permiten arrastrar carpetas).
5. Espera a que suban todos los archivos y toca **Commit changes**.
6. Ve a **Settings** (del repositorio) → **Pages** (menú izquierdo).
   - En **Source** elige **Deploy from a branch**.
   - En **Branch** elige **main** y carpeta **/ (root)** → **Save**.
7. Espera 1–3 minutos y recarga. Arriba aparecerá:
   **"Your site is live at `https://tuusuario.github.io/anatomic/`"**. ¡Esa es tu plataforma! 🎉

## PASO 6 · Decirle a Supabase cuál es tu página (2 min)

Esto hace que los enlaces de los correos (recuperar contraseña) vuelvan a tu plataforma.

1. Supabase → **Authentication** → **URL Configuration**.
2. En **Site URL** pega tu dirección de GitHub Pages, por ejemplo:
   `https://tuusuario.github.io/anatomic/` → **Save**.
3. En **Redirect URLs** toca **Add URL**, pega la misma dirección y guarda.

## PASO 7 · Crear tu cuenta de ADMINISTRADOR (3 min)

1. Abre tu plataforma (`https://tuusuario.github.io/anatomic/`).
2. Toca **Ingresar** → **Registrarme** y crea tu cuenta con **tu correo**.
   (Todas las cuentas nuevas empiezan como *estudiante*; así nadie puede hacerse administrador solo.)
3. Ve a Supabase → **SQL Editor** → **New query**.
4. Abre **`supabase/2-hacerme-administrador.sql`**, cópialo y pégalo.
5. Cambia `CAMBIA-ESTO@tucorreo.com` por **tu correo** (deja las comillas) y toca **Run**.
   Abajo debe aparecer tu nombre con **rol = admin**. ✅
6. Vuelve a tu plataforma, toca **Cerrar sesión** (en *Mi cuenta*) e **Ingresa** de nuevo.
   Ahora verás el botón **Panel** arriba. 🛡️

---

## ¿Qué cambia con el login real?

| | Antes (modo demo) | Ahora (login real) |
| --- | --- | --- |
| Cuentas | Solo existían en ese navegador | Reales, entran desde cualquier dispositivo |
| Contraseñas | Guardadas en el navegador | Protegidas por Supabase (cifradas) |
| Resultados de simulacros | Se perdían al borrar el navegador | Guardados por estudiante en la base de datos |
| Panel → Usuarios | Solo los de ese navegador | **Todos** los estudiantes |
| Ranking | Solo del navegador | De toda la academia (solo nombre corto y promedio) |
| Lo que editas en el Panel | Solo lo veías tú | Lo ven **todos** los visitantes al instante |
| Cuentas demo (`admin@anatomic.com`) | Existían | **Ya no existen** (usa tu propia cuenta) |

**Qué puede hacer cada rol**

- **Estudiante:** ve y guarda solo **sus** resultados, avance y favoritos. No puede ver datos de otros ni cambiarse de rol.
- **Docente / Editor:** además, edita contenidos (biblioteca, videoteca, preguntas, simulacros…).
- **Administrador:** todo lo anterior + ve a todos los estudiantes, sus resultados, los bloquea, cambia roles y crea cuentas.

## Tareas comunes

- **Bloquear a un estudiante:** Panel → **Usuarios** → **Bloquear**. Ya no podrá entrar.
- **Hacer docente a alguien:** Panel → **Usuarios** → botón **Rol** (cambia estudiante → editor → admin).
- **Crear cuentas tú mismo:** Panel → **Usuarios** → **Nuevo usuario**, o muchas a la vez en **Carga CSV** con `plantilla-usuarios.csv`.
- **Eliminar a alguien por completo:** Panel → **Usuarios** → **Eliminar** (borra perfil e historial) y luego Supabase → **Authentication → Users** → los tres puntos → **Delete user** (borra su acceso).
- **Ver los datos en bruto:** Supabase → **Table Editor** → tablas `perfiles`, `intentos`, etc.
- **Actualizar la página** (por ejemplo, otro `config.js` o nuevas preguntas): en GitHub abre el repositorio → **Add file → Upload files** → arrastra el archivo cambiado **en su misma carpeta** → **Commit changes**. En 1–2 minutos se actualiza.

## Si algo falla

| Lo que ves | Qué hacer |
| --- | --- |
| "La base de datos aún no está creada" | Repite el **Paso 1** (pega y ejecuta el SQL 1). |
| "La clave de Supabase en js/config.js no es correcta" | Revisa el **Paso 4**: que copiaste la URL y la clave completas, entre comillas. |
| Sigue apareciendo el aviso "Modo demostración" | `config.js` quedó vacío o no se subió: repite los pasos 4 y 5 con ese archivo. |
| "Aún no confirmas tu correo" | Apaga **Confirm email** (Paso 2), o el estudiante debe abrir el enlace que le llegó (revisar Spam). |
| "Demasiados intentos seguidos" | Es el límite gratuito de Supabase. Espera unos minutos. |
| No aparece el botón **Panel** | Haz el **Paso 7** y luego cierra sesión y vuelve a entrar. |
| La página de GitHub sale en blanco o con error 404 | Revisa que `index.html` esté en la raíz del repositorio (Paso 5.4) y que Pages use `main` y `/ (root)`. |
| El enlace de "olvidé mi contraseña" lleva a otra página | Revisa el **Paso 6** (Site URL). |

## Notas importantes

- **Plan gratis de Supabase:** si nadie usa la plataforma durante **7 días seguidos**, Supabase *pausa* el proyecto. Para reactivarlo entra a supabase.com y toca **Restore project**. Con estudiantes entrando seguido no pasa.
- **Respaldos:** Panel → **Respaldos → Exportar todo** descarga una copia del contenido. Hazlo de vez en cuando.
- **Los contenidos base** (temarios, preguntas, biblioteca) siguen saliendo de la carpeta `data/`. Lo que edites en el Panel se guarda en Supabase y reemplaza esa colección para todos. *Respaldos → Restaurar contenidos* vuelve a los archivos de `data/`.
- **Para seguir probando sin internet ni Supabase**, deja `config.js` vacío: la plataforma vuelve al modo demo de siempre.
