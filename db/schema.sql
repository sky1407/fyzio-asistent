CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE TABLE IF NOT EXISTS patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL CHECK (length(first_name) BETWEEN 1 AND 100),
  last_name text NOT NULL CHECK (length(last_name) BETWEEN 1 AND 100),
  birth_year int CHECK (birth_year BETWEEN 1900 AND 2100),
  sex text CHECK (sex IN ('F', 'M')),
  height_cm numeric(5, 1) CHECK (height_cm BETWEEN 50 AND 250),
  weight_kg numeric(5, 1) CHECK (weight_kg BETWEEN 10 AND 400),
  occupation text NOT NULL DEFAULT '',
  work_type text CHECK (work_type IN ('sedava', 'stojaca', 'manualna_lahka', 'manualna_tazka', 'zmiesana')),
  activity_level text CHECK (activity_level IN ('nizka', 'stredna', 'vysoka')),
  diagnoses text NOT NULL DEFAULT '',
  limitations text NOT NULL DEFAULT '',
  goals text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS patients_name_idx ON patients (last_name, first_name);

CREATE TABLE IF NOT EXISTS exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '',
  target text NOT NULL DEFAULT '',
  video_url text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  content text NOT NULL CHECK (length(content) BETWEEN 1 AND 100000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS plans_patient_idx ON plans (patient_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid REFERENCES patients (id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS conversations_patient_idx ON conversations (patient_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'model')),
  content text NOT NULL CHECK (length(content) BETWEEN 1 AND 100000),
  revision int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE messages ADD COLUMN IF NOT EXISTS revision int NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS messages_conversation_idx ON messages (conversation_id, created_at);

CREATE TABLE IF NOT EXISTS massages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  areas text[] NOT NULL CHECK (
    cardinality(areas) BETWEEN 1 AND 8
    AND areas <@ ARRAY['ruky', 'nohy', 'tvar', 'krcna_chrbtica', 'chrbat', 'brucho', 'hrudnik', 'celotelova']::text[]
  ),
  pressure int NOT NULL DEFAULT 3 CHECK (pressure BETWEEN 1 AND 5),
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS massages_patient_idx ON massages (patient_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_uq ON users (lower(email));

ALTER TABLE patients ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES users (id) ON DELETE CASCADE;

ALTER TABLE exercises ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES users (id) ON DELETE CASCADE;

ALTER TABLE conversations ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES users (id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS patients_user_idx ON patients (user_id, last_name, first_name);

CREATE INDEX IF NOT EXISTS conversations_user_idx ON conversations (user_id, patient_id, updated_at DESC);

DROP INDEX IF EXISTS exercises_name_uq;

CREATE UNIQUE INDEX IF NOT EXISTS exercises_user_name_uq ON exercises (user_id, lower(name));

ALTER TABLE exercises ADD COLUMN IF NOT EXISTS video_pathname text CHECK (length(video_pathname) <= 500);
