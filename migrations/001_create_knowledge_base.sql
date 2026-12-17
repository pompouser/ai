create table if not exists documents (
  id uuid primary key,
  filename text not null,
  mime text not null,
  byte_size integer not null,
  extracted_text text not null,
  file_base64 text not null,
  created_at timestamptz not null default now()
);

create table if not exists answers (
  id uuid primary key,
  question text not null,
  mode text not null,
  answer_text text not null,
  covered boolean not null,
  model_used boolean not null,
  download_name text,
  download_mime text,
  download_base64 text,
  created_at timestamptz not null default now()
);

create index if not exists answers_created_at_idx on answers (created_at desc);
