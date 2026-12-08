-- =============================================================
-- Endurece el acceso de administracion.
--
-- Motivo: una revision de seguridad confirmada contra produccion
-- encontro que:
--   1) El trigger `ensure_admin_only_signup` no existe en produccion
--      (la migracion 20261009203558 nunca se aplico), asi que el
--      registro esta abierto a cualquier correo.
--   2) La politica "Allow authenticated full access on certificates"
--      permite escribir en `public.certificates` a cualquier usuario
--      autenticado.
--   3) Las politicas "Authenticated upload/update/delete
--      portfolio-assets" permiten a cualquier usuario autenticado
--      subir, sobrescribir y borrar archivos del bucket.
--
-- Esta migracion deja las tres cosas restringidas al mismo patron
-- que ya usa el resto del sitio: el correo del JWT tiene que estar
-- en `public.admin_emails`.
--
-- Ademas añade `public.reset_my_totp()` para que el owner pueda
-- rotar su propio TOTP desde el panel sin pasar por el Dashboard.
--
-- Es idempotente: se puede ejecutar varias veces sin error.
-- No borra ni modifica datos de usuario.
-- =============================================================

-- -------------------------------------------------------------
-- 1) Trigger de registro: solo correos de `admin_emails`
-- -------------------------------------------------------------
-- `SECURITY DEFINER` porque el trigger corre sobre `auth.users` y
-- necesita leer `public.admin_emails` aunque quien inserte no tenga
-- permiso sobre esa tabla. `search_path` fijo para evitar que una
-- tabla/funcion sombreada sustituya a `public.admin_emails`.
-- La comparacion usa `lower()` en ambos lados para no depender de
-- como haya guardado el correo el proveedor de autenticacion.
CREATE OR REPLACE FUNCTION public.check_admin_email_before_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.admin_emails
    WHERE lower(admin_emails.email) = lower(NEW.email)
  ) THEN
    RAISE EXCEPTION 'El correo % no está autorizado para registrarse.', NEW.email
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ensure_admin_only_signup ON auth.users;

CREATE TRIGGER ensure_admin_only_signup
  BEFORE INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.check_admin_email_before_signup();

-- -------------------------------------------------------------
-- 2) `public.certificates`: escritura solo para admins
-- -------------------------------------------------------------
-- Se conserva "Allow public read access on certificates" (SELECT
-- para todo el mundo); solo se sustituye la politica de escritura.
-- `USING` y `WITH CHECK` son iguales para que la comprobacion se
-- aplique tanto al leer filas existentes como al insertar/actualizar.
-- El segundo `DROP` solo es necesario para poder reejecutar la
-- migracion (si la politica nueva ya existe, `CREATE POLICY` falla).
DROP POLICY IF EXISTS "Allow authenticated full access on certificates"
  ON public.certificates;
DROP POLICY IF EXISTS "Admin write certificates"
  ON public.certificates;

CREATE POLICY "Admin write certificates"
  ON public.certificates
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

-- -------------------------------------------------------------
-- 3) `storage.objects`: escritura en el bucket solo para admins
-- -------------------------------------------------------------
-- Se conserva "Public read portfolio-assets" (SELECT); solo se
-- sustituyen las tres politicas que aceptaban a cualquier usuario
-- autenticado.
DROP POLICY IF EXISTS "Authenticated upload portfolio-assets" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated update portfolio-assets" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated delete portfolio-assets" ON storage.objects;

-- Los tres `DROP` siguientes solo son necesarios para poder
-- reejecutar la migracion (si la politica ya existe, `CREATE POLICY`
-- falla).
DROP POLICY IF EXISTS "Admin upload portfolio-assets" ON storage.objects;
DROP POLICY IF EXISTS "Admin update portfolio-assets" ON storage.objects;
DROP POLICY IF EXISTS "Admin delete portfolio-assets" ON storage.objects;

CREATE POLICY "Admin upload portfolio-assets"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'portfolio-assets'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

CREATE POLICY "Admin update portfolio-assets"
  ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'portfolio-assets'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

