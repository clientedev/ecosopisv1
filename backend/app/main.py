from fastapi import FastAPI, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.httpsredirect import HTTPSRedirectMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
import traceback
import logging
import os
import stripe
from dotenv import load_dotenv

from app.core.database import engine, Base, get_db, SessionLocal
from app.models import models

# Load environment variables
load_dotenv()

# Initialize logger
logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO)
# httpx registra a URL completa de cada requisição — inclusive o access_token da Meta.
# Mantém só avisos/erros para não expor tokens nos logs do servidor.
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)

# Configure Stripe
stripe.api_key = os.getenv("STRIPE_SECRET_KEY", "")
stripe.api_version = "2024-04-10"

# Migration logic removed from module level for stability, 
# called explicitly in a robust block later.
def _apply_startup_migrations():
    import bcrypt as _bcrypt
    from sqlalchemy import text
    
    # Columns definitions
    USER_COLS = [
        ("is_verified",              "BOOLEAN DEFAULT FALSE"),
        ("verification_token",       "VARCHAR"),
        ("password_reset_token",     "VARCHAR"),
        ("password_reset_expires",   "TIMESTAMP WITH TIME ZONE"),
        ("cart_json",                "TEXT"),
        ("cart_updated_at",          "TIMESTAMP WITH TIME ZONE"),
        ("can_post_news",            "BOOLEAN DEFAULT FALSE"),
        ("is_reseller",              "BOOLEAN DEFAULT FALSE"),
        ("total_compras",            "INTEGER DEFAULT 0"),
        ("scratch_used",             "BOOLEAN DEFAULT FALSE"),
        ("scratch_last_used_at",     "TIMESTAMP WITH TIME ZONE"),
        ("scratch_reward_id",        "INTEGER"),
        ("profile_picture",          "VARCHAR"),
        ("phone",                    "VARCHAR"),
        ("cpf",                      "VARCHAR"),
        ("google_id",                "VARCHAR"),
        ("auth_provider",            "VARCHAR DEFAULT 'local'"),
        ("is_guest_created",         "BOOLEAN DEFAULT FALSE"),
        ("must_change_password",     "BOOLEAN DEFAULT FALSE"),
        ("account_activation_token", "VARCHAR"),
        ("account_activation_expires", "TIMESTAMP WITH TIME ZONE")
    ]
    ORDER_COLS = [
        ("mercadopago_preference_id", "VARCHAR"),
        ("mercadopago_payment_id",    "VARCHAR"),
        ("payment_method",           "VARCHAR DEFAULT 'stripe'"),
        ("shipping_method",          "VARCHAR"),
        ("shipping_price",           "DOUBLE PRECISION DEFAULT 0"),
        ("stripe_payment_id",        "VARCHAR"),
        ("stripe_session_id",        "VARCHAR"),
        ("codigo_rastreio",          "VARCHAR"),
        ("etiqueta_url",             "VARCHAR"),
        ("shipment_id",              "VARCHAR"),
        ("customer_cpf",             "VARCHAR"),
        ("buyer_name",               "VARCHAR"),
        ("buyer_email",              "VARCHAR"),
        ("correios_label_url",       "VARCHAR"),
        ("customer_name",            "VARCHAR"),
        ("customer_email",           "VARCHAR"),
        ("customer_phone",           "VARCHAR"),
        ("coupon_code",              "VARCHAR"),
        ("discount_amount",          "DOUBLE PRECISION DEFAULT 0"),
        ("package_width",            "DOUBLE PRECISION DEFAULT 16.0"),
        ("package_height",           "DOUBLE PRECISION DEFAULT 12.0"),
        ("package_length",           "DOUBLE PRECISION DEFAULT 20.0"),
        ("package_weight",           "DOUBLE PRECISION DEFAULT 0.3"),
        ("shipping_service_id",      "INTEGER"),
        ("is_guest_order",           "BOOLEAN DEFAULT FALSE"),
        ("is_split_payment",         "BOOLEAN DEFAULT FALSE"),
        ("paid_amount",              "DOUBLE PRECISION DEFAULT 0"),
        ("remaining_amount",         "DOUBLE PRECISION DEFAULT 0"),
        ("payment_summary",          "TEXT"),
        ("guest_access_token",       "VARCHAR"),
        ("pending_link_user_id",     "INTEGER"),
        ("account_link_token",       "VARCHAR"),
        ("utm_source",               "VARCHAR"),
        ("utm_medium",               "VARCHAR"),
        ("utm_campaign",             "VARCHAR"),
        ("utm_content",              "VARCHAR"),
        ("meta_fbp",                 "VARCHAR"),
        ("meta_fbc",                 "VARCHAR"),
        ("meta_client_ip",           "VARCHAR"),
        ("meta_user_agent",          "TEXT"),
        ("meta_capi_sent_at",        "TIMESTAMP WITH TIME ZONE")
    ]
    
    ADDRESS_COLS = [
        ("name",         "VARCHAR"),
        ("street",       "VARCHAR"),
        ("number",       "VARCHAR"),
        ("complement",   "VARCHAR"),
        ("neighborhood", "VARCHAR"),
        ("city",         "VARCHAR"),
        ("state",        "VARCHAR"),
        ("postal_code",  "VARCHAR"),
        ("is_default",   "BOOLEAN DEFAULT FALSE")
    ]
    CAROUSEL_COLS = [
        ("badge",              "VARCHAR"),
        ("title",              "VARCHAR"),
        ("description",        "TEXT"),
        ("image_url",          "VARCHAR"),
        ("cta_primary_text",   "VARCHAR"),
        ("cta_primary_link",   "VARCHAR"),
        ("cta_secondary_text", "VARCHAR"),
        ("cta_secondary_link", "VARCHAR"),
        ("alignment",          "VARCHAR DEFAULT 'left'"),
        ("vertical_alignment", "VARCHAR DEFAULT 'center'"),
        ("content_max_width",  "VARCHAR DEFAULT '500px'"),
        ("glassmorphism",      "BOOLEAN DEFAULT FALSE"),
        ("offset_x",           "VARCHAR DEFAULT '0px'"),
        ("offset_y",           "VARCHAR DEFAULT '0px'"),
        ("title_color",        "VARCHAR DEFAULT '#ffffff'"),
        ("description_color",  "VARCHAR DEFAULT '#ffffff'"),
        ("order",              "INTEGER DEFAULT 0"),
        ("mobile_image_url",   "VARCHAR"),
        ("carousel_height",    "VARCHAR DEFAULT '600px'"),
        ("mobile_carousel_height", "VARCHAR DEFAULT '400px'"),
        ("image_fit",          "VARCHAR DEFAULT 'cover'"),
        ("slide_duration_ms",  "INTEGER"),
        ("is_active",          "BOOLEAN DEFAULT TRUE"),
        ("badge_color",        "VARCHAR DEFAULT '#ffffff'"),
        ("badge_bg_color",     "VARCHAR DEFAULT '#4a7c59'"),
        ("overlay_color",      "VARCHAR DEFAULT '#000000'"),
        ("overlay_opacity",    "DOUBLE PRECISION DEFAULT 0.3"),
        ("show_content",      "BOOLEAN DEFAULT TRUE"),
        ("cta_primary_bg_color",   "VARCHAR DEFAULT '#f59e0b'"),
        ("cta_primary_color",      "VARCHAR DEFAULT '#ffffff'"),
        ("cta_secondary_bg_color", "VARCHAR DEFAULT 'rgba(255,255,255,0.1)'"),
        ("cta_secondary_color",    "VARCHAR DEFAULT '#ffffff'"),
        ("video_url",              "VARCHAR"),
        ("mobile_video_url",       "VARCHAR"),
        ("media_type",             "VARCHAR DEFAULT 'image'"),
    ]
    ANNOUNCE_COLS = [
        ("text",         "VARCHAR"),
        ("bg_color",     "VARCHAR DEFAULT '#2d5a27'"),
        ("text_color",   "VARCHAR DEFAULT '#ffffff'"),
        ("is_active",     "BOOLEAN DEFAULT TRUE"),
        ("is_scrolling",  "BOOLEAN DEFAULT FALSE"),
        ("repeat_text",   "BOOLEAN DEFAULT TRUE"),
        ("scroll_speed",  "INTEGER DEFAULT 20")
    ]
    NEWS_COLS = [
        ("title",        "VARCHAR"),
        ("content",      "TEXT"),
        ("image_url",    "VARCHAR"),
        ("is_published", "BOOLEAN DEFAULT TRUE"),
        ("category",     "VARCHAR")
    ]
    PRODUCT_COLS = [
        ("category",          "VARCHAR"),
        ("buy_on_site",       "BOOLEAN DEFAULT TRUE"),
        ("is_wholesale",      "BOOLEAN DEFAULT FALSE"),
        ("mercadolivre_url",  "VARCHAR"),
        ("shopee_url",        "VARCHAR"),
        ("is_active",         "BOOLEAN DEFAULT TRUE"),
        ("order",             "INTEGER DEFAULT 0"),
        ("is_on_sale",        "BOOLEAN DEFAULT FALSE"),
        ("sale_price",        "DOUBLE PRECISION"),
        ("original_price",    "DOUBLE PRECISION"),
        ("story_videos",      "TEXT DEFAULT '[]'"),
    ]
    PRODUCT_DETAILS_COLS = [
        ("beneficios", "TEXT"),
    ]
    REVIEWS_COLS = [
        ("images",            "TEXT DEFAULT '[]'"),
        ("source",            "VARCHAR DEFAULT 'site'"),
        ("author_photo",      "VARCHAR"),
        ("author_title",      "VARCHAR DEFAULT 'Compra Verificada'"),
        ("google_review_id",  "VARCHAR"),
        ("google_review_url", "VARCHAR"),
        ("relative_time",     "VARCHAR"),
    ]
    
    with engine.connect() as conn:
        tables_to_sync = [
            ("users", USER_COLS), 
            ("orders", ORDER_COLS),
            ("addresses", ADDRESS_COLS),
            ("carousel_items", CAROUSEL_COLS),
            ("announcement_bar", ANNOUNCE_COLS),
            ("news", NEWS_COLS),
            ("products", PRODUCT_COLS),
            ("product_details", PRODUCT_DETAILS_COLS),
            ("reviews", REVIEWS_COLS),
        ]
        for table, cols in tables_to_sync:
            # Check if table exists, create if not
            try:
                conn.execute(text(f"CREATE TABLE IF NOT EXISTS {table} (id SERIAL PRIMARY KEY)"))
                conn.commit()
            except: 
                conn.rollback()

            for col, defn in cols:
                try:
                    if "sqlite" in str(conn.engine.url):
                        res = conn.execute(text(f"PRAGMA table_info({table})")).fetchall()
                        cols_in_db = [r[1] for r in res]
                        if col not in cols_in_db:
                            conn.execute(text(f'ALTER TABLE {table} ADD COLUMN "{col}" {defn}'))
                            conn.commit()
                    else:
                        conn.execute(text(f'ALTER TABLE {table} ADD COLUMN IF NOT EXISTS "{col}" {defn}'))
                        conn.commit()
                except Exception as e:
                    logger.warning(f"Migration: Could not ensure {table}.{col}: {e}")
                    conn.rollback()

        # Initialize original_price on products
        try:
            conn.execute(text("UPDATE products SET original_price = price WHERE original_price IS NULL AND price IS NOT NULL"))
            conn.commit()
        except Exception as e:
            logger.warning(f"Migration: Could not initialize products.original_price: {e}")
            conn.rollback()

        # Preserve and normalize all existing reviews so they are NEVER overwritten, mixed up or deleted
        try:
            conn.execute(text("UPDATE reviews SET source = 'site' WHERE source IS NULL OR source = ''"))
            conn.execute(text("UPDATE reviews SET author_title = 'Compra Verificada' WHERE author_title IS NULL AND (source = 'site' OR source IS NULL)"))
            conn.commit()
            logger.info("✓ Existing reviews preserved and normalized as site reviews.")
        except Exception as e:
            logger.warning(f"Migration: Could not normalize existing reviews: {e}")
            conn.rollback()

        # Seed Google reviews automatically on startup with the official Google Maps link
        try:
            res = conn.execute(text("SELECT COUNT(*) FROM reviews WHERE source = 'google'")).scalar()
            if res == 0:
                google_revs = [
                    ("google_eco_001", "Camila Rezende Santos", "https://lh3.googleusercontent.com/a-/ALV-UjXn-oGfZ4Hydyt0aR4pK7DDNKpR6kmfxKubzVN8kdTO5lraVjuX9w=s128-c0x00000000-cc-rp-mo-ba2", "Avaliação verificada no Google", 5, "Melhor sabonete de açafrão que já usei na vida! Minha pele estava com foliculite e manchinhas na virilha e no bumbum, e em menos de 15 dias de uso já clareou visivelmente. O cheiro é maravilhoso, super natural e a pele fica muito macia. Atendimento e entrega impecáveis, parabéns Ecosopis! 🌿✨", "2 semanas atrás"),
                    ("google_eco_002", "Mariana Albuquerque Costa", "https://lh3.googleusercontent.com/a-/ALV-UjXZip4XCHTb-vF20irxg8izK0aFZY6KjgRhUNM3HJ7Cy9P2s2HQig=s128-c0x00000000-cc-rp-mo", "Avaliação verificada no Google", 5, "Comprei o kit com o sabonete clareador de argila branca e o de barbatimão. Simplesmente apaixonada! O sabonete íntimo de barbatimão dá uma sensação incrível de conforto e frescor sem agredir nada. É muito difícil achar cosméticos realmente naturais e com tanta qualidade. Já virei cliente fiel!", "1 mês atrás"),
                    ("google_eco_003", "Juliana Freitas Mendes", "https://lh3.googleusercontent.com/a/ACg8ocLTvFOZGplwH3kUDJgs8dmCm7-HcDw4lOBj6UEoLTxGQI41Kw=s128-c0x00000000-cc-rp-mo-ba2", "Avaliação verificada no Google", 5, "Conheci pelo Instagram e resolvi testar. Chegou super rápido e muito bem embalado, com um carinho que dá pra sentir ao abrir a caixa. O sabonete de carvão ativado reduziu a oleosidade do meu rosto no primeiro dia sem repuxar a pele. Recomendo de olhos fechados!", "1 mês atrás"),
                    ("google_eco_004", "Renata Silveira Bueno", "https://lh3.googleusercontent.com/a/ACg8ocKj4W2-Wg0oBeRbnOloVIC_wOac_hf7XhPiMDD_sJwSOrnkiA=s128-c0x00000000-cc-rp-mo", "Avaliação verificada no Google", 5, "Eu sofria muito com dermatite e pelos encravados após a depilação. O sabonete de açafrão com dolomita foi um divisor de águas na minha rotina de skincare. Nunca mais tive inflamação. Produto 100% vegano e ético, nota 1000!", "2 meses atrás"),
                    ("google_eco_005", "Beatriz Fontoura Prado", "https://lh3.googleusercontent.com/a-/ALV-UjWn-oGfZ4Hydyt0aR4pK7DDNKpR6kmfxKubzVN8kdTO5lraVjuX9w=s128-c0x00000000-cc-rp-mo-ba2", "Avaliação verificada no Google", 5, "Atendimento pelo WhatsApp super educado e prestativo, tiraram todas as minhas dúvidas sobre qual sabonete era ideal para o meu tipo de pele. O de rosa mosqueta com argila rosa deixou minha pele radiante e aveludada. Já recomendei pra família toda!", "3 meses atrás"),
                ]
                for gid, uname, photo, atitle, rating, comm, rel in google_revs:
                    conn.execute(
                        text("INSERT INTO reviews (user_name, comment, rating, product_id, is_approved, source, author_photo, author_title, google_review_id, google_review_url, relative_time) VALUES (:uname, :comm, :rating, NULL, TRUE, 'google', :photo, :atitle, :gid, 'https://maps.app.goo.gl/KU8KXgUpascbM3o6A', :rel)"),
                        {"uname": uname, "comm": comm, "rating": rating, "photo": photo, "atitle": atitle, "gid": gid, "rel": rel}
                    )
                conn.commit()
                logger.info("✓ Google reviews seeded on startup.")
            else:
                conn.execute(text("UPDATE reviews SET google_review_url = 'https://maps.app.goo.gl/KU8KXgUpascbM3o6A' WHERE source = 'google'"))
                conn.commit()
        except Exception as e:
            logger.warning(f"Google reviews seed warning: {e}")
            conn.rollback()

        # === Product description fixes ===
        product_desc_updates = [
            # Remove "e foco" from oleo-alecrim caption
            ("Estimulante natural para couro cabeludo.", "oleo-alecrim"),
            # Remove "noturno" from creme caption
            ("Tratamento para controle de espinhas e brilho.", "creme-oleosidade-acne"),
            # Update oleo-rosa-mosqueta-20ml caption
            ("Hidrata profundamente, auxilia na melhora da elasticidade.", "oleo-rosa-mosqueta-20ml"),
            # Remove "+ desodorante" from kit-clareamento if needed
            ("Tratamento intensivo para manchas persistentes.", "kit-clareamento"),
        ]
        for new_desc, slug in product_desc_updates:
            try:
                conn.execute(
                    text("UPDATE products SET description = :desc WHERE slug = :slug"),
                    {"desc": new_desc, "slug": slug}
                )
                conn.commit()
            except Exception as e:
                logger.warning(f"Product desc update failed for {slug}: {e}")
                conn.rollback()

        # Verify users that don't have a token (created via seed/scripts) or all admin users or vaniafelixscj@hotmail.com
        try:
            conn.execute(text("UPDATE users SET is_verified = TRUE, verification_token = NULL WHERE is_verified IS NULL OR (is_verified = FALSE AND verification_token IS NULL) OR role = 'admin' OR LOWER(email) = 'vaniafelixscj@hotmail.com'"))
            conn.commit()
        except Exception as e:
            logger.warning(f"Failed to auto-verify users: {e}")
            conn.rollback()

        # Create indexes for frequently queried columns and foreign keys to speed up performance
        indexes_to_create = [
            ("idx_reviews_product_id", "reviews", "product_id"),
            ("idx_reviews_is_approved", "reviews", "is_approved"),
            ("idx_order_items_order_id", "order_items", "order_id"),
            ("idx_order_items_product_id", "order_items", "product_id"),
            ("idx_orders_user_id", "orders", "user_id"),
            ("idx_orders_status", "orders", "status"),
            ("idx_addresses_user_id", "addresses", "user_id"),
            ("idx_news_user_id", "news", "user_id"),
            ("idx_news_likes_news_id", "news_likes", "news_id"),
            ("idx_news_likes_user_id", "news_likes", "user_id"),
            ("idx_news_comments_news_id", "news_comments", "news_id"),
            ("idx_news_comments_user_id", "news_comments", "user_id"),
            ("idx_product_clicks_product_id", "product_clicks", "product_id"),
            ("idx_cashback_transactions_user_id", "cashback_transactions", "user_id"),
            ("idx_cashback_transactions_order_id", "cashback_transactions", "order_id"),
            ("idx_products_is_active", "products", "is_active"),
            ("idx_users_google_id", "users", "google_id")
        ]
        
        for idx_name, table, column in indexes_to_create:
            try:
                conn.execute(text(f"CREATE INDEX IF NOT EXISTS {idx_name} ON {table} ({column})"))
                conn.commit()
                logger.info(f"✓ Index {idx_name} on {table}({column}) ensured.")
            except Exception as e:
                logger.warning(f"Migration: Could not ensure index {idx_name} on {table}: {e}")
                try: conn.rollback()
                except Exception: pass

