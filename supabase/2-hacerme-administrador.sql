-- =====================================================================
--  ANATOMIC — Convertir una cuenta en ADMINISTRADOR
--  1) Primero regístrate en tu página (botón "Ingresar" → "Registrarme").
--  2) Cambia el correo de abajo por el TUYO (deja las comillas).
--  3) Supabase → SQL Editor → pega esto → "Run".
-- =====================================================================

update public.perfiles
set rol = 'admin', estado = 'activo'
where correo = lower('CAMBIA-ESTO@tucorreo.com');

-- Comprueba que salió bien (debe aparecer tu fila con rol = admin):
select nombre, correo, rol, estado from public.perfiles where rol = 'admin';
