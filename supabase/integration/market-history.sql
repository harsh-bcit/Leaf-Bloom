-- Run once in the Supabase SQL Editor before releasing the application.
-- Requires PostgreSQL 15+ (security_invoker). No source table or policy changes.
BEGIN;
CREATE OR REPLACE VIEW public.lb_market_history_v1 WITH (security_invoker=true) AS
WITH live_input AS (
 SELECT l.*,to_jsonb(l) AS attrs FROM public.mandi_live_records l WHERE modal_quintal>0
), live AS (
 SELECT DISTINCT ON (price_date,commodity_key,m,v,g) x.* FROM (
 SELECT l.*,lower(trim(market_name)) m,lower(trim(coalesce(variety,''))) v,
 lower(trim(coalesce(grade,''))) g FROM live_input l
 -- Existing legacy sync table is scoped to Gurgaon. Honor explicit location when present.
 WHERE lower(trim(coalesce(attrs->>'state',attrs->>'state_name','Haryana')))='haryana'
 AND lower(trim(coalesce(attrs->>'district',attrs->>'district_name','Gurgaon'))) IN ('gurgaon','gurugram')
 ) x ORDER BY price_date,commodity_key,m,v,g,last_fetched_at DESC NULLS LAST,id DESC
), hist AS (
 SELECT h.*,lower(trim(market_name)) m,lower(trim(variety)) v,lower(trim(grade)) g
 FROM public.agmarknet_market_history h WHERE state='Haryana' AND district='Gurgaon'
), joined AS (
 SELECT price_date,commodity_key,m,v,g,'Haryana'::text state,'Gurgaon'::text district,
 coalesce(l.commodity_name,h.commodity_name) commodity_name,coalesce(l.commodity_group,h.commodity_group) commodity_group,
 coalesce(l.market_name,h.market_name) market_label, CASE WHEN l.id IS NULL THEN h.variety ELSE coalesce(l.variety,'') END variety_label,
 CASE WHEN l.id IS NULL THEN h.grade ELSE coalesce(l.grade,'') END grade_label,
 l.id IS NOT NULL is_live,
 CASE WHEN l.id IS NULL THEN h.min_quintal ELSE l.min_quintal END min_quintal,
 CASE WHEN l.id IS NULL THEN h.max_quintal ELSE l.max_quintal END max_quintal,
 coalesce(l.modal_quintal,h.modal_quintal) modal_quintal,l.last_fetched_at,
 CASE WHEN l.id IS NULL THEN 'agmarknet-market-history' ELSE 'data.gov.in' END source,
 (l.id IS NOT NULL AND h.price_date IS NOT NULL AND
 (l.min_quintal,l.max_quintal,l.modal_quintal) IS DISTINCT FROM (h.min_quintal,h.max_quintal,h.modal_quintal)) conflict,
 h.min_quintal historical_min,h.max_quintal historical_max,h.modal_quintal historical_modal
 FROM hist h FULL JOIN live l USING(price_date,commodity_key,m,v,g)
 WHERE price_date <= (now() AT TIME ZONE 'Asia/Kolkata')::date
)
SELECT price_date,state,district,commodity_key,commodity_name,commodity_group,
 first_value(market_label) OVER series AS market_name,first_value(variety_label) OVER series AS variety,
 first_value(grade_label) OVER series AS grade,min_quintal,max_quintal,modal_quintal,last_fetched_at,source,
 conflict,historical_min,historical_max,historical_modal
FROM joined WINDOW series AS (PARTITION BY state,district,commodity_key,m,v,g ORDER BY is_live DESC,price_date DESC);

CREATE OR REPLACE VIEW public.lb_market_preview_v1 WITH (security_invoker=true) AS
SELECT r.* FROM (SELECT h.*,row_number() OVER (
 PARTITION BY state,district,commodity_key,market_name,variety,grade ORDER BY price_date DESC) AS rn
 FROM public.lb_market_history_v1 h) r WHERE rn<=12;

CREATE OR REPLACE VIEW public.lb_district_preview_v1 WITH (security_invoker=true) AS
SELECT r.* FROM (SELECT d.*,row_number() OVER (PARTITION BY commodity_key ORDER BY price_date DESC,market_name) AS preview_rank
FROM public.mandi_records d WHERE modal_quintal>0 AND price_date <= (now() AT TIME ZONE 'Asia/Kolkata')::date) r WHERE preview_rank<=12;

REVOKE ALL ON public.lb_market_history_v1,public.lb_market_preview_v1,public.lb_district_preview_v1 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.lb_market_history_v1,public.lb_market_preview_v1,public.lb_district_preview_v1 TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
-- Read-only checks. The duplicate query should return no rows.
SELECT source,count(*) FROM public.lb_market_history_v1 GROUP BY source;
SELECT price_date,state,district,commodity_key,market_name,variety,grade,count(*) FROM public.lb_market_history_v1
GROUP BY 1,2,3,4,5,6,7 HAVING count(*)>1;
SELECT * FROM public.lb_market_history_v1 WHERE conflict ORDER BY price_date DESC;