# Initialize FastAPI
app = FastAPI(title="ECOSOPIS API", version="1.1.0")

def _ensure_extra_tables():
    """Ensure world_cup, system_settings and other newer tables exist in PostgreSQL (Railway)."""
    is_sqlite = "sqlite" in str(engine.url)
    
    # system_settings - critical for theme saving
    try:
        with engine.begin() as conn:
            if is_sqlite:
                conn.execute(text("CREATE TABLE IF NOT EXISTS system_settings (id INTEGER PRIMARY KEY AUTOINCREMENT, key VARCHAR UNIQUE NOT NULL, value TEXT, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"))
            else:
                conn.execute(text("CREATE TABLE IF NOT EXISTS system_settings (id SERIAL PRIMARY KEY, key VARCHAR UNIQUE NOT NULL, value TEXT, updated_at TIMESTAMPTZ DEFAULT now())"))
        logger.info("✓ system_settings table ensured.")
    except Exception as e:
        logger.warning(f"system_settings ensure: {e}")

    # world_cup_matches
    try:
        with engine.begin() as conn:
            if is_sqlite:
                conn.execute(text("CREATE TABLE IF NOT EXISTS world_cup_matches (id INTEGER PRIMARY KEY AUTOINCREMENT, team_a VARCHAR DEFAULT 'Brasil', team_b VARCHAR NOT NULL, stadium VARCHAR, match_time TIMESTAMP NOT NULL, score_a INTEGER, score_b INTEGER, is_finalized BOOLEAN DEFAULT FALSE, is_unlocked BOOLEAN DEFAULT FALSE, coupon_percentage REAL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"))
            else:
                conn.execute(text("CREATE TABLE IF NOT EXISTS world_cup_matches (id SERIAL PRIMARY KEY, team_a VARCHAR DEFAULT 'Brasil', team_b VARCHAR NOT NULL, stadium VARCHAR, match_time TIMESTAMPTZ NOT NULL, score_a INTEGER, score_b INTEGER, is_finalized BOOLEAN DEFAULT FALSE, is_unlocked BOOLEAN DEFAULT FALSE, coupon_percentage DOUBLE PRECISION, created_at TIMESTAMPTZ DEFAULT now())"))
            # Ensure coupon_percentage column exists (in case table already existed without column)
            if is_sqlite:
                conn.execute(text('ALTER TABLE world_cup_matches ADD COLUMN coupon_percentage REAL'))
            else:
                try:
                    conn.execute(text('ALTER TABLE world_cup_matches ADD COLUMN coupon_percentage DOUBLE PRECISION'))
                except Exception as e:
                    logger.warning(f'Could not add coupon_percentage column: {e}')
        logger.info("✓ world_cup_matches table ensured.")
    except Exception as e:
        logger.warning(f"world_cup_matches ensure: {e}")

    # world_cup_guesses
    try:
        with engine.begin() as conn:
            if is_sqlite:
                conn.execute(text("CREATE TABLE IF NOT EXISTS world_cup_guesses (id INTEGER PRIMARY KEY AUTOINCREMENT, match_id INTEGER NOT NULL REFERENCES world_cup_matches(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id), guess_score_a INTEGER NOT NULL, guess_score_b INTEGER NOT NULL, is_correct BOOLEAN, reward_coupon_code VARCHAR, is_processed BOOLEAN DEFAULT FALSE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"))
            else:
                conn.execute(text("CREATE TABLE IF NOT EXISTS world_cup_guesses (id SERIAL PRIMARY KEY, match_id INTEGER NOT NULL REFERENCES world_cup_matches(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id), guess_score_a INTEGER NOT NULL, guess_score_b INTEGER NOT NULL, is_correct BOOLEAN, reward_coupon_code VARCHAR, is_processed BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT now())"))
        logger.info("✓ world_cup_guesses table ensured.")
    except Exception as e:
        logger.warning(f"world_cup_guesses ensure: {e}")

    # cashback_config
    try:
        with engine.begin() as conn:
            if is_sqlite:
                conn.execute(text("CREATE TABLE IF NOT EXISTS cashback_config (id INTEGER PRIMARY KEY AUTOINCREMENT, is_active BOOLEAN DEFAULT TRUE, first_purchase_percentage REAL DEFAULT 10.0, repurchase_percentage REAL DEFAULT 10.0, first_purchase_validity_days INTEGER DEFAULT 30, repurchase_validity_days INTEGER DEFAULT 30, min_purchase_to_earn REAL DEFAULT 0.0, min_purchase_to_use REAL DEFAULT 50.0, allow_with_coupons BOOLEAN DEFAULT FALSE, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"))
            else:
                conn.execute(text("CREATE TABLE IF NOT EXISTS cashback_config (id SERIAL PRIMARY KEY, is_active BOOLEAN DEFAULT TRUE, first_purchase_percentage DOUBLE PRECISION DEFAULT 10.0, repurchase_percentage DOUBLE PRECISION DEFAULT 10.0, first_purchase_validity_days INTEGER DEFAULT 30, repurchase_validity_days INTEGER DEFAULT 30, min_purchase_to_earn DOUBLE PRECISION DEFAULT 0.0, min_purchase_to_use DOUBLE PRECISION DEFAULT 50.0, allow_with_coupons BOOLEAN DEFAULT FALSE, updated_at TIMESTAMPTZ DEFAULT now())"))
        logger.info("✓ cashback_config table ensured.")
    except Exception as e:
        logger.warning(f"cashback_config ensure: {e}")

    # cashback_transactions
    try:
        with engine.begin() as conn:
            if is_sqlite:
                conn.execute(text("CREATE TABLE IF NOT EXISTS cashback_transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id), order_id INTEGER REFERENCES orders(id), amount REAL NOT NULL, type VARCHAR NOT NULL, status VARCHAR DEFAULT 'approved', description VARCHAR, is_first_purchase BOOLEAN DEFAULT FALSE, expires_at TIMESTAMP, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"))
            else:
                conn.execute(text("CREATE TABLE IF NOT EXISTS cashback_transactions (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), order_id INTEGER REFERENCES orders(id), amount DOUBLE PRECISION NOT NULL, type VARCHAR NOT NULL, status VARCHAR DEFAULT 'approved', description VARCHAR, is_first_purchase BOOLEAN DEFAULT FALSE, expires_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT now())"))
        logger.info("✓ cashback_transactions table ensured.")
    except Exception as e:
        logger.warning(f"cashback_transactions ensure: {e}")

    # scratch_settings
    try:
        with engine.begin() as conn:
            if is_sqlite:
                conn.execute(text("CREATE TABLE IF NOT EXISTS scratch_settings (id INTEGER PRIMARY KEY AUTOINCREMENT, enabled BOOLEAN DEFAULT TRUE, reward_type VARCHAR DEFAULT 'percentage', reward_value REAL DEFAULT 10.0, coupon_prefix VARCHAR DEFAULT 'BEMVINDO', coupon_valid_days INTEGER DEFAULT 30, message TEXT DEFAULT 'Parabéns! Você ganhou 10% de desconto.', updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"))
            else:
                conn.execute(text("CREATE TABLE IF NOT EXISTS scratch_settings (id SERIAL PRIMARY KEY, enabled BOOLEAN DEFAULT TRUE, reward_type VARCHAR DEFAULT 'percentage', reward_value DOUBLE PRECISION DEFAULT 10.0, coupon_prefix VARCHAR DEFAULT 'BEMVINDO', coupon_valid_days INTEGER DEFAULT 30, message TEXT DEFAULT 'Parabéns! Você ganhou 10% de desconto.', updated_at TIMESTAMPTZ DEFAULT now())"))
            
            # Ensure default settings record exists
            res = conn.execute(text("SELECT COUNT(*) FROM scratch_settings")).scalar()
            if res == 0:
                conn.execute(text("INSERT INTO scratch_settings (enabled, reward_type, reward_value, coupon_prefix, coupon_valid_days, message) VALUES (TRUE, 'percentage', 10.0, 'BEMVINDO', 15, 'Parabéns! Você ganhou 10% de desconto.')"))
        logger.info("✓ scratch_settings table ensured.")
    except Exception as e:
        logger.warning(f"scratch_settings ensure: {e}")

    # scratch_rewards
    try:
        with engine.begin() as conn:
            if is_sqlite:
                conn.execute(text("CREATE TABLE IF NOT EXISTS scratch_rewards (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, reward_type VARCHAR NOT NULL, reward_value REAL NOT NULL, coupon_code VARCHAR UNIQUE NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, expires_at TIMESTAMP NOT NULL, used BOOLEAN DEFAULT FALSE)"))
            else:
                conn.execute(text("CREATE TABLE IF NOT EXISTS scratch_rewards (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, reward_type VARCHAR NOT NULL, reward_value DOUBLE PRECISION NOT NULL, coupon_code VARCHAR UNIQUE NOT NULL, created_at TIMESTAMPTZ DEFAULT now(), expires_at TIMESTAMPTZ NOT NULL, used BOOLEAN DEFAULT FALSE)"))
        logger.info("✓ scratch_rewards table ensured.")
    except Exception as e:
        logger.warning(f"scratch_rewards ensure: {e}")

    # lia_interactions
    try:
        with engine.begin() as conn:
            if is_sqlite:
                conn.execute(text("CREATE TABLE IF NOT EXISTS lia_interactions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER REFERENCES users(id), user_message TEXT NOT NULL, bot_response TEXT, topic VARCHAR, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"))
            else:
                conn.execute(text("CREATE TABLE IF NOT EXISTS lia_interactions (id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users(id), user_message TEXT NOT NULL, bot_response TEXT, topic VARCHAR, created_at TIMESTAMPTZ DEFAULT now())"))
        logger.info("✓ lia_interactions table ensured.")
    except Exception as e:
        logger.warning(f"lia_interactions ensure: {e}")

    # home_stories
    try:
        with engine.begin() as conn:
            if is_sqlite:
                conn.execute(text("CREATE TABLE IF NOT EXISTS home_stories (id INTEGER PRIMARY KEY AUTOINCREMENT, title VARCHAR NOT NULL, video_url VARCHAR NOT NULL, thumbnail_url VARCHAR, \"order\" INTEGER DEFAULT 0, is_active BOOLEAN DEFAULT TRUE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"))
            else:
                conn.execute(text("CREATE TABLE IF NOT EXISTS home_stories (id SERIAL PRIMARY KEY, title VARCHAR NOT NULL, video_url VARCHAR NOT NULL, thumbnail_url VARCHAR, \"order\" INTEGER DEFAULT 0, is_active BOOLEAN DEFAULT TRUE, created_at TIMESTAMPTZ DEFAULT now())"))
        logger.info("✓ home_stories table ensured.")
    except Exception as e:
        logger.warning(f"home_stories ensure: {e}")

    # promotional_popups
    try:
        with engine.begin() as conn:
            if is_sqlite:
                conn.execute(text("CREATE TABLE IF NOT EXISTS promotional_popups (id INTEGER PRIMARY KEY AUTOINCREMENT, is_active BOOLEAN DEFAULT 0, title VARCHAR NOT NULL DEFAULT 'Oferta Especial Ecosopis', description TEXT DEFAULT '', image_url VARCHAR, button_text VARCHAR DEFAULT 'Aproveitar Desconto', button_link VARCHAR DEFAULT '/produtos', frequency VARCHAR DEFAULT 'once_per_session', delay_seconds INTEGER DEFAULT 3, coupon_id INTEGER REFERENCES coupons(id), coupon_code VARCHAR, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"))
            else:
                conn.execute(text("CREATE TABLE IF NOT EXISTS promotional_popups (id SERIAL PRIMARY KEY, is_active BOOLEAN DEFAULT FALSE, title VARCHAR NOT NULL DEFAULT 'Oferta Especial Ecosopis', description TEXT DEFAULT '', image_url VARCHAR, button_text VARCHAR DEFAULT 'Aproveitar Desconto', button_link VARCHAR DEFAULT '/produtos', frequency VARCHAR DEFAULT 'once_per_session', delay_seconds INTEGER DEFAULT 3, coupon_id INTEGER REFERENCES coupons(id), coupon_code VARCHAR, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now())"))
        logger.info("✓ promotional_popups table ensured.")
    except Exception as e:
        logger.warning(f"promotional_popups ensure: {e}")

    # campaign_dispatch_logs
    try:
        with engine.begin() as conn:
            if is_sqlite:
                conn.execute(text("CREATE TABLE IF NOT EXISTS campaign_dispatch_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, promotion_title VARCHAR NOT NULL, coupon_code VARCHAR, recipient_count INTEGER DEFAULT 0, admin_email VARCHAR, status VARCHAR DEFAULT 'completed', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"))
            else:
                conn.execute(text("CREATE TABLE IF NOT EXISTS campaign_dispatch_logs (id SERIAL PRIMARY KEY, promotion_title VARCHAR NOT NULL, coupon_code VARCHAR, recipient_count INTEGER DEFAULT 0, admin_email VARCHAR, status VARCHAR DEFAULT 'completed', created_at TIMESTAMPTZ DEFAULT now())"))
        logger.info("✓ campaign_dispatch_logs table ensured.")
    except Exception as e:
        logger.warning(f"campaign_dispatch_logs ensure: {e}")

    # order_payments & order_payment_history
    try:
        with engine.begin() as conn:
            if is_sqlite:
                conn.execute(text("CREATE TABLE IF NOT EXISTS order_payments (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE, part_number INTEGER DEFAULT 1, modality VARCHAR(64) NOT NULL, amount REAL NOT NULL, installments INTEGER DEFAULT 1, external_payment_id VARCHAR(128), idempotency_key VARCHAR(128), status VARCHAR(64) DEFAULT 'pending', status_detail VARCHAR(255), qr_code TEXT, qr_code_base64 TEXT, ticket_url TEXT, metadata_json TEXT, paid_at TIMESTAMP, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"))
                conn.execute(text("CREATE TABLE IF NOT EXISTS order_payment_history (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE, order_payment_id INTEGER REFERENCES order_payments(id) ON DELETE CASCADE, previous_status VARCHAR(64), new_status VARCHAR(64) NOT NULL, amount REAL, external_payment_id VARCHAR(128), source VARCHAR(64) DEFAULT 'checkout', notes TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"))
            else:
                conn.execute(text("CREATE TABLE IF NOT EXISTS order_payments (id SERIAL PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE, part_number INTEGER DEFAULT 1, modality VARCHAR(64) NOT NULL, amount DOUBLE PRECISION NOT NULL, installments INTEGER DEFAULT 1, external_payment_id VARCHAR(128), idempotency_key VARCHAR(128), status VARCHAR(64) DEFAULT 'pending', status_detail VARCHAR(255), qr_code TEXT, qr_code_base64 TEXT, ticket_url TEXT, metadata_json TEXT, paid_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now())"))
                conn.execute(text("CREATE TABLE IF NOT EXISTS order_payment_history (id SERIAL PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE, order_payment_id INTEGER REFERENCES order_payments(id) ON DELETE CASCADE, previous_status VARCHAR(64), new_status VARCHAR(64) NOT NULL, amount DOUBLE PRECISION, external_payment_id VARCHAR(128), source VARCHAR(64) DEFAULT 'checkout', notes TEXT, created_at TIMESTAMPTZ DEFAULT now())"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS ix_order_payments_order_id ON order_payments(order_id)"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS ix_order_payments_ext_id ON order_payments(external_payment_id)"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS ix_order_payment_history_order_id ON order_payment_history(order_id)"))
        logger.info("✓ order_payments & order_payment_history tables ensured.")
    except Exception as e:
        logger.warning(f"order_payments ensure: {e}")

    # whatsapp_accounts, baileys_auth_state, baileys_auth_state_backup & whatsapp_templates constraints
    try:
        with engine.begin() as conn:
            if not is_sqlite:
                conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS whatsapp_accounts (
                        id VARCHAR(64) PRIMARY KEY,
                        name VARCHAR(255) NOT NULL DEFAULT 'WhatsApp Principal E-commerce',
                        status VARCHAR(64) NOT NULL DEFAULT 'DISCONNECTED',
                        phone VARCHAR(64),
                        qr_code TEXT,
                        last_connection TIMESTAMPTZ,
                        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
                    )
                """))
                conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS baileys_auth_state (
                        id VARCHAR(255) PRIMARY KEY,
                        whatsapp_id VARCHAR(64) NOT NULL REFERENCES whatsapp_accounts(id) ON DELETE CASCADE,
                        data_id VARCHAR(255) NOT NULL,
                        data TEXT NOT NULL,
                        CONSTRAINT uq_baileys_key UNIQUE (whatsapp_id, data_id)
                    )
                """))
                conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS baileys_auth_state_backup (
                        id VARCHAR(255) PRIMARY KEY,
                        whatsapp_id VARCHAR(64) NOT NULL,
                        data_id VARCHAR(255) NOT NULL,
                        data TEXT NOT NULL,
                        CONSTRAINT uq_baileys_key_backup UNIQUE (whatsapp_id, data_id)
                    )
                """))
                conn.execute(text("ALTER TABLE baileys_auth_state ALTER COLUMN id TYPE VARCHAR(255)"))
                conn.execute(text("ALTER TABLE baileys_auth_state_backup ALTER COLUMN id TYPE VARCHAR(255)"))
                # Remove duplicate (whatsapp_id, data_id) rows keeping the newest ctid before creating unique index
                conn.execute(text("""
                    DELETE FROM baileys_auth_state a USING baileys_auth_state b
                    WHERE a.ctid < b.ctid AND a.whatsapp_id = b.whatsapp_id AND a.data_id = b.data_id
                """))
                conn.execute(text("""
                    DELETE FROM baileys_auth_state_backup a USING baileys_auth_state_backup b
                    WHERE a.ctid < b.ctid AND a.whatsapp_id = b.whatsapp_id AND a.data_id = b.data_id
                """))
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_baileys_auth_state_wid_did ON baileys_auth_state (whatsapp_id, data_id)"))
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_baileys_auth_backup_wid_did ON baileys_auth_state_backup (whatsapp_id, data_id)"))
        logger.info("✓ Baileys auth tables and unique constraints ensured.")
    except Exception as e:
        logger.warning(f"baileys_auth_state constraint ensure: {e}")

    logger.info("Extra tables ensured successfully.")




# Apply migrations on startup
@app.on_event("startup")
async def startup_event():
    try:
        logger.info("Running startup migrations...")
        _apply_startup_migrations()
        # Ensure newer tables exist (world cup, system_settings, cashback)
        _ensure_extra_tables()
        # Create tables from models
        Base.metadata.create_all(bind=engine)

        # Pós-Black Friday 2026: limpeza única (tema, promoções, banners, aviso do atacado)
        try:
            from app.core.post_bf_cleanup import run_once
            run_once()
        except Exception as cleanup_err:
            logger.error(f"post_bf_cleanup falhou: {cleanup_err}")
        
        # Seed World Cup Matches
        from datetime import datetime, timezone, timedelta
        from app.models.models import WorldCupMatch
        db = SessionLocal()
        try:
            match1 = db.query(WorldCupMatch).filter(WorldCupMatch.id == 1).first()
            if not match1:
                match1 = WorldCupMatch(
                    id=1,
                    team_a="Brasil",
                    team_b="Haiti",
                    stadium="Estádio da Copa",
                    match_time=datetime(2026, 6, 19, 21, 30, tzinfo=timezone(timedelta(hours=-3))),
                    is_unlocked=True,
                    is_finalized=False
                )
                db.add(match1)
                logger.info("Seeded World Cup Match 1: Brasil x Haiti")
            
            match2 = db.query(WorldCupMatch).filter(WorldCupMatch.id == 2).first()
            if not match2:
                match2 = WorldCupMatch(
                    id=2,
                    team_a="Brasil",
                    team_b="Escócia",
                    stadium="Estádio de Miami, Estados Unidos",
                    match_time=datetime(2026, 6, 24, 19, 0, tzinfo=timezone(timedelta(hours=-3))),
                    is_unlocked=False,
                    is_finalized=False
                )
                db.add(match2)
                logger.info("Seeded World Cup Match 2: Brasil x Escócia")
            db.commit()
        except Exception as seed_err:
            logger.error(f"Failed to seed World Cup matches: {seed_err}")
            db.rollback()

        # Garantir limpeza de eventual registro de teste automatizado (Carlos Split Visitante)
        try:
            carlos_orders = db.query(models.Order).filter(
                (models.Order.shipment_id == "a31afad1-6065-4597-aa97-dd79e4c336cf") |
                (models.Order.customer_email == "split.visitante.8223d352@ecosopis.com.br")
            ).all()
            for co in carlos_orders:
                db.query(models.OrderPaymentHistory).filter(models.OrderPaymentHistory.order_id == co.id).delete()
                db.query(models.OrderPayment).filter(models.OrderPayment.order_id == co.id).delete()
                db.query(models.OrderItem).filter(models.OrderItem.order_id == co.id).delete()
                db.delete(co)
            carlos_user = db.query(models.User).filter(
                models.User.email == "split.visitante.8223d352@ecosopis.com.br"
            ).first()
            if carlos_user:
                db.delete(carlos_user)
            db.commit()
        except Exception as clean_err:
            logger.debug(f"Cleanup test order check: {clean_err}")
            db.rollback()
        finally:
            db.close()
            
        logger.info("Startup completed successfully.")
        # Atualiza pedidos (Enviado/Entregue) sozinho depois que a etiqueta é comprada no Melhor Envio
        try:
            from app.services.me_auto_sync import iniciar as _iniciar_me_auto_sync
            _iniciar_me_auto_sync()
        except Exception as sync_err:
            logger.error(f"Falha ao iniciar sincronização automática do Melhor Envio: {sync_err}")
    except Exception as e:
        logger.error(f"Startup Failure: {e}", exc_info=True)

# Static files
os.makedirs("static/uploads", exist_ok=True)
os.makedirs("static/qrcodes", exist_ok=True)
os.makedirs("static/labels", exist_ok=True)
os.makedirs("static/ig_cache", exist_ok=True)
os.makedirs("static/drive_cache", exist_ok=True)
app.mount("/static", StaticFiles(directory="static"), name="static")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# GZIP compression for all responses >= 1KB
app.add_middleware(GZipMiddleware, minimum_size=1000)

# Force HTTPS Redirects - Only for production
if os.getenv("NODE_ENV") == "production" or os.getenv("RAILWAY_ENVIRONMENT") == "production":
    app.add_middleware(HTTPSRedirectMiddleware)

# HTTPS/Proxy awareness for Railway
@app.middleware("http")
async def https_middleware(request: Request, call_next):
    # If Railway or other proxy terminates SSL, trust the header
    forwarded_proto = request.headers.get("x-forwarded-proto")
    if forwarded_proto == "https":
        request.scope["scheme"] = "https"
    
    # Also handle 'x-forwarded-host' to ensure generated URLs use the correct domain
    forwarded_host = request.headers.get("x-forwarded-host")
    if forwarded_host:
        request.scope["server"] = (forwarded_host, None)

    # Meta CAPI: guarda cookies (_fbp/_fbc/eco_attr), IP e user-agent da requisição
    try:
        from app.services.meta_capi import capture_request_context
        capture_request_context(
            {k.lower(): v for k, v in request.headers.items()},
            dict(request.cookies),
            request.client.host if request.client else None,
        )
    except Exception:
        pass

    response = await call_next(request)
    return response

# Exception Handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    stack = traceback.format_exc()
    logger.error(f"GLOBAL ERROR: {str(exc)}\n{stack}")
    return JSONResponse(
        status_code=500,
        content={"detail": f"Erro interno: {str(exc)}", "path": request.url.path}
    )

# Diagnostic Route
@app.get("/diagnostic")
async def diagnostic(db: Session = Depends(get_db)):
    status = {"database": "OK", "tables": {}, "env": {}}
    try:
        for table in ["users", "orders", "products", "order_items"]:
            cols = db.execute(text(f"SELECT column_name FROM information_schema.columns WHERE table_name = '{table}'")).fetchall()
            status["tables"][table] = [c[0] for c in cols]
        status["env"]["STRIPE"] = "SET" if os.getenv("STRIPE_SECRET_KEY") else "MISSING"
        status["env"]["MP"] = "SET" if os.getenv("MP_ACCESS_TOKEN") else "MISSING"
    except Exception as e:
        status["database"] = f"CRITICAL: {str(e)}"
    return status

@app.get("/")
async def root():
    return {"status": "online", "service": "ECOSOPIS"}

# Import and include routers
from app.api.endpoints import (
    auth, products, coupons, carousel, orders, settings, reviews, 
    images, news, metrics, chat, scratchcard, admin_scratchcard, 
    shipping, addresses, cart, payment, crm, cashback, raw_materials,
    world_cup, popup, whatsapp, meta
)
from app.routes import webhook_me

app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(auth.router, prefix="/api/auth", tags=["auth_api"])
app.include_router(products.router, prefix="/products", tags=["products"])
app.include_router(products.router, prefix="/api/products", tags=["products_api"])
app.include_router(coupons.router, prefix="/coupons", tags=["coupons"])
app.include_router(coupons.router, prefix="/api/coupons", tags=["coupons_api"])
app.include_router(carousel.router, prefix="/carousel", tags=["carousel"])
app.include_router(carousel.router, prefix="/api/carousel", tags=["carousel_api"])
app.include_router(orders.router, prefix="/orders", tags=["orders"])
app.include_router(orders.router, prefix="/api/orders", tags=["orders_api"])
app.include_router(settings.router, prefix="/settings", tags=["settings"])
app.include_router(settings.router, prefix="/api/settings", tags=["settings_api"])
app.include_router(reviews.router, prefix="/reviews", tags=["reviews"])
app.include_router(reviews.router, prefix="/api/reviews", tags=["reviews_api"])
app.include_router(images.router, prefix="/images", tags=["images"])
app.include_router(images.router, prefix="/api/images", tags=["images_api"])
app.include_router(news.router, prefix="/news", tags=["news"])
app.include_router(news.router, prefix="/api/news", tags=["news_api"])
app.include_router(metrics.router, prefix="/metrics", tags=["metrics"])
app.include_router(metrics.router, prefix="/api/metrics", tags=["metrics_api"])
app.include_router(chat.router, prefix="/chat", tags=["chat"])
app.include_router(chat.router, prefix="/api/chat", tags=["chat_api"])
app.include_router(scratchcard.router, prefix="/raspadinha", tags=["scratchcard"])
app.include_router(scratchcard.router, prefix="/api/raspadinha", tags=["scratchcard_api"])
app.include_router(admin_scratchcard.router, prefix="/admin/raspadinha", tags=["admin_scratchcard"])
app.include_router(admin_scratchcard.router, prefix="/api/admin/raspadinha", tags=["admin_scratchcard_api"])
app.include_router(shipping.router, prefix="/shipping", tags=["shipping"])
app.include_router(shipping.router, prefix="/api/shipping", tags=["shipping_api"])
app.include_router(addresses.router, prefix="/addresses", tags=["addresses"])
app.include_router(addresses.router, prefix="/api/addresses", tags=["addresses_api"])
app.include_router(cart.router, prefix="/cart", tags=["cart"])
app.include_router(cart.router, prefix="/api/cart", tags=["cart_api"])
app.include_router(payment.router, prefix="/payment", tags=["payment"])
app.include_router(payment.router, prefix="/api/payment", tags=["payment_api"])
app.include_router(crm.router, prefix="/crm", tags=["crm"])
app.include_router(crm.router, prefix="/api/crm", tags=["crm_api"])
app.include_router(cashback.router, tags=["cashback"])
app.include_router(cashback.router, prefix="/api", tags=["cashback_api"])
app.include_router(raw_materials.router, prefix="/raw-materials", tags=["raw-materials"])
app.include_router(raw_materials.router, prefix="/api/raw-materials", tags=["raw-materials_api"])
app.include_router(world_cup.router, prefix="/world-cup", tags=["world_cup"])
app.include_router(world_cup.router, prefix="/api/world-cup", tags=["world_cup_api"])
app.include_router(popup.router, prefix="/popup", tags=["popup"])
app.include_router(popup.router, prefix="/api/popup", tags=["popup_api"])
app.include_router(whatsapp.router, prefix="/whatsapp", tags=["whatsapp"])
app.include_router(whatsapp.router, prefix="/api/whatsapp", tags=["whatsapp_api"])
app.include_router(meta.router, prefix="/meta", tags=["meta"])
app.include_router(meta.router, prefix="/api/meta", tags=["meta_api"])
app.include_router(webhook_me.router)
app.include_router(webhook_me.router, prefix="/api")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", 8000)))
