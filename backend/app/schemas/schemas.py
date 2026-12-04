from pydantic import BaseModel, EmailStr, Field, validator, field_validator, model_validator
from typing import List, Optional, Any, Dict
from datetime import datetime

# Auth Schemas
class UserBase(BaseModel):
    email: EmailStr
    full_name: Optional[str] = None
    phone: Optional[str] = None

class UserCreate(UserBase):
    password: str

class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    profile_picture: Optional[str] = None
    phone: Optional[str] = None
    cpf: Optional[str] = None

class UserPasswordUpdate(BaseModel):
    current_password: str
    new_password: str

class ForgotPassword(BaseModel):
    email: EmailStr

class ResetPassword(BaseModel):
    token: str
    new_password: str

class UserResponse(UserBase):
    id: int
    role: str
    is_verified: bool = False
    can_post_news: Optional[bool] = False
    is_reseller: Optional[bool] = False
    total_compras: Optional[int] = 0
    scratch_used: Optional[bool] = False  # deprecated - kept for legacy UI compat
    scratch_last_used_at: Optional[datetime] = None
    scratch_reward_id: Optional[int] = None
    profile_picture: Optional[str] = None
    phone: Optional[str] = None
    cpf: Optional[str] = None
    is_guest_created: Optional[bool] = False
    must_change_password: Optional[bool] = False
    auth_provider: Optional[str] = "local"
    google_id: Optional[str] = None
    cart_json: Optional[str] = None
    cart_updated_at: Optional[datetime] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# Address Schemas
class AddressBase(BaseModel):
    name: Optional[str] = None
    street: str
    number: str
    complement: Optional[str] = None
    neighborhood: str
    city: str
    state: str
    postal_code: str
    is_default: bool = False

class AddressCreate(AddressBase):
    pass

class AddressUpdate(BaseModel):
    name: Optional[str] = None
    street: Optional[str] = None
    number: Optional[str] = None
    complement: Optional[str] = None
    neighborhood: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    postal_code: Optional[str] = None
    is_default: Optional[bool] = None

class AddressResponse(AddressBase):
    id: int
    user_id: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class OrderItem(BaseModel):
    product_id: Optional[int] = 1
    product_name: Optional[str] = "Produto"
    quantity: int = 1
    price: float = 0.0

    class Config:
        from_attributes = True

    @model_validator(mode="before")
    @classmethod
    def _normalize_order_item(cls, data: Any):
        if isinstance(data, dict):
            d = dict(data)
            if d.get("product_id") is None and d.get("id") is not None:
                try:
                    d["product_id"] = int(d["id"])
                except Exception:
                    d["product_id"] = 1
            if not d.get("product_name") and d.get("name"):
                d["product_name"] = str(d["name"])
            if d.get("price") is None:
                d["price"] = 0.0
            if d.get("quantity") is None:
                d["quantity"] = 1
            return d
        return data

class OrderCreate(BaseModel):
    items: List[OrderItem]
    total: float
    address: Dict[str, Any]
    payment_method: str = "stripe"  # "stripe"
    shipping_method: Optional[str] = None
    shipping_price: Optional[float] = 0.0
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    coupon_code: Optional[str] = None
    discount_amount: Optional[float] = 0.0

class OrderResponse(BaseModel):
    id: int
    status: str
    total: float
    items: Optional[List[OrderItem]] = []
    order_items: Optional[List[OrderItem]] = []
    payment_method: Optional[str] = None
    shipping_method: Optional[str] = None
    shipping_price: Optional[float] = None
    # Stripe
    stripe_payment_id: Optional[str] = None
    stripe_session_id: Optional[str] = None
    # Legacy fields kept for compatibility
    payment_url: Optional[str] = None
    # Customer & Address
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    address: Optional[Dict[str, Any]] = None
    # Discounts
    coupon_code: Optional[str] = None
    discount_amount: Optional[float] = None
    # Shipping Extras
    correios_label_url: Optional[str] = None
    # Melhor Envio Fields
    etiqueta_url: Optional[str] = None
    shipment_id: Optional[str] = None
    codigo_rastreio: Optional[str] = None
    # Additional fields
    customer_phone: Optional[str] = None
    customer_cpf: Optional[str] = None
    # Guest Checkout & Split Payment additive fields
    is_guest_order: Optional[bool] = False
    is_split_payment: Optional[bool] = False
    paid_amount: Optional[float] = 0.0
    remaining_amount: Optional[float] = 0.0
    payment_transactions: Optional[List[Dict[str, Any]]] = []
    payment_history: Optional[List[Dict[str, Any]]] = []
    created_at: Optional[datetime] = None

    @field_validator("payment_history", "payment_transactions", mode="before")
    @classmethod
    def _coerce_payment_records(cls, value: Any):
        if value is None:
            return []
        result = []
        for entry in value:
            if isinstance(entry, dict):
                result.append(entry)
            elif hasattr(entry, "__dict__"):
                clean = {}
                for k, v in vars(entry).items():
                    if not k.startswith("_"):
                        clean[k] = v.isoformat() if isinstance(v, datetime) else v
                result.append(clean)
        return result

    @field_validator("items", "order_items", mode="before")
    @classmethod
    def _coerce_items_list(cls, value: Any):
        if value is None:
            return []
        return list(value)

    class Config:
        from_attributes = True

