-- Run in Supabase SQL Editor. An orphaned key aborts the transaction.
begin;
do $$
begin
  if to_regprocedure('public.lb_reconcile_government_products()') is null then
    raise exception 'Missing reconciliation function';
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.retail_products'::regclass
                 and conname = 'retail_products_master_fk') then
    alter table public.retail_products add constraint retail_products_master_fk
      foreign key (commodity_key) references public.products(product_key) on delete restrict;
  end if;
end $$;
select cron.schedule('lb-reconcile-product-links', '7,37 * * * *',
                     $$select public.lb_reconcile_government_products();$$);
commit;

select jobid, jobname, schedule, active from cron.job order by jobid;
select pg_get_constraintdef(oid) from pg_constraint
where conrelid = 'public.retail_products'::regclass and conname = 'retail_products_master_fk';
-- Inspect database-side ingestion and recent runs after the first scheduled execution.
select pg_get_functiondef(oid) from pg_proc
where pronamespace = 'public'::regnamespace and proname = 'save_mandi_live_records';
select d.start_time, d.status, d.return_message from cron.job_run_details d
join cron.job j using (jobid) where j.jobname = 'lb-reconcile-product-links'
order by d.start_time desc limit 5;
