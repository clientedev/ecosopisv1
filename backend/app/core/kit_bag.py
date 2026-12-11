"""Sacolinha dos kits de Natal: valor adicional fixo por sacolinha (cobrado no servidor)."""
from typing import Any, Dict, Iterable

KIT_BAG_PRICE = 7.99
MAX_BAGS_PER_KIT = 50


def kit_bag_count(items: Iterable[Any]) -> int:
    """Conta as sacolinhas do pedido: uma por kit (rótulo), com a quantidade de kits iguais informada.

    Cada item de kit traz `kit_bags_map` ({rótulo do kit: nº de sacolinhas}); sem o mapa, `kit_name`
    vale 1 sacolinha. O mesmo rótulo em várias linhas conta uma vez (maior valor informado).
    """
    per_label: Dict[str, int] = {}
    for it in items:
        get = it.get if isinstance(it, dict) else (lambda k, d=None, _it=it: getattr(_it, k, d))
        bag_map = get("kit_bags_map", None)
        if isinstance(bag_map, dict) and bag_map:
            for label, bags in bag_map.items():
                try:
                    n = int(bags)
                except (TypeError, ValueError):
                    n = 1
                per_label[str(label)] = max(per_label.get(str(label), 0), max(1, min(n, MAX_BAGS_PER_KIT)))
        elif get("kit_name", None):
            per_label.setdefault(str(get("kit_name")), 1)
    return sum(per_label.values())


def kit_bag_fee(items: Iterable[Any]) -> float:
    return round(kit_bag_count(items) * KIT_BAG_PRICE, 2)
