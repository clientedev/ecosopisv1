from sqlalchemy import Column, Integer, String, Float, Boolean, ForeignKey, JSON, DateTime, Text, LargeBinary, UniqueConstraint, event
from sqlalchemy.orm import relationship, Session
from sqlalchemy.sql import func
from app.core.database import Base

class StoredImage(Base):
    __tablename__ = "stored_images"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String, nullable=False)
    content_type = Column(String, nullable=False)
    data = Column(LargeBinary, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


def coerce_stored_image_content_type(target: "StoredImage") -> None:
    from app.core.upload_content_type import resolve_stored_image_content_type

    target.content_type = resolve_stored_image_content_type(
        filename=target.filename,
        declared=target.content_type,
    )


def _ensure_stored_image_content_type(mapper, connection, target):
    coerce_stored_image_content_type(target)


# Mapper hooks (cover normal ORM inserts)
event.listen(StoredImage, "before_insert", _ensure_stored_image_content_type, propagate=True)
event.listen(StoredImage, "before_update", _ensure_stored_image_content_type, propagate=True)


@event.listens_for(Session, "before_flush")
def _stored_image_coerce_on_flush(session, flush_context, instances) -> None:
    """Guarantee content_type before any INSERT/UPDATE hits the DB (Railway/Postgres)."""
    for obj in set(session.new).union(session.dirty):
        if isinstance(obj, StoredImage):
            coerce_stored_image_content_type(obj)

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String)
    role = Column(String, default="client") # admin, client
    can_post_news = Column(Boolean, default=False)  # can post to blog/news
    is_reseller = Column(Boolean, default=False)  # revendedor: 10+ unidades de qualquer produto = 35% OFF
    
    # Google OAuth & Auth Provider
    google_id = Column(String, unique=True, index=True, nullable=True)
    auth_provider = Column(String, default="local")
    
    # Email Verification
    is_verified = Column(Boolean, default=False)
    verification_token = Column(String, nullable=True)
    
    # Password Reset
    password_reset_token = Column(String, nullable=True)
    password_reset_expires = Column(DateTime(timezone=True), nullable=True)
    
    # Abandoned Cart Tracking
    cart_json = Column(Text, nullable=True) # JSON string of cart items
    cart_updated_at = Column(DateTime(timezone=True), nullable=True)
    
    # Scratchcard fields
    total_compras = Column(Integer, default=0)
    scratch_last_used_at = Column(DateTime(timezone=True), nullable=True)  # None = nunca usou; monthly control
    scratch_reward_id = Column(Integer, ForeignKey("scratch_rewards.id"), nullable=True)
    
    profile_picture = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    cpf = Column(String, index=True, nullable=True)

    # Guest checkout & secure activation fields
    is_guest_created = Column(Boolean, default=False)
    must_change_password = Column(Boolean, default=False)
    account_activation_token = Column(String, nullable=True)
    account_activation_expires = Column(DateTime(timezone=True), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    @property
    def scratch_used(self) -> bool:
        """Retrocompat: retorna True se o usuário já usou a raspadinha no mês atual."""
        if not self.scratch_last_used_at:
            return False
        from datetime import datetime, timezone
        now = datetime.now(timezone.utc)
        last = self.scratch_last_used_at
        if last.tzinfo is None:
            last = last.replace(tzinfo=timezone.utc)
        return last.year == now.year and last.month == now.month

    @scratch_used.setter
    def scratch_used(self, value: bool):
        """Setter retrocompatível: se True, define a data atual para scratch_last_used_at; se False, reseta para None."""
        if value:
            from datetime import datetime, timezone
            self.scratch_last_used_at = datetime.now(timezone.utc)
        else:
            self.scratch_last_used_at = None

    orders = relationship("Order", back_populates="user")
    scratch_reward = relationship("ScratchReward", foreign_keys=[scratch_reward_id])
    addresses = relationship("Address", back_populates="user", cascade="all, delete-orphan")

class ScratchSettings(Base):
    __tablename__ = "scratch_settings"

    id = Column(Integer, primary_key=True, index=True)
    enabled = Column(Boolean, default=True)
    reward_type = Column(String, default="percentage") # percentage, fixed, free_shipping
    reward_value = Column(Float, default=10.0)
    coupon_prefix = Column(String, default="BEMVINDO")
    coupon_valid_days = Column(Integer, default=15)
    message = Column(Text, default="Parabéns! Você ganhou 10% de desconto.")
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

class ScratchReward(Base):
    __tablename__ = "scratch_rewards"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    reward_type = Column(String, nullable=False)
    reward_value = Column(Float, nullable=False)
    coupon_code = Column(String, unique=True, index=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used = Column(Boolean, default=False)

    user = relationship("User", foreign_keys=[user_id])

class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    slug = Column(String, unique=True, index=True, nullable=False)
    description = Column(Text)
    ingredients = Column(Text)
    benefits = Column(Text)
    price = Column(Float)
    original_price = Column(Float, nullable=True) # Preço original cadastrado para referência de desconto
    stock = Column(Integer, default=0)
    image_url = Column(String)
    images = Column(JSON, default=list) # List of image URLs
    tags = Column(JSON) # e.g. ["skin:oily", "acne", "vegan"]
    
    # Buy channels
    buy_on_site = Column(Boolean, default=True)
    is_wholesale = Column(Boolean, default=False)
    mercadolivre_url = Column(String, nullable=True)
    shopee_url = Column(String, nullable=True)
    category = Column(String, nullable=True)
    
    is_active = Column(Boolean, default=True)
    order = Column(Integer, default=0)
    is_on_sale = Column(Boolean, default=False)  # Promoção ativa
    sale_price = Column(Float, nullable=True)      # Preço promocional
    story_videos = Column(JSON, default=list) # List of dicts: [{"id": "1", "title": "Textura", "video_url": "...", "thumbnail_url": "..."}]
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    reviews = relationship("Review", back_populates="product", cascade="all, delete-orphan")
    details = relationship("ProductDetail", back_populates="product", uselist=False, cascade="all, delete-orphan")

class ProductDetail(Base):
    __tablename__ = "product_details"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), unique=True, nullable=False)
    slug = Column(String, unique=True, index=True, nullable=False) # Permanent and immutable
    
    curiosidades = Column(Text, nullable=True)
    modo_de_uso = Column(Text, nullable=True)
    ingredientes = Column(Text, nullable=True)
    beneficios = Column(Text, nullable=True)
    composicao = Column(Text, nullable=True)
    cuidados = Column(Text, nullable=True)
    contraindicacoes = Column(Text, nullable=True)
    observacoes = Column(Text, nullable=True)
    
    qr_code_path = Column(String, nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

    product = relationship("Product", back_populates="details")

class CarouselItem(Base):
    __tablename__ = "carousel_items"

    id = Column(Integer, primary_key=True, index=True)
    badge = Column(String)
    title = Column(String)
    description = Column(Text)
    image_url = Column(String)
    cta_primary_text = Column(String)
    cta_primary_link = Column(String)
    cta_secondary_text = Column(String)
    cta_secondary_link = Column(String)
    order = Column(Integer, default=0)
    
    # Customization fields
    alignment = Column(String, default="left") # left, center, right
    vertical_alignment = Column(String, default="center") # top, center, bottom
    content_max_width = Column(String, default="500px")
    glassmorphism = Column(Boolean, default=False)
    offset_x = Column(String, default="0px")
    offset_y = Column(String, default="0px")
    title_color = Column(String, default="#ffffff")
    description_color = Column(String, default="#ffffff")
    badge_color = Column(String, default="#ffffff")
    badge_bg_color = Column(String, default="#4a7c59")
    overlay_color = Column(String, default="#000000")
    overlay_opacity = Column(Float, default=0.3)
    mobile_image_url = Column(String, nullable=True)
    carousel_height = Column(String, default="600px")
    mobile_carousel_height = Column(String, default="400px")
    image_fit = Column(String, default="cover")
    slide_duration_ms = Column(Integer, nullable=True)  # Duration in ms (optional)
    show_content = Column(Boolean, default=True)  # Whether to show text/button overlay
    cta_primary_bg_color = Column(String, default="#f59e0b")
    cta_primary_color = Column(String, default="#ffffff")
    cta_secondary_bg_color = Column(String, default="rgba(255,255,255,0.1)")
    cta_secondary_color = Column(String, default="#ffffff")

    video_url = Column(String, nullable=True)
    mobile_video_url = Column(String, nullable=True)
    media_type = Column(String, default="image")

    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    status = Column(String, default="pending") # pending, paid, shipped, delivered, cancelled
    total = Column(Float)
    address = Column(JSON) # Shipping address
    items = Column(JSON) # List of product IDs and quantities
    payment_method = Column(String, default="stripe")
    shipping_method = Column(String, nullable=True)
    shipping_price = Column(Float, default=0.0)
    # Stripe fields
    stripe_payment_id = Column(String, nullable=True)
    stripe_session_id = Column(String, nullable=True)
    # Mercado Pago fields
    mercadopago_preference_id = Column(String, nullable=True)
    mercadopago_payment_id = Column(String, nullable=True)
    # Customer info for shipping label
    customer_name = Column(String, nullable=True)
    customer_email = Column(String, nullable=True)
    customer_phone = Column(String, nullable=True)
    coupon_code = Column(String, nullable=True)
    discount_amount = Column(Float, default=0.0)
    # Buyer info from Stripe webhook (customer_details)
    buyer_name = Column(String, nullable=True)
    buyer_email = Column(String, nullable=True)
    # Customer CPF/CNPJ for Melhor Envio
    customer_cpf = Column(String, nullable=True)
    # Correios/Melhor Envio
    correios_label_url = Column(String, nullable=True)
    etiqueta_url = Column(String, nullable=True)
    codigo_rastreio = Column(String, nullable=True)
    shipment_id = Column(String, nullable=True)
    # Dimensões e peso da embalagem / transportadora customizada
    package_width = Column(Float, nullable=True, default=16.0)
    package_height = Column(Float, nullable=True, default=12.0)
    package_length = Column(Float, nullable=True, default=20.0)
    package_weight = Column(Float, nullable=True, default=0.3)
    shipping_service_id = Column(Integer, nullable=True)

    # Guest Checkout & Split Payment additive fields
    is_guest_order = Column(Boolean, default=False)
    is_split_payment = Column(Boolean, default=False)
    paid_amount = Column(Float, default=0.0)
    remaining_amount = Column(Float, default=0.0)
    payment_summary = Column(Text, nullable=True)
    guest_access_token = Column(String, nullable=True)
    pending_link_user_id = Column(Integer, nullable=True)
    account_link_token = Column(String, nullable=True)

    # Meta (Facebook/Instagram) attribution + Conversions API
    utm_source = Column(String, nullable=True)
    utm_medium = Column(String, nullable=True)
    utm_campaign = Column(String, nullable=True)
    utm_content = Column(String, nullable=True)
    meta_fbp = Column(String, nullable=True)
    meta_fbc = Column(String, nullable=True)
    meta_client_ip = Column(String, nullable=True)
    meta_user_agent = Column(Text, nullable=True)
    meta_capi_sent_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="orders")
    order_items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    payments = relationship("OrderPayment", back_populates="order", cascade="all, delete-orphan", order_by="OrderPayment.part_number")
    payment_history = relationship("OrderPaymentHistory", back_populates="order", cascade="all, delete-orphan", order_by="OrderPaymentHistory.created_at")


