export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const migrations: Migration[] = [
  {
    version: 1,
    name: "initial_commerce_and_agent_schema",
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('CUSTOMER', 'ADMIN')),
        locale TEXT NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'ko', 'zh')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        token_hash TEXT NOT NULL UNIQUE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL,
        user_agent TEXT,
        ip_address TEXT
      );
      CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at);

      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS category_translations (
        category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
        locale TEXT NOT NULL CHECK (locale IN ('en', 'ko', 'zh')),
        name TEXT NOT NULL,
        PRIMARY KEY (category_id, locale)
      );

      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        sku TEXT NOT NULL UNIQUE,
        category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
        status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED')),
        price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
        currency TEXT NOT NULL DEFAULT 'USD',
        stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
        dimensions_json TEXT,
        materials_json TEXT NOT NULL DEFAULT '[]',
        featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
        ai_generated INTEGER NOT NULL DEFAULT 0 CHECK (ai_generated IN (0, 1)),
        ai_review_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (ai_review_status IN ('PENDING', 'APPROVED', 'REJECTED')),
        ai_prompt TEXT,
        review_notes TEXT,
        created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
        reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
        published_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS products_status_idx ON products(status);
      CREATE INDEX IF NOT EXISTS products_category_id_idx ON products(category_id);

      CREATE TABLE IF NOT EXISTS product_translations (
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        locale TEXT NOT NULL CHECK (locale IN ('en', 'ko', 'zh')),
        name TEXT NOT NULL,
        short_description TEXT,
        description TEXT NOT NULL,
        seo_title TEXT,
        seo_description TEXT,
        PRIMARY KEY (product_id, locale)
      );

      CREATE TABLE IF NOT EXISTS product_images (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        url TEXT NOT NULL,
        alt_en TEXT,
        alt_ko TEXT,
        alt_zh TEXT,
        position INTEGER NOT NULL DEFAULT 0,
        width INTEGER,
        height INTEGER
      );
      CREATE INDEX IF NOT EXISTS product_images_product_idx ON product_images(product_id, position);

      CREATE TABLE IF NOT EXISTS ai_generation_jobs (
        id TEXT PRIMARY KEY,
        entity_type TEXT NOT NULL,
        entity_id TEXT,
        status TEXT NOT NULL CHECK (status IN ('QUEUED', 'RUNNING', 'READY_FOR_REVIEW', 'APPROVED', 'REJECTED', 'FAILED')),
        model TEXT NOT NULL,
        prompt TEXT NOT NULL,
        output_json TEXT,
        review_notes TEXT,
        error TEXT,
        created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
        reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS carts (
        id TEXT PRIMARY KEY,
        user_id TEXT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        guest_token_hash TEXT UNIQUE,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK (user_id IS NOT NULL OR guest_token_hash IS NOT NULL)
      );

      CREATE TABLE IF NOT EXISTS cart_items (
        cart_id TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (cart_id, product_id)
      );

      CREATE TABLE IF NOT EXISTS wishlist_items (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        PRIMARY KEY (user_id, product_id)
      );

      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        order_number TEXT NOT NULL UNIQUE,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        email TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'PLACED' CHECK (status IN ('PLACED', 'PROCESSING', 'FULFILLED', 'CANCELLED')),
        payment_status TEXT NOT NULL DEFAULT 'PAID' CHECK (payment_status IN ('PENDING', 'PAID', 'REFUNDED', 'FAILED')),
        payment_provider TEXT NOT NULL DEFAULT 'MOCK',
        currency TEXT NOT NULL DEFAULT 'USD',
        subtotal_cents INTEGER NOT NULL,
        shipping_cents INTEGER NOT NULL DEFAULT 0,
        tax_cents INTEGER NOT NULL DEFAULT 0,
        total_cents INTEGER NOT NULL,
        shipping_address_json TEXT NOT NULL,
        billing_address_json TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS orders_user_id_idx ON orders(user_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS order_items (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
        sku TEXT NOT NULL,
        name TEXT NOT NULL,
        image_url TEXT,
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        unit_price_cents INTEGER NOT NULL,
        total_cents INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS site_improvement_requests (
        id TEXT PRIMARY KEY,
        created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
        prompt TEXT NOT NULL,
        idempotency_key TEXT UNIQUE,
        status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'ISSUE_CREATED', 'TRIAGING', 'SPEC_READY', 'FAILED')),
        github_issue_number INTEGER,
        github_issue_url TEXT,
        title TEXT,
        spec_markdown TEXT,
        error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS agent_conversations (
        id TEXT PRIMARY KEY,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        channel TEXT NOT NULL DEFAULT 'REALTIME',
        title TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS agent_conversations_user_idx ON agent_conversations(user_id, updated_at DESC);

      CREATE TABLE IF NOT EXISTS agent_events (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL REFERENCES agent_conversations(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        actor TEXT NOT NULL CHECK (actor IN ('USER', 'ASSISTANT', 'TOOL', 'SYSTEM')),
        payload_json TEXT NOT NULL,
        tool_name TEXT,
        tool_call_id TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS agent_events_conversation_idx ON agent_events(conversation_id, created_at, id);

      CREATE TABLE IF NOT EXISTS agent_memories (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        scope TEXT NOT NULL DEFAULT 'SHOPPING',
        memory_key TEXT NOT NULL,
        value_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (user_id, scope, memory_key)
      );

      CREATE TABLE IF NOT EXISTS generated_documents (
        id TEXT PRIMARY KEY,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        conversation_id TEXT REFERENCES agent_conversations(id) ON DELETE SET NULL,
        order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
        kind TEXT NOT NULL CHECK (kind IN ('INVOICE', 'COMPARISON_REPORT', 'OTHER')),
        title TEXT NOT NULL,
        file_path TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_events (
        id TEXT PRIMARY KEY,
        actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS audit_events_created_idx ON audit_events(created_at DESC);
    `,
  },
  {
    version: 2,
    name: "idempotent_checkout",
    sql: `
      ALTER TABLE orders ADD COLUMN idempotency_key TEXT;
      CREATE UNIQUE INDEX IF NOT EXISTS orders_idempotency_key_idx
        ON orders(idempotency_key) WHERE idempotency_key IS NOT NULL;
    `,
  },
  {
    version: 3,
    name: "generated_document_bytes",
    sql: `
      ALTER TABLE generated_documents ADD COLUMN file_name TEXT;
      ALTER TABLE generated_documents ADD COLUMN content_blob BLOB;
      ALTER TABLE generated_documents ADD COLUMN byte_length INTEGER;
    `,
  },
  {
    version: 4,
    name: "agent_event_sequence",
    sql: `
      ALTER TABLE agent_events ADD COLUMN sequence INTEGER NOT NULL DEFAULT 0;
      UPDATE agent_events AS target
      SET sequence = (
        SELECT COUNT(*) - 1
        FROM agent_events AS preceding
        WHERE preceding.conversation_id = target.conversation_id
          AND preceding.rowid <= target.rowid
      );
      CREATE UNIQUE INDEX IF NOT EXISTS agent_events_conversation_sequence_idx
        ON agent_events(conversation_id, sequence);
    `,
  },
  {
    version: 5,
    name: "authoritative_catalog_seed",
    sql: `
      ALTER TABLE product_translations ADD COLUMN story TEXT;
      ALTER TABLE product_translations ADD COLUMN image_alt TEXT;
      ALTER TABLE product_translations ADD COLUMN material_json TEXT;
      ALTER TABLE product_translations ADD COLUMN dimensions TEXT;
      ALTER TABLE product_translations ADD COLUMN lead_time TEXT;
      ALTER TABLE product_translations ADD COLUMN care TEXT;

      CREATE TABLE IF NOT EXISTS app_metadata (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `,
  },
  {
    version: 6,
    name: "localized_product_finish",
    sql: `
      ALTER TABLE product_translations ADD COLUMN finish TEXT;
    `,
  },
  {
    version: 7,
    name: "product_review_attestation",
    sql: `
      ALTER TABLE products ADD COLUMN review_attestation_json TEXT;
      ALTER TABLE products ADD COLUMN reviewed_at TEXT;
    `,
  },
];
