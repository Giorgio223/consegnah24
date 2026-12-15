-- Eseguire una sola volta nel Supabase SQL Editor PRIMA del deploy.
-- Dati di fatturazione richiesti dal cliente (null = fattura non richiesta).
alter table public.orders add column if not exists invoice_data jsonb;