class OrderPayment(Base):
    __tablename__ = "order_payments"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    part_number = Column(Integer, default=1)
    modality = Column(String(64), nullable=False)  # pix, credit_card, checkout_pro, stripe
    amount = Column(Float, nullable=False)
    installments = Column(Integer, default=1)
    external_payment_id = Column(String(128), nullable=True, index=True)
    idempotency_key = Column(String(128), nullable=True, index=True)
    status = Column(String(64), default="pending")  # pending, approved, in_process, rejected, cancelled, expired
    status_detail = Column(String(255), nullable=True)
    qr_code = Column(Text, nullable=True)
    qr_code_base64 = Column(Text, nullable=True)
    ticket_url = Column(Text, nullable=True)
    metadata_json = Column(Text, nullable=True)
    paid_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    order = relationship("Order", back_populates="payments")
    history = relationship("OrderPaymentHistory", back_populates="order_payment", cascade="all, delete-orphan")


class OrderPaymentHistory(Base):
    __tablename__ = "order_payment_history"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    order_payment_id = Column(Integer, ForeignKey("order_payments.id", ondelete="CASCADE"), nullable=True, index=True)
    previous_status = Column(String(64), nullable=True)
    new_status = Column(String(64), nullable=False)
    amount = Column(Float, nullable=True)
    external_payment_id = Column(String(128), nullable=True)
    source = Column(String(64), default="checkout")  # checkout, webhook, sync, admin
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    order = relationship("Order", back_populates="payment_history")
    order_payment = relationship("OrderPayment", back_populates="history")

