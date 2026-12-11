"use client";
import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { useToast } from '@/components/Toast/Toast';
import { useAuth } from './AuthContext';
import { trackAddToCart } from '@/lib/metaPixel';

interface CartItem {
    id: number;
    name: string;
    price: number;
    quantity: number;
    image_url?: string;
    isWholesale?: boolean;
    is_on_sale?: boolean;
    sale_price?: number | null;
    original_price?: number; // preço cheio (antes da promoção)
    kit?: string; // rótulo do kit (ex.: "Kit Natal #A1B2"): o pedido é sinalizado como kit
    kitQty?: number; // unidades desta linha que pertencem ao kit
    kits?: Record<string, number>; // {rótulo do kit: nº de sacolinhas}; cada sacolinha tem valor adicional fixo
}

interface CartContextType {
    cart: CartItem[];
    addToCart: (product: any, quantity?: number) => void;
    addWholesaleBundleToCart: (items: any[]) => void;
    addKitToCart: (items: { product: any; quantity: number }[], kitLabel: string, bags?: number) => void;
    kitBagCount: number;
    kitBagFee: number;
    removeFromCart: (id: number) => void;
    updateQuantity: (id: number, delta: number) => void;
    clearCart: () => void;
    cartCount: number;
    cartTotal: number;
    wholesaleTotalRaw: number; // Sum of original prices before wholesale discount
    isWholesaleUnlocked: boolean;
    isReseller: boolean;
    isCartOpen: boolean;
    setIsCartOpen: (open: boolean) => void;
    openCart: () => void;
    closeCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const useCart = () => {
    const context = useContext(CartContext);
    if (!context) throw new Error('useCart must be used within a CartProvider');
    return context;
};

export const CartProvider = ({ children }: { children: ReactNode }) => {
    const [cart, setCart] = useState<CartItem[]>([]);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const { showToast } = useToast();
    const { user, token } = useAuth();
    const [isInitialized, setIsInitialized] = useState(false);

    const openCart = useCallback(() => setIsCartOpen(true), []);
    const closeCart = useCallback(() => setIsCartOpen(false), []);

    // 1. Load cart from localStorage on mount
    useEffect(() => {
        const savedCart = localStorage.getItem('cart');
        if (savedCart) {
            try {
                setCart(JSON.parse(savedCart));
            } catch (e) {
                console.error("Failed to parse cart from localStorage", e);
            }
        }
        setIsInitialized(true);
    }, []);

    // 2. Load cart from server when user logs in
    useEffect(() => {
        if (isInitialized && user && user.cart_json) {
            try {
                const serverCart = JSON.parse(user.cart_json);
                // Only load from server if local cart is empty to avoid overwriting current session
                if (cart.length === 0 && serverCart.length > 0) {
                    setCart(serverCart);
                    showToast("Seu carrinho foi recuperado!", "success");
                }
            } catch (e) {
                console.error("Failed to parse cart from server", e);
            }
        }
    }, [user, isInitialized]);

    // 3. Save cart to localStorage AND sync with backend
    useEffect(() => {
        if (!isInitialized) return;
        
        localStorage.setItem('cart', JSON.stringify(cart));
        
        // Sync with backend if logged in
        if (token) {
            const syncCart = async () => {
                try {
                    await fetch('/api/cart/sync', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                        },
                        body: JSON.stringify(cart)
                    });
                } catch (e) {
                    console.error("Failed to sync cart with server", e);
                }
            };
            // Debounce or just sync
            const timeoutId = setTimeout(syncCart, 1000);
            return () => clearTimeout(timeoutId);
        }
    }, [cart, token, isInitialized]);

    // 4. Mantém os preços do carrinho iguais aos da loja (ex.: Black Friday começando ou terminando
    //    com produtos já no carrinho). O servidor sempre cobra o preço atual; isto só alinha a tela.
    useEffect(() => {
        if (!isInitialized) return;
        let alive = true;
        const refreshPrices = async () => {
            try {
                const res = await fetch('/api/products', { cache: 'no-store' });
                if (!res.ok) return;
                const list = await res.json();
                if (!alive || !Array.isArray(list)) return;
                const byId = new Map<number, any>(list.map((p: any) => [Number(p.id), p]));
                setCart((prev) => {
                    let changed = false;
                    const next = prev.map((item) => {
                        const p = byId.get(Number(item.id));
                        if (!p) return item;
                        const full = Number(p.price || 0);
                        const onSale = !!(p.is_on_sale && p.sale_price && Number(p.sale_price) > 0 && Number(p.sale_price) < full);
                        // atacado parte sempre do preço cheio (35% aplicado no carrinho); varejo usa o promocional
                        const newPrice = item.isWholesale ? full : (onSale ? Number(p.sale_price) : full);
                        if (!(newPrice > 0) || Math.abs(newPrice - Number(item.price)) < 0.005) return item;
                        changed = true;
                        return {
                            ...item,
                            price: newPrice,
                            is_on_sale: onSale,
                            sale_price: onSale ? Number(p.sale_price) : null,
                            original_price: full,
                        };
                    });
                    return changed ? next : prev;
                });
            } catch { /* sem rede: mantém o carrinho como está */ }
        };
        refreshPrices();
        const id = setInterval(refreshPrices, 120_000);
        const onVisible = () => { if (document.visibilityState === 'visible') refreshPrices(); };
        document.addEventListener('visibilitychange', onVisible);
        return () => { alive = false; clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
    }, [isInitialized]);

    const addToCart = useCallback((product: any, quantityToAdd: number = 1) => {
        const qty = Math.max(1, quantityToAdd);
        trackAddToCart(product, qty);
        setCart((prev) => {
            const existingItem = prev.find((item) => item.id === product.id && !item.isWholesale);
            if (existingItem) {
                showToast(`${product.name}: +${qty} no carrinho!`, 'success');
                return prev.map((item) =>
                    (item.id === product.id && !item.isWholesale) ? { ...item, quantity: item.quantity + qty } : item
                );
            }
            showToast(`${product.name} (${qty}x) adicionado ao carrinho!`, 'success');
            return [...prev, { ...product, quantity: qty, isWholesale: false }];
        });
        setIsCartOpen(true);
    }, [showToast]);

    // Kit montado na página de kits: cada produto entra como linha normal do carrinho, marcada com o
    // rótulo do kit. Se o produto já estava no carrinho, as quantidades somam e a linha guarda quantas
    // unidades são do kit (kitQty).
    const addKitToCart = useCallback((items: { product: any; quantity: number }[], kitLabel: string, bags: number = 1) => {
        setCart((prev) => {
            let next = [...prev];
            for (const { product, quantity } of items) {
                const qty = Math.max(1, quantity);
                trackAddToCart(product, qty);
                const idx = next.findIndex((it) => it.id === product.id && !it.isWholesale);
                if (idx >= 0) {
                    const it = next[idx];
                    const kits = { ...(it.kits || (it.kit ? { [it.kit]: 1 } : {})), [kitLabel]: bags };
                    next[idx] = { ...it, quantity: it.quantity + qty, kits, kit: Object.keys(kits).join(' + '), kitQty: (it.kitQty || 0) + qty };
                } else {
                    next.push({ ...product, quantity: qty, isWholesale: false, kit: kitLabel, kitQty: qty, kits: { [kitLabel]: bags } });
                }
            }
            return next;
        });
        showToast(`${kitLabel} adicionado ao carrinho!`, 'success');
        setIsCartOpen(true);
    }, [showToast]);

    const addWholesaleBundleToCart = useCallback((items: any[]) => {
        setCart((prev) => {
            const wholesaleItems = items.map(item => ({
                ...item,
                quantity: item.quantity || 1,
                isWholesale: true,
                price: item.is_on_sale && item.sale_price && item.sale_price > 0
                    ? (item.original_price ?? item.price)
                    : item.price,
            }));
            
            showToast(`Kit Atacado de ${items.length} itens adicionado!`, 'success');
            return [...prev, ...wholesaleItems];
        });
        setIsCartOpen(true);
    }, [showToast]);

    const removeFromCart = useCallback((id: number) => {
        setCart((prev) => {
            const index = prev.findIndex(item => item.id === id);
            if (index === -1) return prev;
            const newCart = [...prev];
            newCart.splice(index, 1);
            return newCart;
        });
    }, []);

    const updateQuantity = useCallback((id: number, delta: number) => {
        setCart((prev) =>
            prev.map((item) => {
                if (item.id === id) {
                    const newQty = Math.max(1, item.quantity + delta);
                    return { ...item, quantity: newQty };
                }
                return item;
            })
        );
    }, []);

    const clearCart = useCallback(() => {
        setCart([]);
        localStorage.removeItem('cart');
        if (token) {
            fetch('/api/cart/sync', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify([])
            }).catch(e => console.error("Failed to clear cart on server", e));
        }
    }, [token]);

    // Sacolinha dos kits: R$ 7,99 fixo por sacolinha (o servidor recalcula; aqui é só exibição)
    const kitBagPerLabel: Record<string, number> = {};
    for (const it of cart) {
        const map = it.kits || (it.kit ? { [it.kit]: 1 } : {});
        for (const [label, n] of Object.entries(map)) kitBagPerLabel[label] = Math.max(kitBagPerLabel[label] || 0, Math.max(1, n));
    }
    const kitBagCount = Object.values(kitBagPerLabel).reduce((a, b) => a + b, 0);
    const kitBagFee = Math.round(kitBagCount * 7.99 * 100) / 100;

    const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
    
    const isReseller = !!user?.is_reseller;
    const wholesaleItemsCount = cart.filter(item => item.isWholesale || isReseller).reduce((acc, item) => acc + item.quantity, 0);
    const isWholesaleUnlocked = wholesaleItemsCount >= 10;
    
    const cartTotal = cart.reduce((acc, item) => {
        const isItemDiscounted = (item.isWholesale || isReseller) && isWholesaleUnlocked;
        const itemPrice = isItemDiscounted ? item.price * 0.65 : item.price;
        return acc + (itemPrice * item.quantity);
    }, 0);

    const wholesaleTotalRaw = cart.reduce((acc, item) => {
        return acc + (item.price * item.quantity);
    }, 0);

    return (
        <CartContext.Provider value={{ 
            cart, 
            addToCart, 
            addWholesaleBundleToCart,
            addKitToCart,
            kitBagCount,
            kitBagFee,
            removeFromCart, 
            updateQuantity, 
            clearCart,
            cartCount,
            cartTotal,
            wholesaleTotalRaw,
            isWholesaleUnlocked,
            isReseller,
            isCartOpen,
            setIsCartOpen,
            openCart,
            closeCart,
        }}>
            {children}
        </CartContext.Provider>
    );
};
