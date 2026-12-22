-- AI-Powered Customer Support Chatbot & Ticket Management System
-- Run this script once in the Supabase SQL Editor.

create extension if not exists vector;

-- 1. Knowledge base documents (parent metadata)
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_name text not null,
  file_type text not null,
  chunk_count int not null default 0,
  created_at timestamptz not null default now()
);

-- 2. Document chunks with 384-dim embeddings (BAAI/bge-small-en-v1.5)
create table if not exists document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents(id) on delete cascade,
  content text not null,
  chunk_index int not null,
  embedding vector(384) not null,
  created_at timestamptz not null default now()
);

create index if not exists document_chunks_embedding_idx
  on document_chunks using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

-- 3. Conversations
create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  customer_name text,
  customer_email text,
  status text not null default 'active' check (status in ('active', 'escalated', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Messages
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender text not null check (sender in ('customer', 'ai', 'agent')),
  content text not null,
  needs_human boolean not null default false,
  sources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_idx
  on messages(conversation_id, created_at);

-- 5. Support tickets (unique conversation_id prevents duplicates)
create table if not exists tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number text unique not null,
  conversation_id uuid unique not null references conversations(id) on delete cascade,
  customer_name text not null,
  customer_email text not null,
  subject text not null,
  category text not null check (category in ('Billing', 'Technical', 'Account', 'Orders', 'Feature Request', 'General')),
  priority text not null check (priority in ('Low', 'Medium', 'High', 'Critical')),
  status text not null default 'Open' check (status in ('Open', 'In Progress', 'Resolved', 'Closed')),
  ai_summary text not null,
  assigned_to text,
  internal_notes text,
  notification_sent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tickets_status_priority_idx
  on tickets(status, priority, created_at desc);

-- 6. Vector similarity search RPC
create or replace function match_documents (
  query_embedding vector(384),
  match_threshold float default 0.35,
  match_count int default 4
)
returns table (
  id uuid,
  document_id uuid,
  content text,
  similarity float
)
language sql stable
as $$
  select
    dc.id,
    dc.document_id,
    dc.content,
    1 - (dc.embedding <=> query_embedding) as similarity
  from document_chunks dc
  where 1 - (dc.embedding <=> query_embedding) > match_threshold
  order by dc.embedding <=> query_embedding
  limit match_count;
$$;
