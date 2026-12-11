CREATE TABLE public.product_catalog (slug text PRIMARY KEY, name text NOT NULL, monthly_usd integer NOT NULL CHECK(monthly_usd>0), annual_usd integer NOT NULL CHECK(annual_usd>0), sales_enabled boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.product_catalog TO anon, authenticated; GRANT ALL ON public.product_catalog TO service_role;
ALTER TABLE public.product_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public product prices" ON public.product_catalog FOR SELECT TO anon, authenticated USING(true);
INSERT INTO public.product_catalog(slug,name,monthly_usd,annual_usd) VALUES ('technology','Technology',49,490),('agritech','AgriTech',29,290),('real-estate','Real Estate',49,490),('logistics','Logistics',79,790),('intelligence','Intelligence',39,390),('innovation-lab','Innovation Lab',29,290);
CREATE TABLE public.product_workspaces (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL, name text NOT NULL DEFAULT 'My workspace', created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_id));
GRANT SELECT,INSERT,UPDATE ON public.product_workspaces TO authenticated; GRANT ALL ON public.product_workspaces TO service_role;
ALTER TABLE public.product_workspaces ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owners manage workspace" ON public.product_workspaces FOR ALL TO authenticated USING(owner_id=(select auth.uid())) WITH CHECK(owner_id=(select auth.uid()));
CREATE TABLE public.product_workspace_members (workspace_id uuid NOT NULL REFERENCES public.product_workspaces(id) ON DELETE CASCADE, user_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(workspace_id,user_id));
GRANT SELECT ON public.product_workspace_members TO authenticated; GRANT ALL ON public.product_workspace_members TO service_role;
ALTER TABLE public.product_workspace_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read own assignment" ON public.product_workspace_members FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE INDEX product_members_user_idx ON public.product_workspace_members(user_id,workspace_id);
CREATE TABLE public.product_subscriptions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.product_workspaces(id), product_slug text NOT NULL REFERENCES public.product_catalog(slug), stripe_customer_id text NOT NULL, stripe_subscription_id text NOT NULL UNIQUE, environment text NOT NULL CHECK(environment IN ('sandbox','live')), status text NOT NULL DEFAULT 'incomplete', paid_through timestamptz, cancel_at_period_end boolean NOT NULL DEFAULT false, billing_interval text NOT NULL DEFAULT 'month', updated_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.product_subscriptions TO authenticated; GRANT ALL ON public.product_subscriptions TO service_role;
ALTER TABLE public.product_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "workspace subscription visibility" ON public.product_subscriptions FOR SELECT TO authenticated USING(workspace_id IN (SELECT id FROM public.product_workspaces WHERE owner_id=(select auth.uid())) OR workspace_id IN (SELECT workspace_id FROM public.product_workspace_members WHERE user_id=(select auth.uid())));
CREATE INDEX product_subscriptions_workspace_idx ON public.product_subscriptions(workspace_id,product_slug,environment);
CREATE TABLE public.stripe_checkout_links (session_id text PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES public.product_workspaces(id), user_id uuid NOT NULL, product_slug text NOT NULL REFERENCES public.product_catalog(slug), environment text NOT NULL CHECK(environment IN ('sandbox','live')), billing_interval text NOT NULL CHECK(billing_interval IN ('month','year')), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.stripe_checkout_links TO authenticated; GRANT ALL ON public.stripe_checkout_links TO service_role;
ALTER TABLE public.stripe_checkout_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own checkout visibility" ON public.stripe_checkout_links FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE INDEX stripe_checkout_user_idx ON public.stripe_checkout_links(user_id,created_at DESC);
CREATE TABLE public.stripe_processed_events (event_id text PRIMARY KEY, event_type text NOT NULL, environment text NOT NULL, processed_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.stripe_processed_events TO service_role;
ALTER TABLE public.stripe_processed_events ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.billing_test_accounts (user_id uuid PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.billing_test_accounts TO authenticated; GRANT ALL ON public.billing_test_accounts TO service_role;
ALTER TABLE public.billing_test_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "test account visibility" ON public.billing_test_accounts FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
ALTER TABLE public.user_preferences ADD COLUMN reduced_motion boolean NOT NULL DEFAULT false, ADD COLUMN sound_enabled boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.can_use_product(_slug text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT public.has_role(auth.uid(),'admin') OR private.is_division_admin(auth.uid(),_slug) OR (public.has_role(auth.uid(),'staff') AND EXISTS(SELECT 1 FROM public.user_divisions WHERE user_id=auth.uid() AND division_slug=_slug)) OR EXISTS(SELECT 1 FROM public.product_subscriptions s JOIN public.product_workspaces w ON w.id=s.workspace_id WHERE s.product_slug=_slug AND s.status='active' AND s.paid_through>now() AND (s.environment='live' OR (s.environment='sandbox' AND EXISTS(SELECT 1 FROM public.billing_test_accounts WHERE user_id=auth.uid()))) AND (w.owner_id=auth.uid() OR EXISTS(SELECT 1 FROM public.product_workspace_members m WHERE m.workspace_id=w.id AND m.user_id=auth.uid())))
$$;
REVOKE ALL ON FUNCTION public.can_use_product(text) FROM public,anon; GRANT EXECUTE ON FUNCTION public.can_use_product(text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION private.has_division_access(_user_id uuid,_slug text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT _user_id=auth.uid() AND public.can_use_product(_slug) $$;
REVOKE ALL ON FUNCTION private.has_division_access(uuid,text) FROM public,anon; GRANT EXECUTE ON FUNCTION private.has_division_access(uuid,text) TO authenticated,service_role;
DO $$ DECLARE r record; BEGIN
FOR r IN SELECT * FROM (VALUES
('tech_projects','technology'),('tech_tasks','technology'),('integrations','technology'),('automation_rules','technology'),('deployments','technology'),('project_invoices','technology'),('release_notes','technology'),
('farmers','agritech'),('fields','agritech'),('field_images','agritech'),('sensor_data','agritech'),('yield_predictions','agritech'),('agri_alerts','agritech'),('cooperatives','agritech'),
('properties','real-estate'),('property_units','real-estate'),('tenants','real-estate'),('investors','real-estate'),('leads','real-estate'),('crm_activities','real-estate'),('maintenance_requests','real-estate'),('property_analytics','real-estate'),
('shipments','logistics'),('drivers','logistics'),('vehicles','logistics'),('routes','logistics'),('delivery_proofs','logistics'),
('datasets','intelligence'),('models','intelligence'),('predictions','intelligence'),('model_runs','intelligence'),('ai_chat_messages','intelligence'),
('ideas','innovation-lab'),('idea_votes','innovation-lab'),('idea_comments','innovation-lab'),('prototypes','innovation-lab'),('partners','innovation-lab'),('experiments','innovation-lab'),('innovation_submissions','innovation-lab'),('mvp_checklist_items','innovation-lab'),('demo_days','innovation-lab'),('demo_day_slots','innovation-lab')
) AS x(t,d) LOOP
IF to_regclass('public.'||r.t) IS NOT NULL THEN
EXECUTE format('CREATE POLICY "paid product required" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((select public.can_use_product(%L))) WITH CHECK ((select public.can_use_product(%L)))',r.t,r.d,r.d);
END IF;
END LOOP;
END $$;
CREATE POLICY "paid messages required" ON public.messages AS RESTRICTIVE FOR ALL TO authenticated USING(public.can_use_product(division)) WITH CHECK(public.can_use_product(division));
CREATE POLICY "paid library required" ON public.document_library AS RESTRICTIVE FOR ALL TO authenticated USING(public.can_use_product(division)) WITH CHECK(public.can_use_product(division));
CREATE POLICY "paid project documents required" ON public.documents AS RESTRICTIVE FOR ALL TO authenticated USING(public.can_use_product(COALESCE(division,'technology'))) WITH CHECK(public.can_use_product(COALESCE(division,'technology')));
CREATE POLICY "paid projects required" ON public.projects AS RESTRICTIVE FOR ALL TO authenticated USING(public.can_use_product(CASE WHEN type::text IN ('technology','agritech','real-estate','logistics','intelligence','innovation-lab') THEN type::text ELSE 'technology' END)) WITH CHECK(public.can_use_product(CASE WHEN type::text IN ('technology','agritech','real-estate','logistics','intelligence','innovation-lab') THEN type::text ELSE 'technology' END));
CREATE POLICY "paid tasks required" ON public.tasks AS RESTRICTIVE FOR ALL TO authenticated USING(EXISTS(SELECT 1 FROM public.projects p WHERE p.id=project_id)) WITH CHECK(EXISTS(SELECT 1 FROM public.projects p WHERE p.id=project_id));
CREATE POLICY "paid private storage required" ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated USING(CASE WHEN bucket_id IN ('property-images','lease-documents') THEN public.can_use_product('real-estate') WHEN bucket_id='pod-photos' THEN public.can_use_product('logistics') WHEN bucket_id='field-images' THEN public.can_use_product('agritech') WHEN bucket_id='prototype-images' THEN public.can_use_product('innovation-lab') WHEN bucket_id IN ('tech-project-documents','project-documents') THEN public.can_use_product('technology') WHEN bucket_id='document-library' THEN EXISTS(SELECT 1 FROM public.document_library d WHERE d.file_path=name AND public.can_use_product(d.division)) ELSE true END) WITH CHECK(CASE WHEN bucket_id IN ('property-images','lease-documents') THEN public.can_use_product('real-estate') WHEN bucket_id='pod-photos' THEN public.can_use_product('logistics') WHEN bucket_id='field-images' THEN public.can_use_product('agritech') WHEN bucket_id='prototype-images' THEN public.can_use_product('innovation-lab') WHEN bucket_id IN ('tech-project-documents','project-documents') THEN public.can_use_product('technology') WHEN bucket_id='document-library' THEN public.can_use_product((storage.foldername(name))[2]) ELSE true END);