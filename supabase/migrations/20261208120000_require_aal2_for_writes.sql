-- =============================================================
-- (OPCIONAL) Exigir AAL2 (doble factor / TOTP) para escribir.
--
-- ESTA MIGRACION ES OPCIONAL: no se aplica automaticamente. El owner
-- la ejecuta a mano desde el SQL Editor de Supabase si decide que
-- la quiere. Esta en un archivo aparte precisamente para que el
-- merge de este PR no cambie el comportamiento de escritura.
--
-- Motivo: hoy las politicas de escritura solo comprueban que el
-- correo del token este en `public.admin_emails`. Con la contrasena
-- sola (sesion `aal1`) ya se puede escribir en las tablas y en el
-- bucket. Anadir `(auth.jwt() ->> 'aal') = 'aal2'` obliga a haber
-- pasado el segundo factor.
--
-- RIESGO (leer antes de aplicar):
--   Cualquier flujo del panel de administracion que escriba usando
--   una sesion `aal1` (es decir, sesion iniciada solo con correo y
--   contrasena, sin TOTP) dejaria de funcionar y receberia un error
--   de permisos. El panel exige el TOTP antes de mostrar la
--   administracion, y el sitio publico solo lee, asi que en teoria
--   no deberia afectar a nada; pero conviene comprobar el flujo de
--   escritura del panel tras aplicar la migracion.
--
-- El sitio publico (este repositorio) no escribe: solo lee con la
-- clave publicable. Esta migracion no le afecta.
--
-- Es idempotente: se puede ejecutar varias veces sin error.
-- No borra ni modifica datos de usuario.
--
-- La funcion `public.reset_my_totp()` NO se toca: ya exige AAL2.
-- =============================================================

-- -------------------------------------------------------------
-- Helper: la comprobacion de AAL2 se repite en cada politica.
-- Se escribe literal (no como funcion) para que las politicas
-- sigan siendo autonomas y no dependan de permisos sobre el
-- esquema `auth`.
-- -------------------------------------------------------------

-- -------------------------------------------------------------
-- 1) `public.certificates`: escritura solo para admins con AAL2
-- -------------------------------------------------------------
-- Se conserva "Allow public read access on certificates" (SELECT
-- para todo el mundo); solo se sustituye la politica de escritura.
DROP POLICY IF EXISTS "Admin write certificates"
  ON public.certificates;

CREATE POLICY "Admin write certificates"
  ON public.certificates
  FOR ALL
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  )
  WITH CHECK (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

-- -------------------------------------------------------------
-- 2) `storage.objects`: escritura en el bucket solo con AAL2
-- -------------------------------------------------------------
-- Se conserva "Public read portfolio-assets" (SELECT).
DROP POLICY IF EXISTS "Admin upload portfolio-assets" ON storage.objects;
DROP POLICY IF EXISTS "Admin update portfolio-assets" ON storage.objects;
DROP POLICY IF EXISTS "Admin delete portfolio-assets" ON storage.objects;

CREATE POLICY "Admin upload portfolio-assets"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'portfolio-assets'
    AND (auth.jwt() ->> 'aal') = 'aal2'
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
    AND (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  )
  WITH CHECK (
    bucket_id = 'portfolio-assets'
    AND (auth.jwt() ->> 'aal') = 'aal2'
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
    AND (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

-- -------------------------------------------------------------
-- 3) Tablas del sitio: escritura solo con AAL2
-- -------------------------------------------------------------
-- Las politicas de lectura publica ("Public read ...") se conservan:
-- el sitio publico sigue leyendo igual.
--
-- Todas estas politicas son `FOR ALL`, asi que se reescriben con
-- `USING` y `WITH CHECK` explicitos para que la comprobacion de
-- AAL2 se aplique tanto al leer filas existentes como al
-- insertar/actualizar.

-- `public.cards`
DROP POLICY IF EXISTS "Admin write cards" ON public.cards;
CREATE POLICY "Admin write cards"
  ON public.cards
  FOR ALL
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  )
  WITH CHECK (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

-- `public.content_blocks`
DROP POLICY IF EXISTS "Admin write content_blocks" ON public.content_blocks;
CREATE POLICY "Admin write content_blocks"
  ON public.content_blocks
  FOR ALL
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  )
  WITH CHECK (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

-- `public.hero_content`
DROP POLICY IF EXISTS "Admin write hero_content" ON public.hero_content;
CREATE POLICY "Admin write hero_content"
  ON public.hero_content
  FOR ALL
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  )
  WITH CHECK (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

-- `public.info_sections`
DROP POLICY IF EXISTS "Admin write info_sections" ON public.info_sections;
CREATE POLICY "Admin write info_sections"
  ON public.info_sections
  FOR ALL
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  )
  WITH CHECK (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

-- `public.project_content`
DROP POLICY IF EXISTS "Admin write project_content" ON public.project_content;
CREATE POLICY "Admin write project_content"
  ON public.project_content
  FOR ALL
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  )
  WITH CHECK (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

-- `public.projects_meta`
DROP POLICY IF EXISTS "Admin write projects_meta" ON public.projects_meta;
CREATE POLICY "Admin write projects_meta"
  ON public.projects_meta
  FOR ALL
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  )
  WITH CHECK (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

-- `public.site_settings`
DROP POLICY IF EXISTS "Admin write site_settings" ON public.site_settings;
CREATE POLICY "Admin write site_settings"
  ON public.site_settings
  FOR ALL
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  )
  WITH CHECK (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

-- -------------------------------------------------------------
-- 4) `public.contact_submissions`: leer y borrar solo con AAL2
-- -------------------------------------------------------------
-- La escritura la hace el backend con la clave de servicio (que
-- ignora RLS), asi que aqui no hay politica de INSERT.
DROP POLICY IF EXISTS "Admin read contact_submissions" ON public.contact_submissions;
DROP POLICY IF EXISTS "Admin delete contact_submissions" ON public.contact_submissions;

CREATE POLICY "Admin read contact_submissions"
  ON public.contact_submissions
  FOR SELECT
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

CREATE POLICY "Admin delete contact_submissions"
  ON public.contact_submissions
  FOR DELETE
  USING (
    (auth.jwt() ->> 'aal') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.admin_emails
      WHERE admin_emails.email = (auth.jwt() ->> 'email')
    )
  );

-- -------------------------------------------------------------
-- 5) Recarga de la cache de esquema de PostgREST
-- -------------------------------------------------------------
NOTIFY pgrst, 'reload schema';

-- =============================================================
-- Verificacion (ejecutar a mano si se desea)
-- =============================================================
-- select policyname, cmd, qual, with_check
--   from pg_policies
--  where schemaname = 'public'
--    and policyname like 'Admin write%'
--    or (schemaname = 'storage' and tablename = 'objects')
--    or (schemaname = 'public' and tablename = 'contact_submissions');
--
-- Con una sesion aal1 (correo + contrasena, sin TOTP) la escritura
-- deberia fallar; con una sesion aal2 deberia funcionar.