class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, default=1)
    price = Column(Float, nullable=False)

    order = relationship("Order", back_populates="order_items")
    product = relationship("Product")

    @property
    def product_name(self) -> str:
        return self.product.name if self.product else "Produto Excluído"

class Address(Base):
    __tablename__ = "addresses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=True) # E.g. "Work", "Home"
    street = Column(String, nullable=False)
    number = Column(String, nullable=False)
    complement = Column(String, nullable=True)
    neighborhood = Column(String, nullable=False)
    city = Column(String, nullable=False)
    state = Column(String, nullable=False)
    postal_code = Column(String, nullable=False)
    is_default = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="addresses")

class AnnouncementBar(Base):
    __tablename__ = "announcement_bar"

    id = Column(Integer, primary_key=True, index=True)
    text = Column(String, nullable=False)
    bg_color = Column(String, default="#2d5a27")
    text_color = Column(String, default="#ffffff")
    is_active = Column(Boolean, default=True)
    is_scrolling = Column(Boolean, default=False)
    repeat_text = Column(Boolean, default=True)
    scroll_speed = Column(Integer, default=20)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

class Subscription(Base):
    __tablename__ = "subscriptions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    plan_name = Column(String, nullable=False) # e.g. "Essencial", "Premium", "Vip"
    status = Column(String, default="active") # active, paused, cancelled
    shipping_status = Column(String, default="pending") # pending, preparing, shipped, delivered
    next_billing_date = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User")

