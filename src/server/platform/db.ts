import "server-only";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync, type SQLInputValue, type StatementSync } from "node:sqlite";

import { platformConfig } from "@/server/platform/config";
import { hasEncryptionKey } from "@/server/platform/crypto-envelope";
import { hashPassword } from "@/server/platform/password";
import {
  flushWritesToTurso,
  hydrateFromTurso,
  isMutatingSql,
  syncIncrementalFromTurso,
  type CapturedWrite,
} from "@/server/platform/turso-client";
import { appLogger } from "@/server/logging/app-logger";

const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    phone TEXT,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('pebisnis','konsultan','admin')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deleted')),
    created_at TEXT NOT NULL,
    last_login_at TEXT
  );
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX idx_sessions_user ON sessions(user_id);

  CREATE TABLE consultants (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected','suspended')),
    name TEXT NOT NULL,
    title TEXT NOT NULL,
    categories TEXT NOT NULL,
    experience_years INTEGER NOT NULL,
    price_idr INTEGER NOT NULL,
    city TEXT NOT NULL,
    online INTEGER NOT NULL DEFAULT 1,
    in_person INTEGER NOT NULL DEFAULT 0,
    bio TEXT NOT NULL,
    expertise TEXT NOT NULL,
    days TEXT NOT NULL,
    slots TEXT NOT NULL,
    credentials_note TEXT NOT NULL,
    profile_url TEXT,
    rejection_reason TEXT,
    photo BLOB,
    photo_mime TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    verified_at TEXT
  );

  CREATE TABLE bookings (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    consultant_id TEXT NOT NULL,
    category_id TEXT,
    contact_name TEXT NOT NULL,
    topic TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('chat','video','telepon','tatap-muka')),
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    price_idr INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('menunggu_pembayaran','menunggu','dikonfirmasi','selesai','dibatalkan','ditolak','kedaluwarsa')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_bookings_user ON bookings(user_id);
  CREATE INDEX idx_bookings_consultant ON bookings(consultant_id);
  CREATE UNIQUE INDEX uq_booking_slot ON bookings(consultant_id, date, time)
    WHERE status IN ('menunggu_pembayaran','menunggu','dikonfirmasi');

  CREATE TABLE orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    service_id TEXT NOT NULL,
    consultant_id TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    notes TEXT NOT NULL,
    price_idr INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('menunggu_pembayaran','menunggu','diproses','selesai','dibatalkan','ditolak','kedaluwarsa')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_orders_user ON orders(user_id);
  CREATE UNIQUE INDEX uq_order_active ON orders(user_id, service_id)
    WHERE status IN ('menunggu_pembayaran','menunggu','diproses');

  CREATE TABLE invoices (
    id TEXT PRIMARY KEY,
    number TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL CHECK (kind IN ('booking','order')),
    ref_id TEXT NOT NULL,
    description TEXT NOT NULL,
    amount_idr INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('belum_dibayar','dibayar','kedaluwarsa','dikembalikan','dibatalkan')),
    method TEXT CHECK (method IN ('qris','transfer','ewallet')),
    gateway TEXT NOT NULL,
    gateway_reference TEXT,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    paid_at TEXT,
    refunded_at TEXT
  );
  CREATE UNIQUE INDEX uq_invoice_ref ON invoices(kind, ref_id);
  CREATE INDEX idx_invoices_user ON invoices(user_id);

  CREATE TABLE questions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    category TEXT NOT NULL,
    asked_by TEXT NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE TABLE answers (
    id TEXT PRIMARY KEY,
    question_id TEXT NOT NULL,
    consultant_id TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id),
    text TEXT NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_answers_question ON answers(question_id);

  CREATE TABLE conversations (
    id TEXT PRIMARY KEY,
    booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id),
    user_id TEXT NOT NULL REFERENCES users(id),
    consultant_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
    created_at TEXT NOT NULL
  );
  CREATE TABLE messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id TEXT NOT NULL REFERENCES conversations(id),
    sender_user_id TEXT NOT NULL REFERENCES users(id),
    sender_role TEXT NOT NULL CHECK (sender_role IN ('user','consultant','operator')),
    text TEXT NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_messages_conv ON messages(conversation_id, id);
  CREATE TABLE conversation_reads (
    conversation_id TEXT NOT NULL REFERENCES conversations(id),
    user_id TEXT NOT NULL REFERENCES users(id),
    last_read_id INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (conversation_id, user_id)
  );

  CREATE TABLE reviews (
    id TEXT PRIMARY KEY,
    booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id),
    user_id TEXT NOT NULL REFERENCES users(id),
    consultant_id TEXT NOT NULL REFERENCES consultants(id),
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    text TEXT NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_reviews_consultant ON reviews(consultant_id);

  CREATE TABLE notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    channel TEXT NOT NULL CHECK (channel IN ('inapp','email','whatsapp')),
    event TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    link TEXT,
    status TEXT NOT NULL CHECK (status IN ('terkirim','dicatat','gagal')),
    created_at TEXT NOT NULL,
    read_at TEXT
  );
  CREATE INDEX idx_notifications_user ON notifications(user_id, channel, created_at);

  CREATE TABLE reports (
    id TEXT PRIMARY KEY,
    reporter_user_id TEXT NOT NULL REFERENCES users(id),
    target_type TEXT NOT NULL CHECK (target_type IN ('question','answer','message','review','consultant')),
    target_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','dismissed')),
    resolution TEXT,
    resolved_by TEXT REFERENCES users(id),
    created_at TEXT NOT NULL,
    resolved_at TEXT
  );
  CREATE UNIQUE INDEX uq_report_open ON reports(reporter_user_id, target_type, target_id) WHERE status = 'open';

  CREATE TABLE articles (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    excerpt TEXT NOT NULL,
    category TEXT NOT NULL,
    body TEXT NOT NULL,
    published INTEGER NOT NULL DEFAULT 0,
    author_user_id TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    published_at TEXT
  );

  CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_user_id TEXT,
    action TEXT NOT NULL,
    target TEXT,
    detail TEXT,
    created_at TEXT NOT NULL
  );
  `,
  // Toko produk: pesanan produk digital dan fisik. Tabel invoice dibangun ulang karena CHECK jenis tidak dapat diubah.
  `
  CREATE TABLE product_orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    contact_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    has_physical INTEGER NOT NULL CHECK (has_physical IN (0,1)),
    subtotal_idr INTEGER NOT NULL,
    shipping_idr INTEGER NOT NULL,
    total_idr INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('menunggu_pembayaran','diproses','dikirim','selesai','dibatalkan','kedaluwarsa')),
    tracking TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_product_orders_user ON product_orders(user_id);

  CREATE TABLE product_order_items (
    order_id TEXT NOT NULL REFERENCES product_orders(id),
    product_id TEXT NOT NULL,
    title TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('digital','fisik')),
    qty INTEGER NOT NULL CHECK (qty >= 1),
    unit_price_idr INTEGER NOT NULL,
    PRIMARY KEY (order_id, product_id)
  );

  CREATE TABLE invoices_next (
    id TEXT PRIMARY KEY,
    number TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL CHECK (kind IN ('booking','order','product')),
    ref_id TEXT NOT NULL,
    description TEXT NOT NULL,
    amount_idr INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('belum_dibayar','dibayar','kedaluwarsa','dikembalikan','dibatalkan')),
    method TEXT CHECK (method IN ('qris','transfer','ewallet')),
    gateway TEXT NOT NULL,
    gateway_reference TEXT,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    paid_at TEXT,
    refunded_at TEXT
  );
  INSERT INTO invoices_next (id,number,user_id,kind,ref_id,description,amount_idr,status,method,gateway,gateway_reference,created_at,expires_at,paid_at,refunded_at)
    SELECT id,number,user_id,kind,ref_id,description,amount_idr,status,method,gateway,gateway_reference,created_at,expires_at,paid_at,refunded_at FROM invoices ORDER BY rowid;
  DROP TABLE invoices;
  ALTER TABLE invoices_next RENAME TO invoices;
  CREATE UNIQUE INDEX uq_invoice_ref ON invoices(kind, ref_id);
  CREATE INDEX idx_invoices_user ON invoices(user_id);
  `,
  // Katalog toko yang dikelola admin (foto, harga, tautan Shopee) dan penanda salinan produk bawaan.
  `
  CREATE TABLE shop_products (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('template','buku','kemasan','paket')),
    kind TEXT NOT NULL CHECK (kind IN ('digital','fisik')),
    art TEXT NOT NULL,
    price_idr INTEGER NOT NULL CHECK (price_idr > 0),
    summary TEXT NOT NULL,
    highlights TEXT NOT NULL,
    specs TEXT NOT NULL,
    files TEXT NOT NULL,
    badge TEXT,
    shopee_url TEXT,
    photo BLOB,
    photo_mime TEXT,
    published INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0,1)),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `,
  // Toko menjual buku: kategori diganti dan kolom gambar ilustrasi dihapus (sampul dibuat otomatis dari judul).
  `
  CREATE TABLE shop_products_next (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('memulai','keuangan','pemasaran','konsultasi')),
    kind TEXT NOT NULL CHECK (kind IN ('digital','fisik')),
    price_idr INTEGER NOT NULL CHECK (price_idr > 0),
    summary TEXT NOT NULL,
    highlights TEXT NOT NULL,
    specs TEXT NOT NULL,
    files TEXT NOT NULL,
    badge TEXT,
    shopee_url TEXT,
    photo BLOB,
    photo_mime TEXT,
    published INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0,1)),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  INSERT INTO shop_products_next (id,title,category,kind,price_idr,summary,highlights,specs,files,badge,shopee_url,photo,photo_mime,published,sort_order,created_at,updated_at)
    SELECT id,title,CASE WHEN category IN ('memulai','keuangan','pemasaran','konsultasi') THEN category ELSE 'memulai' END,kind,price_idr,summary,highlights,specs,files,badge,shopee_url,photo,photo_mime,published,sort_order,created_at,updated_at FROM shop_products;
  DROP TABLE shop_products;
  ALTER TABLE shop_products_next RENAME TO shop_products;
  `,
  `
  ALTER TABLE consultants ADD COLUMN archived_at TEXT;
  ALTER TABLE consultants ADD COLUMN archive_reason TEXT;
  CREATE TABLE demo_consultant_visibility (
    consultant_id TEXT PRIMARY KEY,
    hidden INTEGER NOT NULL CHECK (hidden IN (0,1))
  );
  CREATE TABLE consulting_services (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    consultant_id TEXT NOT NULL,
    category TEXT NOT NULL,
    price_idr INTEGER NOT NULL CHECK (price_idr > 0),
    lead_time_days INTEGER NOT NULL CHECK (lead_time_days > 0),
    summary TEXT NOT NULL,
    deliverables TEXT NOT NULL,
    needs TEXT NOT NULL,
    published INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0,1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_services_consultant ON consulting_services(consultant_id);
  ALTER TABLE orders ADD COLUMN service_title TEXT;
  UPDATE orders SET service_title = (
    SELECT substr(description, 7) FROM invoices WHERE kind='order' AND ref_id=orders.id
  );
  `,
  // Perlindungan dana (rekening bersama/escrow), pengaturan praktik konsultan, dokumen verifikasi, jadwal pengganti, dan ruang hasil jasa.
  `
  CREATE TABLE consultant_settings (
    consultant_id TEXT PRIMARY KEY REFERENCES consultants(id) ON DELETE CASCADE,
    accepting_clients INTEGER NOT NULL DEFAULT 1 CHECK (accepting_clients IN (0,1)),
    pause_note TEXT NOT NULL DEFAULT '',
    blocked_dates TEXT NOT NULL DEFAULT '[]',
    max_daily_bookings INTEGER NOT NULL DEFAULT 8 CHECK (max_daily_bookings BETWEEN 1 AND 8),
    intake_prompt TEXT NOT NULL DEFAULT '',
    legal_name TEXT NOT NULL DEFAULT '',
    identity_number_masked TEXT NOT NULL DEFAULT '',
    bank_name TEXT NOT NULL DEFAULT '',
    bank_account_number TEXT NOT NULL DEFAULT '',
    bank_account_holder TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE consultant_documents (
    id TEXT PRIMARY KEY,
    consultant_id TEXT NOT NULL REFERENCES consultants(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('ktp','sertifikat','portofolio')),
    label TEXT NOT NULL,
    mime TEXT NOT NULL,
    bytes BLOB NOT NULL,
    size_bytes INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_consultant_docs ON consultant_documents(consultant_id, created_at);

  CREATE TABLE escrow_holds (
    invoice_id TEXT PRIMARY KEY REFERENCES invoices(id) ON DELETE CASCADE,
    consultant_id TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL CHECK (kind IN ('booking','order')),
    ref_id TEXT NOT NULL,
    amount_idr INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('ditahan','masa_sanggah','sengketa','siap_cair','dicairkan','dikembalikan')),
    dispute_reason TEXT,
    resolution_note TEXT,
    release_after TEXT,
    released_at TEXT,
    payout_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_escrow_consultant ON escrow_holds(consultant_id, status);
  CREATE UNIQUE INDEX uq_escrow_ref ON escrow_holds(kind, ref_id);

  CREATE TABLE consultant_payouts (
    id TEXT PRIMARY KEY,
    consultant_id TEXT NOT NULL REFERENCES consultants(id),
    amount_idr INTEGER NOT NULL CHECK (amount_idr > 0),
    bank_name TEXT NOT NULL,
    bank_account_number TEXT NOT NULL,
    bank_account_holder TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('diproses','terkirim')),
    reference TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_payouts_consultant ON consultant_payouts(consultant_id, created_at);

  CREATE TABLE booking_details (
    booking_id TEXT PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE,
    meeting_info TEXT,
    summary_note TEXT,
    proposed_date TEXT,
    proposed_time TEXT,
    reschedule_reason TEXT,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE order_deliverables (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    sender_user_id TEXT NOT NULL REFERENCES users(id),
    sender_role TEXT NOT NULL CHECK (sender_role IN ('user','consultant','operator')),
    note TEXT NOT NULL,
    filename TEXT,
    mime TEXT,
    bytes BLOB,
    size_bytes INTEGER,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_order_deliverables ON order_deliverables(order_id, created_at);
  `,
  // Langganan Konsulara Plus (invoice berjenis subscription) dan pemulihan kata sandi mandiri.
  `
  DROP TABLE IF EXISTS escrow_holds_tmp;
  CREATE TABLE escrow_holds_tmp AS SELECT * FROM escrow_holds;
  DROP TABLE escrow_holds;

  CREATE TABLE invoices_v7 (
    id TEXT PRIMARY KEY,
    number TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL CHECK (kind IN ('booking','order','product','subscription')),
    ref_id TEXT NOT NULL,
    description TEXT NOT NULL,
    amount_idr INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('belum_dibayar','dibayar','kedaluwarsa','dikembalikan','dibatalkan')),
    method TEXT CHECK (method IN ('qris','transfer','ewallet')),
    gateway TEXT NOT NULL,
    gateway_reference TEXT,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    paid_at TEXT,
    refunded_at TEXT
  );
  INSERT INTO invoices_v7 SELECT * FROM invoices ORDER BY rowid;
  DROP TABLE invoices;
  ALTER TABLE invoices_v7 RENAME TO invoices;
  CREATE UNIQUE INDEX uq_invoice_ref ON invoices(kind, ref_id);
  CREATE INDEX idx_invoices_user ON invoices(user_id);

  CREATE TABLE escrow_holds (
    invoice_id TEXT PRIMARY KEY REFERENCES invoices(id) ON DELETE CASCADE,
    consultant_id TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL CHECK (kind IN ('booking','order')),
    ref_id TEXT NOT NULL,
    amount_idr INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('ditahan','masa_sanggah','sengketa','siap_cair','dicairkan','dikembalikan')),
    dispute_reason TEXT,
    resolution_note TEXT,
    release_after TEXT,
    released_at TEXT,
    payout_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  INSERT INTO escrow_holds SELECT * FROM escrow_holds_tmp;
  DROP TABLE escrow_holds_tmp;
  CREATE INDEX idx_escrow_consultant ON escrow_holds(consultant_id, status);
  CREATE UNIQUE INDEX uq_escrow_ref ON escrow_holds(kind, ref_id);

  CREATE TABLE subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    plan_code TEXT NOT NULL DEFAULT 'konsulara_plus',
    price_idr INTEGER NOT NULL CHECK (price_idr > 0),
    status TEXT NOT NULL CHECK (status IN ('menunggu_pembayaran','aktif','kedaluwarsa','dibatalkan')),
    starts_at TEXT,
    ends_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_subscriptions_user ON subscriptions(user_id, status);

  CREATE TABLE password_resets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_password_resets_user ON password_resets(user_id, created_at);
  `,
  // Buku digital unggahan (PDF/CSV), buku karya konsultan di Toko (kurasi Admin & bagi hasil), serta persetujuan pencairan oleh Admin.
  `
  ALTER TABLE shop_products ADD COLUMN consultant_id TEXT;
  ALTER TABLE shop_products ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending','approved','rejected'));
  ALTER TABLE shop_products ADD COLUMN rejection_reason TEXT;
  CREATE INDEX idx_shop_products_consultant ON shop_products(consultant_id);

  CREATE TABLE product_digital_files (
    slug TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES shop_products(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    format TEXT NOT NULL CHECK (format IN ('pdf','csv')),
    mime TEXT NOT NULL,
    bytes BLOB NOT NULL,
    size_bytes INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_product_digital_files ON product_digital_files(product_id);

  CREATE TABLE escrow_holds_v8 (
    invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    consultant_id TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL CHECK (kind IN ('booking','order','product')),
    ref_id TEXT NOT NULL,
    amount_idr INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('ditahan','masa_sanggah','sengketa','siap_cair','dicairkan','dikembalikan')),
    dispute_reason TEXT,
    resolution_note TEXT,
    release_after TEXT,
    released_at TEXT,
    payout_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (kind, ref_id)
  );
  INSERT INTO escrow_holds_v8 SELECT * FROM escrow_holds;
  DROP TABLE escrow_holds;
  ALTER TABLE escrow_holds_v8 RENAME TO escrow_holds;
  CREATE INDEX idx_escrow_consultant ON escrow_holds(consultant_id, status);
  CREATE INDEX idx_escrow_invoice ON escrow_holds(invoice_id);

  CREATE TABLE consultant_payouts_v8 (
    id TEXT PRIMARY KEY,
    consultant_id TEXT NOT NULL REFERENCES consultants(id),
    amount_idr INTEGER NOT NULL CHECK (amount_idr > 0),
    bank_name TEXT NOT NULL,
    bank_account_number TEXT NOT NULL,
    bank_account_holder TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('diproses','terkirim','ditolak')),
    reference TEXT NOT NULL,
    admin_note TEXT,
    processed_at TEXT,
    processed_by TEXT,
    created_at TEXT NOT NULL
  );
  INSERT INTO consultant_payouts_v8 (id,consultant_id,amount_idr,bank_name,bank_account_number,bank_account_holder,status,reference,created_at)
    SELECT id,consultant_id,amount_idr,bank_name,bank_account_number,bank_account_holder,status,reference,created_at FROM consultant_payouts;
  DROP TABLE consultant_payouts;
  ALTER TABLE consultant_payouts_v8 RENAME TO consultant_payouts;
  CREATE INDEX idx_payouts_consultant ON consultant_payouts(consultant_id, created_at);
  CREATE INDEX idx_payouts_status ON consultant_payouts(status, created_at);
  `,
  // Jenis dokumen CV (PDF) untuk konsultan serta pengaturan dan mode pencairan otomatis.
  `
  CREATE TABLE consultant_documents_v9 (
    id TEXT PRIMARY KEY,
    consultant_id TEXT NOT NULL REFERENCES consultants(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('ktp','cv','sertifikat','portofolio')),
    label TEXT NOT NULL,
    mime TEXT NOT NULL,
    bytes BLOB NOT NULL,
    size_bytes INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  INSERT INTO consultant_documents_v9 SELECT * FROM consultant_documents;
  DROP TABLE consultant_documents;
  ALTER TABLE consultant_documents_v9 RENAME TO consultant_documents;
  CREATE INDEX idx_consultant_docs ON consultant_documents(consultant_id, created_at);

  ALTER TABLE consultant_settings ADD COLUMN auto_payout INTEGER NOT NULL DEFAULT 1 CHECK (auto_payout IN (0,1));
  ALTER TABLE consultant_payouts ADD COLUMN payout_mode TEXT NOT NULL DEFAULT 'manual' CHECK (payout_mode IN ('manual','otomatis'));
  `,
  // Alamat penyimpanan berkas eksternal (Backblaze B2) agar foto profil & PDF tidak membebani ukuran basis data teks.
  `
  ALTER TABLE consultants ADD COLUMN photo_storage_key TEXT;
  ALTER TABLE consultant_documents ADD COLUMN storage_key TEXT;
  `,
];

type DbState = {
  rawDb: DatabaseSync;
  proxyDb: DatabaseSync;
  file: string;
  tursoUrl?: string;
  version?: number;
  captureEnabled: boolean;
  hydrated: boolean;
  lastSeq: number;
  lastSyncAt: number;
  pendingWrites: CapturedWrite[];
};

type Shared = typeof globalThis & { konsularaPlatformDb?: DbState };
const shared = globalThis as Shared;

function wrapStatement(stmt: StatementSync, sql: string, state: DbState): StatementSync {
  if (!isMutatingSql(sql)) return stmt;
  return new Proxy(stmt, {
    get(target, prop, receiver) {
      if (prop === "run") {
        return (...args: SQLInputValue[]) => {
          const res = target.run(...args);
          if (state.captureEnabled) {
            state.pendingWrites.push({ sql, args });
          }
          return res;
        };
      }
      const val = Reflect.get(target, prop, receiver);
      return typeof val === "function" ? val.bind(target) : val;
    },
  });
}

function wrapDatabase(rawDb: DatabaseSync, state: DbState): DatabaseSync {
  return new Proxy(rawDb, {
    get(target, prop, receiver) {
      if (prop === "prepare") {
        return (sql: string) => wrapStatement(target.prepare(sql), sql, state);
      }
      const val = Reflect.get(target, prop, receiver);
      return typeof val === "function" ? val.bind(target) : val;
    },
  });
}

function migrate(db: DatabaseSync) {
  const current = Number((db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version);
  if (current > MIGRATIONS.length) throw new Error("Basis data platform dibuat oleh versi aplikasi yang lebih baru.");
  for (let version = current; version < MIGRATIONS.length; version += 1) {
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(MIGRATIONS[version]);
      db.exec(`PRAGMA user_version=${version + 1}`);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
}

// Membuat akun admin pertama bila ADMIN_EMAIL dan ADMIN_PASSWORD diisi dan belum ada admin.
async function ensureAdmin(db: DatabaseSync) {
  const config = platformConfig();
  if (!config.ADMIN_EMAIL || !config.ADMIN_PASSWORD) return;
  const exists = db.prepare("SELECT 1 FROM users WHERE role='admin' LIMIT 1").get();
  if (exists) return;
  const hash = await hashPassword(config.ADMIN_PASSWORD);
  const now = new Date().toISOString();
  db.prepare("INSERT OR IGNORE INTO users (id,email,name,password_hash,role,status,created_at) VALUES (?,?,?,?,?,?,?)")
    .run(randomUUID(), config.ADMIN_EMAIL, "Admin Konsulara", hash, "admin", "active", now);
  appLogger.info("Akun admin awal dibuat dari konfigurasi", { code: "ADMIN_BOOTSTRAPPED" });
}

function openState(): DbState {
  const cfg = platformConfig();
  const file = join(cfg.dataDir, "platform.sqlite");
  const tursoUrl = cfg.isTursoConfigured ? cfg.TURSO_DATABASE_URL : undefined;
  const open = shared.konsularaPlatformDb;
  if (open && open.file === file && open.tursoUrl === tursoUrl) {
    if (open.version !== MIGRATIONS.length) {
      migrate(open.rawDb);
      open.version = MIGRATIONS.length;
    }
    open.captureEnabled = Boolean(tursoUrl);
    return open;
  }
  open?.rawDb.close();
  mkdirSync(cfg.dataDir, { recursive: true });
  const rawDb = new DatabaseSync(file, { timeout: 5000 });
  rawDb.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF;");
  migrate(rawDb);
  const state: DbState = {
    rawDb,
    proxyDb: rawDb,
    file,
    tursoUrl,
    version: MIGRATIONS.length,
    captureEnabled: Boolean(tursoUrl),
    hydrated: false,
    lastSeq: 0,
    lastSyncAt: 0,
    pendingWrites: [],
  };
  state.proxyDb = wrapDatabase(rawDb, state);
  shared.konsularaPlatformDb = state;
  return state;
}

export function getDb(): DatabaseSync {
  return openState().proxyDb;
}

export type StorageStatusView = {
  mode: "turso-cloud" | "vercel-ephemeral" | "sqlite-local";
  encryptedBlobs: boolean;
};

export function getStorageStatus(): StorageStatusView {
  const cfg = platformConfig();
  const mode = cfg.isTursoConfigured
    ? "turso-cloud"
    : cfg.isVercel
      ? "vercel-ephemeral"
      : "sqlite-local";
  return { mode, encryptedBlobs: hasEncryptionKey() };
}

// Memastikan replika tersinkron dengan Turso (bila diaktifkan) dan admin awal tersedia.
let bootstrapped: string | undefined;
export async function ensurePlatformReady(options: { forceSync?: boolean } = {}): Promise<DatabaseSync> {
  const cfg = platformConfig();
  const state = openState();
  if (cfg.isTursoConfigured && cfg.TURSO_DATABASE_URL && cfg.TURSO_AUTH_TOKEN) {
    if (!state.hydrated) {
      state.captureEnabled = false;
      try {
        state.lastSeq = await hydrateFromTurso(state.rawDb, cfg.TURSO_DATABASE_URL, cfg.TURSO_AUTH_TOKEN, MIGRATIONS);
        state.hydrated = true;
        state.lastSyncAt = Date.now();
      } finally {
        state.captureEnabled = true;
      }
    } else if (options.forceSync || Date.now() - state.lastSyncAt > 1500) {
      state.captureEnabled = false;
      try {
        state.lastSeq = await syncIncrementalFromTurso(state.rawDb, cfg.TURSO_DATABASE_URL, cfg.TURSO_AUTH_TOKEN, state.lastSeq);
        state.lastSyncAt = Date.now();
      } finally {
        state.captureEnabled = true;
      }
    }
  }
  const key = `${state.file}:${state.tursoUrl ?? "local"}`;
  if (bootstrapped !== key) {
    await ensureAdmin(state.proxyDb);
    bootstrapped = key;
    if (state.pendingWrites.length > 0) {
      await flushPlatformWrites();
    }
  }
  return state.proxyDb;
}

export async function flushPlatformWrites(): Promise<void> {
  const state = shared.konsularaPlatformDb;
  if (!state || state.pendingWrites.length === 0) return;
  const cfg = platformConfig();
  const batch = state.pendingWrites.splice(0, state.pendingWrites.length);
  if (!cfg.isTursoConfigured || !cfg.TURSO_DATABASE_URL || !cfg.TURSO_AUTH_TOKEN) return;
  const newSeq = await flushWritesToTurso(cfg.TURSO_DATABASE_URL, cfg.TURSO_AUTH_TOKEN, batch);
  if (newSeq > state.lastSeq) state.lastSeq = newSeq;
  state.lastSyncAt = Date.now();
}

export function closeDb() {
  shared.konsularaPlatformDb?.rawDb.close();
  delete shared.konsularaPlatformDb;
  bootstrapped = undefined;
}

// Transaksi tulis; BEGIN IMMEDIATE mencegah dua penulis berebut pada pemeriksaan-lalu-tulis.
export function transaction<T>(work: (db: DatabaseSync) => T): T {
  const state = openState();
  const checkpoint = state.pendingWrites.length;
  state.rawDb.exec("BEGIN IMMEDIATE");
  try {
    const result = work(state.proxyDb);
    state.rawDb.exec("COMMIT");
    return result;
  } catch (error) {
    state.pendingWrites.length = checkpoint;
    state.rawDb.exec("ROLLBACK");
    throw error;
  }
}

export const nowIso = () => new Date().toISOString();
export const newId = () => randomUUID();

// node:sqlite mengembalikan objek berprototipe null; salin ke objek biasa agar aman diproses.
export function rows<T>(value: unknown): T[] {
  return (value as Record<string, unknown>[]).map((row) => ({ ...row })) as T[];
}
export function row<T>(value: unknown): T | undefined {
  return value ? ({ ...(value as Record<string, unknown>) } as T) : undefined;
}

export function audit(actorUserId: string | null, action: string, target: string | null, detail?: string) {
  getDb().prepare("INSERT INTO audit_log (actor_user_id,action,target,detail,created_at) VALUES (?,?,?,?,?)")
    .run(actorUserId, action, target, detail?.slice(0, 500) ?? null, nowIso());
}