CREATE POLICY "Admin delete portfolio-assets"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'portfolio-assets'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

-- -------------------------------------------------------------
-- 4) `public.reset_my_totp()`: rotar el propio TOTP
-- -------------------------------------------------------------
-- Borra unicamente los factores `totp` del usuario que llama, y solo
-- si la sesion es AAL2 (ya ha pasado el segundo factor) y su correo
-- esta en `public.admin_emails`. En cualquier otro caso lanza una
-- excepcion y no borra nada.
--
-- `SECURITY DEFINER` porque `auth.mfa_factors` no es escribible por
-- `authenticated`. `search_path = auth, public` fijo para que las
-- referencias a `auth.uid()`, `auth.jwt()` y `auth.mfa_factors` no
-- se puedan resolver contra objetos de un esquema malicioso.
CREATE OR REPLACE FUNCTION public.reset_my_totp()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = auth, public
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR (auth.jwt() ->> 'aal') IS DISTINCT FROM 'aal2'
     OR NOT EXISTS (
       SELECT 1
       FROM public.admin_emails
       WHERE admin_emails.email = (auth.jwt() ->> 'email')
     )
  THEN
    RAISE EXCEPTION 'No autorizado: se requiere sesión AAL2 y correo de administrador.'
      USING ERRCODE = '42501';
  END IF;

  DELETE FROM auth.mfa_factors
  WHERE user_id = auth.uid()
    AND factor_type = 'totp';
END;
$$;

-- Solo `authenticated` puede llamarla; `anon` y `PUBLIC` no.
REVOKE ALL ON FUNCTION public.reset_my_totp() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_my_totp() TO authenticated;

-- -------------------------------------------------------------
-- 5) Recarga de la cache de esquema de PostgREST
-- -------------------------------------------------------------
NOTIFY pgrst, 'reload schema';

-- =============================================================
-- Verificacion (ejecutar a mano si se desea)
-- =============================================================
-- select tgname from pg_trigger
--  where tgrelid = 'auth.users'::regclass and not tgisinternal;
-- select policyname, cmd, roles, qual, with_check
--   from pg_policies
--  where (schemaname = 'public' and tablename = 'certificates')
--     or (schemaname = 'storage' and tablename = 'objects');
-- select has_function_privilege('anon', 'public.reset_my_totp()', 'EXECUTE') as anon_puede,
--        has_function_privilege('authenticated', 'public.reset_my_totp()', 'EXECUTE') as authenticated_puede;

-- =============================================================
-- REVERSION (solo si hay que deshacer; ejecutar a mano)
-- =============================================================
-- DROP TRIGGER IF EXISTS ensure_admin_only_signup ON auth.users;
-- DROP FUNCTION IF EXISTS public.check_admin_email_before_signup();
-- DROP FUNCTION IF EXISTS public.reset_my_totp();
--
-- DROP POLICY IF EXISTS "Admin write certificates" ON public.certificates;
-- CREATE POLICY "Allow authenticated full access on certificates"
--   ON public.certificates
--   FOR ALL
--   TO authenticated
--   USING (true)
--   WITH CHECK (true);
--
-- DROP POLICY IF EXISTS "Admin upload portfolio-assets" ON storage.objects;
-- DROP POLICY IF EXISTS "Admin update portfolio-assets" ON storage.objects;
-- DROP POLICY IF EXISTS "Admin delete portfolio-assets" ON storage.objects;
-- CREATE POLICY "Authenticated upload portfolio-assets"
--   ON storage.objects FOR INSERT
--   WITH CHECK (bucket_id = 'portfolio-assets' and auth.role() = 'authenticated');
-- CREATE POLICY "Authenticated update portfolio-assets"
--   ON storage.objects FOR UPDATE
--   USING (bucket_id = 'portfolio-assets' and auth.role() = 'authenticated');
-- CREATE POLICY "Authenticated delete portfolio-assets"
--   ON storage.objects FOR DELETE
--   USING (bucket_id = 'portfolio-assets' and auth.role() = 'authenticated');
--
-- NOTIFY pgrst, 'reload schema';