class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=True)
    user_name = Column(String, nullable=False)
    comment = Column(Text, nullable=False)
    rating = Column(Integer, default=5)
    images = Column(JSON, default=list) # List of image URLs
    is_approved = Column(Boolean, default=False)
    source = Column(String, default="site") # site, google, shopee
    author_photo = Column(String, nullable=True)
    author_title = Column(String, default="Avaliação verificada")
    google_review_id = Column(String, nullable=True)
    google_review_url = Column(String, nullable=True)
    relative_time = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    product = relationship("Product", back_populates="reviews")

Product.reviews = relationship("Review", back_populates="product")

class SystemSetting(Base):
    __tablename__ = "system_settings"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String, unique=True, index=True, nullable=False)
    value = Column(Text)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())

class Coupon(Base):
    __tablename__ = "coupons"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String, unique=True, index=True, nullable=False)
    discount_type = Column(String, nullable=False) # percentage, fixed
    discount_value = Column(Float, nullable=False)
    min_purchase_value = Column(Float, default=0)
    valid_until = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=True)
    usage_limit = Column(Integer, nullable=True)
    usage_count = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class News(Base):
    __tablename__ = "news"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    title = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    media_url = Column(String) # Image or Video URL
    media_type = Column(String) # "image" or "video"
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User")
    likes = relationship("NewsLike", back_populates="news", cascade="all, delete-orphan")
    comments = relationship("NewsComment", back_populates="news", cascade="all, delete-orphan")