class AdminOrderResponse(OrderResponse):
    address: Optional[Dict[str, Any]] = None

class PaymentStatusResponse(BaseModel):
    order_id: int
    status: str
    buyer_name: Optional[str] = None
    buyer_email: Optional[str] = None
    total: float
    items: Optional[list] = None
    created_at: Optional[datetime] = None
    # Additive fields for Split Payment & Guest Checkout
    is_guest_order: Optional[bool] = False
    is_split_payment: Optional[bool] = False
    paid_amount: Optional[float] = 0.0
    remaining_amount: Optional[float] = 0.0
    payment_transactions: Optional[List[Dict[str, Any]]] = []

class UserProfileResponse(UserResponse):
    orders: List[OrderResponse] = []
    addresses: List[AddressResponse] = []

class Token(BaseModel):
    access_token: str
    token_type: str
    role: str
    must_change_password: Optional[bool] = False

# Coupon Schemas
class CouponBase(BaseModel):
    code: str
    discount_type: str
    discount_value: float
    min_purchase_value: float = 0
    valid_until: Optional[datetime] = None
    is_active: bool = True
    usage_limit: Optional[int] = None

class CouponCreate(CouponBase):
    pass

class CouponUpdate(BaseModel):
    is_active: Optional[bool] = None
    usage_limit: Optional[int] = None
    valid_until: Optional[datetime] = None

class CouponResponse(CouponBase):
    id: int
    usage_count: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# Product Schemas
class ProductBase(BaseModel):
    name: str
    slug: str
    description: Optional[str] = None
    ingredients: Optional[str] = None
    benefits: Optional[str] = None
    price: Optional[float] = None
    original_price: Optional[float] = None
    stock: Optional[int] = 0
    image_url: Optional[str] = None
    images: Optional[List[str]] = []
    tags: Optional[List[str]] = []
    buy_on_site: Optional[bool] = True
    is_wholesale: Optional[bool] = False
    mercadolivre_url: Optional[str] = None
    shopee_url: Optional[str] = None
    category: Optional[str] = None
    is_active: Optional[bool] = True
    order: Optional[int] = 0
    is_on_sale: Optional[bool] = False
    sale_price: Optional[float] = None
    story_videos: Optional[List[Dict[str, Any]]] = []

    @validator("images", "tags", pre=True, always=True)
    @classmethod
    def coerce_list_str(cls, v):
        """Coerce TEXT columns stored as JSON string back to Python list."""
        if v is None:
            return []
        if isinstance(v, str):
            import json as _json
            try:
                parsed = _json.loads(v)
                return parsed if isinstance(parsed, list) else []
            except Exception:
                return []
        if isinstance(v, list):
            return v
        return []

    @validator("story_videos", pre=True, always=True)
    @classmethod
    def coerce_story_videos(cls, v):
        """Coerce TEXT columns stored as JSON string back to Python list of dicts."""
        if v is None:
            return []
        if isinstance(v, str):
            import json as _json
            try:
                parsed = _json.loads(v)
                return parsed if isinstance(parsed, list) else []
            except Exception:
                return []
        if isinstance(v, list):
            return v
        return []

# Product Details Schemas
class ProductDetailBase(BaseModel):
    curiosidades: Optional[str] = None
    modo_de_uso: Optional[str] = None
    ingredientes: Optional[str] = None
    beneficios: Optional[str] = None
    composicao: Optional[str] = None
    cuidados: Optional[str] = None
    contraindicacoes: Optional[str] = None
    observacoes: Optional[str] = None

class ProductDetailCreate(ProductDetailBase):
    pass

class ProductDetailUpdate(ProductDetailBase):
    pass

class ProductDetailResponse(ProductDetailBase):
    id: int
    product_id: int
    slug: str
    qr_code_path: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class ProductCreate(ProductBase):
    details: Optional[ProductDetailCreate] = None
    origin: Optional[str] = None

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    description: Optional[str] = None
    ingredients: Optional[str] = None
    benefits: Optional[str] = None
    price: Optional[float] = None
    original_price: Optional[float] = None
    stock: Optional[int] = None
    image_url: Optional[str] = None
    images: Optional[List[str]] = None
    tags: Optional[List[str]] = None
    buy_on_site: Optional[bool] = None
    is_wholesale: Optional[bool] = None
    mercadolivre_url: Optional[str] = None
    shopee_url: Optional[str] = None
    category: Optional[str] = None
    is_active: Optional[bool] = None
    order: Optional[int] = None
    is_on_sale: Optional[bool] = None
    sale_price: Optional[float] = None
    story_videos: Optional[List[Dict[str, Any]]] = None

