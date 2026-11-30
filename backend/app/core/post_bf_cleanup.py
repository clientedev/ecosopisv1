"""
Limpeza única depois da Black Friday 2026 (executa uma vez, no primeiro start após o deploy).

  1. Tema do site volta ao original ("default").
  2. Remove todas as promoções: is_on_sale=False e sale_price=None em todos os produtos
     (o preço cheio em `price` não é tocado).
  3. Remove do carrossel os banners de campanha (imagens 305, 308 e 309 da Black Week/Friday).
  4. Aviso do topo: "45% OFF" no atacado passa a "35% OFF".

Tudo o que muda é guardado em system_settings (chave post_bf_cleanup_snapshot) para
poder desfazer. Idempotente: a chave post_bf_cleanup_done impede rodar de novo.
"""
from __future__ import annotations

import json
import logging
from datetime import datetime, timezone

from app.core.database import SessionLocal
from app.models import models

logger = logging.getLogger("post_bf_cleanup")

DONE_KEY = "post_bf_cleanup_done"
SNAPSHOT_KEY = "post_bf_cleanup_snapshot"
BF_BANNER_IMAGE_IDS = ("305", "308", "309")


def _setting(db, key):
    return db.query(models.SystemSetting).filter(models.SystemSetting.key == key).first()


def _put(db, key, value):
    row = _setting(db, key)
    if row is None:
        row = models.SystemSetting(key=key)
        db.add(row)
    row.value = value


def _is_bf_banner(item) -> bool:
    for url in (item.image_url, item.mobile_image_url):
        u = (url or "").rstrip("/")
        if any(u.endswith(f"/api/images/{i}") or u.endswith(f"/images/{i}") for i in BF_BANNER_IMAGE_IDS):
            return True
    return False


def run_once() -> dict | None:
    db = SessionLocal()
    try:
        if _setting(db, DONE_KEY):
            return None
        snap = {"at": datetime.now(timezone.utc).isoformat()}

        theme = _setting(db, "active_theme")
        snap["active_theme"] = theme.value if theme else None
        _put(db, "active_theme", "default")

        products = []
        for p in db.query(models.Product).all():
            if p.is_on_sale or p.sale_price is not None:
                products.append({"id": p.id, "is_on_sale": bool(p.is_on_sale), "sale_price": p.sale_price})
                p.is_on_sale = False
                p.sale_price = None
        snap["products"] = products

        banners = []
        for item in db.query(models.CarouselItem).all():
            if _is_bf_banner(item):
                banners.append({c.name: getattr(item, c.name) for c in item.__table__.columns})
                db.delete(item)
        snap["carousel_items"] = banners

        ann = db.query(models.AnnouncementBar).first()
        snap["announcement"] = ann.text if ann else None
        if ann and ann.text and "45%" in ann.text:
            ann.text = ann.text.replace("45%", "35%")

        _put(db, SNAPSHOT_KEY, json.dumps(snap, default=str))
        _put(db, DONE_KEY, snap["at"])
        db.commit()
        logger.info(f"[post-BF] tema=default, {len(products)} promoções removidas, "
                    f"{len(banners)} banners removidos, aviso atualizado")
        return {"products": len(products), "banners": len(banners)}
    except Exception as e:
        db.rollback()
        logger.error(f"[post-BF] erro: {e}")
        return None
    finally:
        db.close()
