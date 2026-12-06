CREATE TABLE IF NOT EXISTS "debts" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" uuid NOT NULL,
  "name" text NOT NULL,
  "lender" text DEFAULT '' NOT NULL,
  "category" text DEFAULT 'installment' NOT NULL,
  "monthly_amount" numeric(12, 2) NOT NULL,
  "total_amount" numeric(12, 2),
  "due_day" integer DEFAULT 1 NOT NULL,
  "record_expense" boolean DEFAULT true NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "debts_user_idx" ON "debts" USING btree ("user_id");

CREATE TABLE IF NOT EXISTS "debt_payments" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" uuid NOT NULL,
  "debt_id" integer NOT NULL REFERENCES "debts" ("id") ON DELETE CASCADE,
  "ym" text NOT NULL,
  "amount" numeric(12, 2) NOT NULL,
  "paid_at" date NOT NULL,
  "tx_id" integer,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "debt_payments_debt_ym_uq" ON "debt_payments" USING btree ("debt_id", "ym");
CREATE INDEX IF NOT EXISTS "debt_payments_user_ym_idx" ON "debt_payments" USING btree ("user_id", "ym");