# Carousel Schemas
class CarouselItemBase(BaseModel):
    badge: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    cta_primary_text: Optional[str] = None
    cta_primary_link: Optional[str] = None
    cta_secondary_text: Optional[str] = None
    cta_secondary_link: Optional[str] = None
    order: int = 0
    alignment: Optional[str] = "left"
    vertical_alignment: Optional[str] = "center"
    content_max_width: Optional[str] = "500px"
    glassmorphism: Optional[bool] = False
    offset_x: Optional[str] = "0px"
    offset_y: Optional[str] = "0px"
    title_color: Optional[str] = "#ffffff"
    description_color: Optional[str] = "#ffffff"
    badge_color: Optional[str] = "#ffffff"
    badge_bg_color: Optional[str] = "#4a7c59"
    overlay_color: Optional[str] = "#000000"
    overlay_opacity: Optional[float] = 0.3
    mobile_image_url: Optional[str] = None
    carousel_height: Optional[str] = "600px"
    mobile_carousel_height: Optional[str] = "400px"
    slide_duration_ms: Optional[int] = None  # Duration in ms (optional)
    show_content: Optional[bool] = True  # Whether to show text/button overlay
    cta_primary_bg_color: Optional[str] = "#f59e0b"
    cta_primary_color: Optional[str] = "#ffffff"
    cta_secondary_bg_color: Optional[str] = "rgba(255,255,255,0.1)"
    cta_secondary_color: Optional[str] = "#ffffff"
    video_url: Optional[str] = None
    mobile_video_url: Optional[str] = None
    media_type: Optional[str] = "image"
    is_active: bool = True

class CarouselItemCreate(CarouselItemBase):
    pass

class CarouselItemResponse(CarouselItemBase):
    id: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class ProductResponse(ProductBase):
    id: int
    created_at: Optional[datetime] = None
    details: Optional[ProductDetailResponse] = None

    class Config:
        from_attributes = True

# News Schemas
class NewsCommentAuthorPublic(BaseModel):
    """Autor do comentário no blog (sem expor e-mail)."""
    id: int
    full_name: Optional[str] = None
    profile_picture: Optional[str] = None

    class Config:
        from_attributes = True


class NewsCommentResponse(BaseModel):
    id: int
    content: str
    user: NewsCommentAuthorPublic
    created_at: datetime

    class Config:
        from_attributes = True

class NewsBase(BaseModel):
    title: str
    content: str
    media_url: Optional[str] = None
    media_type: Optional[str] = "image" # "image" or "video"

class NewsCreate(NewsBase):
    pass

class NewsResponse(NewsBase):
    id: int
    user_id: Optional[int] = None
    created_at: datetime
    user: Optional[UserResponse] = None
    likes_count: int = 0
    comments_count: int = 0
    is_liked: bool = False
    comments: List[NewsCommentResponse] = []

    class Config:
        from_attributes = True

class NewsCommentCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)

# Metrics Schemas
class SiteVisitLog(BaseModel):
    path: str

class ProductClickLog(BaseModel):
    product_id: int
    click_type: str # "shopee", "mercadolivre", "site"

class MetricsSummary(BaseModel):
    total_visits: int
    total_clicks: int
    clicks_by_type: Dict[str, int]
    clicks_by_product: List[Dict[str, Any]]

# Scratchcard Schemas
class ScratchSettingsBase(BaseModel):
    enabled: bool = True
    reward_type: str = "percentage" # percentage, fixed, free_shipping
    reward_value: float = 10.0
    coupon_prefix: str = "BEMVINDO"
    coupon_valid_days: int = 30
    message: str = "Parabéns! Você ganhou 10% de desconto."

class ScratchSettingsUpdate(BaseModel):
    enabled: Optional[bool] = None
    reward_type: Optional[str] = None
    reward_value: Optional[float] = None
    coupon_prefix: Optional[str] = None
    coupon_valid_days: Optional[int] = None
    message: Optional[str] = None

class ScratchSettingsResponse(ScratchSettingsBase):
    id: int
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class ScratchRewardUser(BaseModel):
    id: int
    full_name: Optional[str] = None
    email: str

    class Config:
        from_attributes = True

class ScratchRewardResponse(BaseModel):
    id: int
    user_id: int
    reward_type: str
    reward_value: float
    coupon_code: str
    created_at: datetime
    expires_at: datetime
    used: bool
    user: Optional[ScratchRewardUser] = None

    class Config:
        from_attributes = True

