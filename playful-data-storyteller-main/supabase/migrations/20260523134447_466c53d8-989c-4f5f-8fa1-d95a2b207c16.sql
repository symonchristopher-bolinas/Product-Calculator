DROP POLICY IF EXISTS "authenticated read allowed_emails" ON public.allowed_emails;

CREATE POLICY "admins or self read allowed_emails" ON public.allowed_emails
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR lower(email) = lower(coalesce((auth.jwt() ->> 'email'), ''))
  );