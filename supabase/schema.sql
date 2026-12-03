-- Ateliê de Projetos: esquema do banco (Supabase / Postgres)
-- Rode este arquivo inteiro uma vez no SQL Editor do Supabase.
-- Cada linha pertence a um usuário (user_id) e a segurança por linha (RLS)
-- garante que só a dona dos dados consegue ler ou alterar.

create extension if not exists pgcrypto;

-- Catálogo do portfólio
create table if not exists tipos_entrega (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  cor text not null default '#1f6f78',
  etapas_sugeridas text[] not null default '{}',
  ordem int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists clientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  tipo text not null default 'instituicao' check (tipo in ('pessoa','instituicao','empresa','interno')),
  documento text,
  email text,
  telefone text,
  cidade text,
  site text,
  status text not null default 'ativo' check (status in ('ativo','arquivado')),
  notas text,
  created_at timestamptz not null default now()
);

create table if not exists contatos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  cliente_id uuid not null references clientes on delete cascade,
  nome text not null,
  papel text,
  email text,
  telefone text,
  created_at timestamptz not null default now()
);

create table if not exists projetos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  cliente_id uuid not null references clientes on delete cascade,
  tipo_entrega_id uuid references tipos_entrega on delete set null,
  titulo text not null,
  descricao text,
  status text not null default 'ideia'
    check (status in ('ideia','proposta','aprovado','andamento','pausado','concluido','cancelado')),
  prioridade text not null default 'media' check (prioridade in ('alta','media','baixa')),
  inicio date,
  fim_previsto date,
  fim_real date,
  valor_total numeric(12,2),
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists etapas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  projeto_id uuid not null references projetos on delete cascade,
  nome text not null,
  ordem int not null default 0,
  inicio date,
  prazo date,
  status text not null default 'a_fazer' check (status in ('a_fazer','fazendo','feita')),
  created_at timestamptz not null default now()
);

create table if not exists entregas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  projeto_id uuid not null references projetos on delete cascade,
  etapa_id uuid not null references etapas on delete cascade,
  tipo_entrega_id uuid references tipos_entrega on delete set null,
  titulo text not null,
  prazo date,
  entregue_em date,
  status text not null default 'a_fazer' check (status in ('a_fazer','revisao','aprovada','entregue')),
  link text,
  valor numeric(12,2),
  created_at timestamptz not null default now()
);

-- Financeiro: cada parcela acompanha a nota fiscal e o recebimento
create table if not exists parcelas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  projeto_id uuid not null references projetos on delete cascade,
  entrega_id uuid references entregas on delete set null,
  descricao text not null,
  valor numeric(12,2) not null default 0,
  emitir_nf_ate date,
  nf_emitida_em date,
  nf_numero text,
  nf_link text,
  recebimento_previsto date,
  recebido_em date,
  valor_recebido numeric(12,2),
  created_at timestamptz not null default now()
);

-- Agenda: eventos manuais (os prazos de etapas, entregas e parcelas entram sozinhos)
create table if not exists eventos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  projeto_id uuid references projetos on delete set null,
  titulo text not null,
  data date not null,
  hora time,
  tipo text not null default 'reuniao' check (tipo in ('reuniao','lembrete','prazo','outro')),
  notas text,
  created_at timestamptz not null default now()
);

create table if not exists registros_horas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  projeto_id uuid not null references projetos on delete cascade,
  etapa_id uuid references etapas on delete set null,
  entrega_id uuid references entregas on delete set null,
  data date not null default current_date,
  horas numeric(6,2) not null check (horas > 0),
  descricao text,
  created_at timestamptz not null default now()
);

create table if not exists anexos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  projeto_id uuid not null references projetos on delete cascade,
  entrega_id uuid references entregas on delete set null,
  nome text not null,
  url text not null,
  tipo text not null default 'outro' check (tipo in ('contrato','briefing','referencia','final','outro')),
  created_at timestamptz not null default now()
);

create table if not exists notas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  projeto_id uuid not null references projetos on delete cascade,
  texto text not null,
  created_at timestamptz not null default now()
);

-- Segurança por linha: cada usuária só vê e altera o que é seu
do $$
declare t text;
begin
  foreach t in array array['tipos_entrega','clientes','contatos','projetos','etapas','entregas',
                           'parcelas','eventos','registros_horas','anexos','notas']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "dona" on %I', t);
    execute format('create policy "dona" on %I for all to authenticated
                    using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create index if not exists %I on %I (user_id)', t || '_user_idx', t);
  end loop;
end $$;