class ScratchPlayResponse(BaseModel):
    reward_type: str
    reward_value: float
    coupon_code: str
    expires_at: datetime
    message: str
    user_email: Optional[str] = None


# Raw Materials Schemas
class RawMaterialResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# Home Story Schemas
class HomeStoryBase(BaseModel):
    title: str
    video_url: str
    thumbnail_url: Optional[str] = None
    order: Optional[int] = 0
    is_active: Optional[bool] = True

class HomeStoryCreate(HomeStoryBase):
    pass

class HomeStoryUpdate(BaseModel):
    title: Optional[str] = None
    video_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None

class HomeStoryResponse(HomeStoryBase):
    id: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# Promotional Popup & Campaign Schemas
class PopupPublicResponse(BaseModel):
    is_active: bool
    title: str
    description: str
    image_url: Optional[str] = None
    button_text: str = "Aproveitar Desconto"
    button_link: str = "/produtos"
    frequency: str = "once_per_session"
    delay_seconds: int = 3
    coupon_code: Optional[str] = None
    discount_type: Optional[str] = None
    discount_value: Optional[float] = None
    min_purchase_value: Optional[float] = 0.0

class PopupAdminResponse(BaseModel):
    id: Optional[int] = None
    is_active: bool = False
    title: str = "Oferta Especial Ecosopis"
    description: str = ""
    image_url: Optional[str] = None
    button_text: str = "Aproveitar Desconto"
    button_link: str = "/produtos"
    frequency: str = "once_per_session"
    delay_seconds: int = 3
    has_coupon: bool = False
    coupon_code: Optional[str] = None
    coupon_discount_type: Optional[str] = "percentage"
    coupon_discount_value: Optional[float] = 10.0
    coupon_min_purchase_value: Optional[float] = 0.0
    coupon_valid_until: Optional[datetime] = None
    coupon_usage_limit: Optional[int] = None
    coupon_is_active: Optional[bool] = True

class PopupAdminSaveRequest(BaseModel):
    is_active: bool
    title: str
    description: str = ""
    image_url: Optional[str] = None
    button_text: str = "Aproveitar Desconto"
    button_link: str = "/produtos"
    frequency: str = "once_per_session"
    delay_seconds: int = 3
    has_coupon: bool = False
    coupon_code: Optional[str] = None
    coupon_discount_type: Optional[str] = "percentage"
    coupon_discount_value: Optional[float] = 0.0
    coupon_min_purchase_value: Optional[float] = 0.0
    coupon_valid_until: Optional[datetime] = None
    coupon_usage_limit: Optional[int] = None
    coupon_is_active: Optional[bool] = True

class CampaignEmailDispatchRequest(BaseModel):
    email_subject: str
    email_title: str
    email_body: str
    email_image_url: Optional[str] = None
    coupon_code: Optional[str] = None
    discount_info: Optional[str] = None
    button_text: str = "Acessar Loja Ecosopis"
    button_link: str = "/produtos"

class CampaignDispatchLogResponse(BaseModel):
    id: int
    promotion_title: str
    coupon_code: Optional[str] = None
    recipient_count: int
    admin_email: Optional[str] = None
    status: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# Price Adjustment Tool Schemas
class PriceAdjustmentRequest(BaseModel):
    adjustment_type: Optional[str] = None # "increase_fixed", "decrease_fixed", "increase_percent", "decrease_percent", "reset"
    operation: Optional[str] = None # alias for adjustment_type
    value: float = 0.0 # R$ or %
    category: Optional[str] = None # None or "" means all products

    def get_type(self) -> str:
        return self.adjustment_type or self.operation or "reset"

class PriceAdjustmentItemPreview(BaseModel):
    id: int
    name: str
    slug: Optional[str] = ""
    category: Optional[str] = None
    image_url: Optional[str] = None
    original_price: float
    current_price: float
    current_sale_price: Optional[float] = None
    new_price: float
    is_lower: bool
    discount_percent: float

class PriceAdjustmentPreviewResponse(BaseModel):
    adjustment_type: str
    value: float
    category: Optional[str] = None
    total_products: int
    affected_products: List[PriceAdjustmentItemPreview]
    preview: Optional[List[PriceAdjustmentItemPreview]] = None

class PriceAdjustmentApplyResponse(BaseModel):
    message: str
    affected_count: int
    adjustment_type: str
    value: float

class PriceAdjustmentStatusResponse(BaseModel):
    is_active: bool
    adjustment_type: Optional[str] = "none"
    value: Optional[float] = 0.0
    category: Optional[str] = None
    applied_at: Optional[str] = None
    affected_count: Optional[int] = 0
