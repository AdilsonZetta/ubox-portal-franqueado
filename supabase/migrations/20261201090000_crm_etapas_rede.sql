-- Os identificadores das etapas continuam estáveis nos leads e nos indicadores.
create function app.crm_funil_valido(funil jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(funil) = 'object'
    and jsonb_typeof(funil->'nomes') = 'object'
    and jsonb_typeof(funil->'ordem') = 'array'
  then funil - array['nomes', 'ordem'] = '{}'::jsonb
    and (funil->'nomes') ?& array['novo', 'contato', 'visita', 'proposta', 'ganho', 'perdido']
    and (funil->'nomes') - array['novo', 'contato', 'visita', 'proposta', 'ganho', 'perdido'] = '{}'::jsonb
    and not exists (
      select 1 from jsonb_each(funil->'nomes') as nome
      where jsonb_typeof(nome.value) <> 'string'
        or char_length(nome.value #>> '{}') > 40
        or (nome.value #>> '{}') !~ '^[^[:cntrl:]]*[^[:space:][:cntrl:]][^[:cntrl:]]*$'
    )
    and jsonb_array_length(funil->'ordem') = 3
    and (funil->'ordem') @> '["contato", "visita", "proposta"]'::jsonb
  else false end
$$;

revoke execute on function app.crm_funil_valido(jsonb) from public, anon;
grant execute on function app.crm_funil_valido(jsonb) to authenticated, service_role;

alter table public.crm_config add column funil jsonb
  constraint crm_config_funil_valido check (funil is null or app.crm_funil_valido(funil));