class NewsLike(Base):
    __tablename__ = "news_likes"
    id = Column(Integer, primary_key=True, index=True)
    news_id = Column(Integer, ForeignKey("news.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    news = relationship("News", back_populates="likes")
    user = relationship("User")

class NewsComment(Base):
    __tablename__ = "news_comments"
    id = Column(Integer, primary_key=True, index=True)
    news_id = Column(Integer, ForeignKey("news.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    content = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    news = relationship("News", back_populates="comments")
    user = relationship("User")

class SiteVisit(Base):
    __tablename__ = "site_visits"
    id = Column(Integer, primary_key=True, index=True)
    path = Column(String)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class MetaEvent(Base):
    """Funil de eventos do Meta Pixel / API de Conversões registrado no próprio site."""
    __tablename__ = "meta_events"
    id = Column(Integer, primary_key=True, index=True)
    event_name = Column(String, index=True)          # PageView, ViewContent, AddToCart, InitiateCheckout, Purchase
    event_id = Column(String, index=True)            # usado para deduplicar pixel x CAPI
    source = Column(String, default="browser")       # browser | server
    path = Column(String, nullable=True)
    is_meta_traffic = Column(Boolean, default=False, index=True)
    utm_source = Column(String, nullable=True)
    utm_medium = Column(String, nullable=True)
    utm_campaign = Column(String, nullable=True)
    utm_content = Column(String, nullable=True)
    value = Column(Float, nullable=True)
    order_id = Column(Integer, nullable=True, index=True)
    product_id = Column(Integer, nullable=True)
    visitor_id = Column(String, nullable=True, index=True)  # _fbp ou id anônimo
    capi_status = Column(String, nullable=True)      # sent | error | skipped
    capi_error = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

class ProductClick(Base):
    __tablename__ = "product_clicks"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"))
    click_type = Column(String) # "shopee", "mercadolivre", "site"
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    product = relationship("Product")

class RawMaterial(Base):
    __tablename__ = "raw_materials"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# ─── Cashback System ──────────────────────────────────────────────────────────

class CashbackConfig(Base):
    """Configurações globais do sistema de cashback (singleton)."""
    __tablename__ = "cashback_config"

    id = Column(Integer, primary_key=True, index=True)
    is_active = Column(Boolean, default=True)

    # Percentuais
    first_purchase_percentage = Column(Float, default=10.0)   # % na 1ª compra
    repurchase_percentage = Column(Float, default=10.0)        # % nas recompras

    # Validade
    first_purchase_validity_days = Column(Integer, default=30) # dias até expirar (1ª compra)
    repurchase_validity_days = Column(Integer, default=30)     # dias até expirar (recompra)

    # Regras de uso
    min_purchase_to_earn = Column(Float, default=0.0)          # mínimo de compra para ganhar
    min_purchase_to_use = Column(Float, default=50.0)          # mínimo de compra para usar
    allow_with_coupons = Column(Boolean, default=False)        # permitir uso com cupons

    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class CashbackTransaction(Base):
    """Cada crédito (earned) ou débito (used) de cashback de um usuário."""
    __tablename__ = "cashback_transactions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=True)

    amount = Column(Float, nullable=False)     # valor em R$
    type = Column(String, nullable=False)      # 'earned' | 'used'
    status = Column(String, default="approved") # 'pending' | 'approved' | 'used' | 'expired' | 'reversed'
    description = Column(String, nullable=True) # ex: "10% na primeira compra"
    is_first_purchase = Column(Boolean, default=False)

    expires_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User")
    order = relationship("Order", foreign_keys=[order_id])


# ─── World Cup Guesses System ──────────────────────────────────────────────────

class WorldCupMatch(Base):
    __tablename__ = "world_cup_matches"

    id = Column(Integer, primary_key=True, index=True)
    team_a = Column(String, default="Brasil")
    team_b = Column(String, nullable=False)
    stadium = Column(String, nullable=True)
    match_time = Column(DateTime(timezone=True), nullable=False)
    score_a = Column(Integer, nullable=True)
    score_b = Column(Integer, nullable=True)
    is_finalized = Column(Boolean, default=False)
    is_unlocked = Column(Boolean, default=False)
    coupon_percentage = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    guesses = relationship("WorldCupGuess", back_populates="match", cascade="all, delete-orphan")


class WorldCupGuess(Base):
    __tablename__ = "world_cup_guesses"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("world_cup_matches.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    guess_score_a = Column(Integer, nullable=False)
    guess_score_b = Column(Integer, nullable=False)
    is_correct = Column(Boolean, nullable=True)
    reward_coupon_code = Column(String, nullable=True)
    is_processed = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    match = relationship("WorldCupMatch", back_populates="guesses")
    user = relationship("User")


class LiaInteraction(Base):
    __tablename__ = "lia_interactions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    user_message = Column(Text, nullable=False)
    bot_response = Column(Text, nullable=True)
    topic = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User")


class HomeStory(Base):
    __tablename__ = "home_stories"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    video_url = Column(String, nullable=False)
    thumbnail_url = Column(String, nullable=True)
    order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class PromotionalPopup(Base):
    __tablename__ = "promotional_popups"

    id = Column(Integer, primary_key=True, index=True)
    is_active = Column(Boolean, default=False)
    title = Column(String, nullable=False, default="Oferta Especial Ecosopis")
    description = Column(Text, nullable=False, default="")
    image_url = Column(String, nullable=True)
    button_text = Column(String, default="Aproveitar Desconto")
    button_link = Column(String, default="/produtos")
    frequency = Column(String, default="once_per_session") # once_per_session, once_per_day, always
    delay_seconds = Column(Integer, default=3)
    coupon_id = Column(Integer, ForeignKey("coupons.id"), nullable=True)
    coupon_code = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    coupon = relationship("Coupon")


class CampaignDispatchLog(Base):
    __tablename__ = "campaign_dispatch_logs"

    id = Column(Integer, primary_key=True, index=True)
    promotion_title = Column(String, nullable=False)
    coupon_code = Column(String, nullable=True)
    recipient_count = Column(Integer, default=0)
    admin_email = Column(String, nullable=True)
    status = Column(String, default="completed") # completed, in_progress, failed
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# ─── WhatsApp & Baileys System ───────────────────────────────────────────────

class WhatsAppAccount(Base):
    __tablename__ = "whatsapp_accounts"

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(255), nullable=False, default="WhatsApp Principal E-commerce")
    phone = Column(String(64), nullable=True)
    status = Column(String(32), nullable=False, default="DISCONNECTED") # DISCONNECTED, CONNECTING, QR_CODE, CONNECTED
    qr_code = Column(Text, nullable=True)
    last_connection = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class BaileysAuthState(Base):
    __tablename__ = "baileys_auth_state"
    __table_args__ = (
        UniqueConstraint("whatsapp_id", "data_id", name="uq_baileys_key"),
    )

    id = Column(String(255), primary_key=True, index=True)
    whatsapp_id = Column(String(64), ForeignKey("whatsapp_accounts.id", ondelete="CASCADE"), nullable=False, index=True)
    data_id = Column(String(255), nullable=False, index=True)
    data = Column(Text, nullable=False)


class BaileysAuthStateBackup(Base):
    __tablename__ = "baileys_auth_state_backup"
    __table_args__ = (
        UniqueConstraint("whatsapp_id", "data_id", name="uq_baileys_key_backup"),
    )

    id = Column(String(255), primary_key=True, index=True)
    whatsapp_id = Column(String(64), nullable=False, index=True)
    data_id = Column(String(255), nullable=False, index=True)
    data = Column(Text, nullable=False)


class WhatsAppTemplate(Base):
    __tablename__ = "whatsapp_templates"

    id = Column(Integer, primary_key=True, index=True)
    trigger_type = Column(String(64), unique=True, nullable=False, index=True)
    title = Column(String(255), nullable=False)
    message_template = Column(Text, nullable=False)
    is_enabled = Column(Boolean, default=True)
    delay_minutes = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class WhatsAppMessageLog(Base):
    __tablename__ = "whatsapp_message_logs"

    id = Column(Integer, primary_key=True, index=True)
    whatsapp_id = Column(String(64), nullable=True)
    to_phone = Column(String(64), nullable=False, index=True)
    recipient_name = Column(String(255), nullable=True)
    message = Column(Text, nullable=False)
    trigger_type = Column(String(64), nullable=False, index=True) # order_paid, order_created_pix, order_shipped, abandoned_cart, promotion, manual
    status = Column(String(32), default="SENT") # SENT, FAILED, PENDING
    error = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
