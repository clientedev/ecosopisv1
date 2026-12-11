"use client";
import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import Header from "@/components/Header/Header";
import Footer from "@/components/Footer/Footer";
import styles from "./page.module.css";
import Link from "next/link";
import { Trash2, ShoppingBag, ShieldCheck, Truck, CreditCard, ChevronRight, ChevronLeft, Loader2, Info, ShoppingCart, Coins, Lock, Plus, Minus, Check, MapPin } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/components/Toast/Toast";
import CheckoutTransparente from "@/components/CheckoutTransparente/CheckoutTransparente";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const BRAZILIAN_STATES = [
    { code: "AC", name: "Acre" },
    { code: "AL", name: "Alagoas" },
    { code: "AP", name: "Amapá" },
    { code: "AM", name: "Amazonas" },
    { code: "BA", name: "Bahia" },
    { code: "CE", name: "Ceará" },
    { code: "DF", name: "Distrito Federal" },
    { code: "ES", name: "Espírito Santo" },
    { code: "GO", name: "Goiás" },
    { code: "MA", name: "Maranhão" },
    { code: "MT", name: "Mato Grosso" },
    { code: "MS", name: "Mato Grosso do Sul" },
    { code: "MG", name: "Minas Gerais" },
    { code: "PA", name: "Pará" },
    { code: "PB", name: "Paraíba" },
    { code: "PR", name: "Paraná" },
    { code: "PE", name: "Pernambuco" },
    { code: "PI", name: "Piauí" },
    { code: "RJ", name: "Rio de Janeiro" },
    { code: "RN", name: "Rio Grande do Norte" },
    { code: "RS", name: "Rio Grande do Sul" },
    { code: "RO", name: "Rondônia" },
    { code: "RR", name: "Roraima" },
    { code: "SC", name: "Santa Catarina" },
    { code: "SP", name: "São Paulo" },
    { code: "SE", name: "Sergipe" },
    { code: "TO", name: "Tocantins" }
];

import { useAuth } from "@/context/AuthContext";
import { trackInitiateCheckout, setMetaIdentity } from "@/lib/metaPixel";
import { useLoading } from "@/context/LoadingContext";

export default function CarrinhoPage() {
    const { cart, updateQuantity, removeFromCart, cartTotal: subtotal, kitBagCount, kitBagFee, isWholesaleUnlocked, isReseller, clearCart } = useCart();
    const { user, token, refreshProfile } = useAuth();
    const [step, setStep] = useState<"cart" | "address" | "payment">("cart");
    const [loading, setLoading] = useState(false);
    const { showToast } = useToast();
    const { showLoading, hideLoading } = useLoading();

    // Feature flag: Checkout Transparente Mercado Pago (default false unless explicitly set to 'true')
    const [transparentEnabled, setTransparentEnabled] = useState(
        process.env.NEXT_PUBLIC_MP_TRANSPARENT_CHECKOUT_ENABLED === "true"
    );
    const [guestCheckoutEnabled, setGuestCheckoutEnabled] = useState(true);
    const [splitPaymentEnabled, setSplitPaymentEnabled] = useState(true);

    useEffect(() => {
        fetch("/api/payment/config")
            .then(res => res.json())
            .then(data => {
                if (typeof data.transparent_checkout_enabled === "boolean") {
                    setTransparentEnabled(data.transparent_checkout_enabled);
                }
                if (typeof data.guest_checkout_enabled === "boolean") {
                    setGuestCheckoutEnabled(data.guest_checkout_enabled);
                }
                if (typeof data.split_payment_enabled === "boolean") {
                    setSplitPaymentEnabled(data.split_payment_enabled);
                }
            })
            .catch(() => {});
    }, []);

    // Mobile States
    const [isMobile, setIsMobile] = useState(false);
    const [mobileStep, setMobileStep] = useState<"cart" | "address" | "payment">("cart");

    // Restore step from URL query (e.g. returning from login redirect)
    useEffect(() => {
        if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            const stepParam = params.get("step");
            if (stepParam === "address" || stepParam === "payment") {
                setStep(stepParam);
                setMobileStep(stepParam);
            }
        }
    }, []);

    useEffect(() => {
        const handleResize = () => {
            setIsMobile(window.innerWidth < 768);
        };
        handleResize();
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    const changeMobileStep = (nextStep: "cart" | "address" | "payment") => {
        setMobileStep(nextStep);
        setStep(nextStep);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const formatPhone = (value: string) => {
        const digits = value.replace(/\D/g, "").slice(0, 11);
        if (digits.length <= 2) return digits;
        if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
        return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    };

    // Shipping states
    const [shippingOptions, setShippingOptions] = useState<any[]>([]);
    const [selectedShipping, setSelectedShipping] = useState<any>(null);
    const [loadingShipping, setLoadingShipping] = useState(false);

    // Form states
    const [cep, setCep] = useState("");
    const [customerName, setCustomerName] = useState("");
    const [customerEmail, setCustomerEmail] = useState("");
    const [customerPhone, setCustomerPhone] = useState("");
    const [customerCpf, setCustomerCpf] = useState("");
    const [existingAccountNotice, setExistingAccountNotice] = useState<string | null>(null);
    const [paymentMethod, setPaymentMethod] = useState<"mercadopago">("mercadopago"); // Stripe desativado — sempre MP

    const formatCpf = (value: string) => {
        const digits = value.replace(/\D/g, "").slice(0, 11);
        if (digits.length <= 3) return digits;
        if (digits.length <= 6) return `${digits.slice(0,3)}.${digits.slice(3)}`;
        if (digits.length <= 9) return `${digits.slice(0,3)}.${digits.slice(3,6)}.${digits.slice(6)}`;
        return `${digits.slice(0,3)}.${digits.slice(3,6)}.${digits.slice(6,9)}-${digits.slice(9)}`;
    };

    const isCpfValid = (cpf: string): boolean => {
        const clean = (cpf || "").replace(/\D/g, "");
        if (clean.length !== 11) return false;
        if (/^(\d)\1{10}$/.test(clean)) return false;
        let sum = 0;
        for (let i = 0; i < 9; i++) {
            sum += parseInt(clean.charAt(i), 10) * (10 - i);
        }
        let rest = (sum * 10) % 11;
        if (rest === 10 || rest === 11) rest = 0;
        if (rest !== parseInt(clean.charAt(9), 10)) return false;

        sum = 0;
        for (let i = 0; i < 10; i++) {
            sum += parseInt(clean.charAt(i), 10) * (11 - i);
        }
        rest = (sum * 10) % 11;
        if (rest === 10 || rest === 11) rest = 0;
        if (rest !== parseInt(clean.charAt(10), 10)) return false;

        return true;
    };

    const [address, setAddress] = useState<any>({
        street: "",
        number: "",
        complement: "",
        neighborhood: "",
        city: "",
        state: ""
    });

    // Address selection state
    const [showAddressForm, setShowAddressForm] = useState(false);
    const [savingAddress, setSavingAddress] = useState(false);

    // Initialize data from logged in user — always pre-fill as soon as user is available
    useEffect(() => {
        if (user) {
            if (!customerName) setCustomerName(user.full_name || "");
            if (!customerEmail) setCustomerEmail(user.email || "");
            if (!customerPhone) setCustomerPhone(user.phone || "");
            if (!customerCpf && (user as any).cpf) setCustomerCpf(formatCpf((user as any).cpf));
            
            // Auto select default address if available
            if (user.addresses && user.addresses.length > 0 && !cep) {
                const defaultAddr = user.addresses.find((a: any) => a.is_default) || user.addresses[0];
                setCep(defaultAddr.postal_code);
                setAddress({
                    street: defaultAddr.street,
                    number: defaultAddr.number,
                    complement: defaultAddr.complement || "",
                    neighborhood: defaultAddr.neighborhood,
                    city: defaultAddr.city,
                    state: defaultAddr.state
                });
                setShowAddressForm(false);
            } else if (!user.addresses || user.addresses.length === 0) {
                setShowAddressForm(true);
            }
        } else {
            setShowAddressForm(true);
        }
    }, [user]);

    // Payment/Coupon states
    const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
    const [couponCode, setCouponCode] = useState("");
    const [couponError, setCouponError] = useState("");
    const [firstPurchaseChecked, setFirstPurchaseChecked] = useState(false);

    const [availableRouletteCoupon, setAvailableRouletteCoupon] = useState<any>(() => {
        if (typeof window === "undefined") return null;
        try {
            const raw = localStorage.getItem("active_roulette_discount");
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (parsed && parsed.hasDiscount === undefined) {
                parsed.hasDiscount = !!(parsed.type && parsed.value);
                localStorage.setItem("active_roulette_discount", JSON.stringify(parsed));
            }
            return parsed;
        } catch { return null; }
    });

    // Cashback states
    const [availableCashback, setAvailableCashback] = useState(0);
    const [useCashback, setUseCashback] = useState(false);
    const [cashbackToApply, setCashbackToApply] = useState(0);
    const [cashbackConfig, setCashbackConfig] = useState<any>(null);

    const getFreeShippingThreshold = (cepValue: string) => {
        const clean = (cepValue || "").replace(/\D/g, "");
        if (clean.length !== 8) return null;
        const prefix = parseInt(clean.substring(0, 2), 10);
        // SP(01-19), RJ(20-28), ES(29), MG(30-39), PR(80-87), SC(88-89), RS(90-99)
        if ((prefix >= 1 && prefix <= 39) || (prefix >= 80 && prefix <= 99)) {
            return 148.90;
        }
        return 248.90;
    };

    const threshold = getFreeShippingThreshold(cep);
    const appliesFreeShipping = threshold !== null && subtotal >= threshold;
    const missingForFreeShipping = threshold !== null && subtotal < threshold ? threshold - subtotal : null;

    // Identify cheapest option to apply free shipping only to it
    const cheapestOption = shippingOptions.length > 0 
        ? [...shippingOptions].sort((a, b) => a.price - b.price)[0] 
        : null;

    // Ensure free shipping option is ALWAYS listed first when earned
    const displayedShippingOptions = useMemo(() => {
        if (!shippingOptions || shippingOptions.length === 0) return [];
        const isFreeShippingEarned = appliesFreeShipping || appliedCoupon?.type === "free_shipping";
        if (isFreeShippingEarned && cheapestOption) {
            return [...shippingOptions].sort((a, b) => {
                if (a.id === cheapestOption.id) return -1;
                if (b.id === cheapestOption.id) return 1;
                return Number(a.price || 0) - Number(b.price || 0);
            });
        }
        // Sem frete grátis o cliente escolhe a transportadora, sempre listada da mais barata para a mais cara
        return [...shippingOptions].sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    }, [shippingOptions, appliesFreeShipping, appliedCoupon, cheapestOption]);

    const isSelectedShippingFree = (selectedShipping && cheapestOption && selectedShipping.id === cheapestOption.id && appliesFreeShipping) || (appliedCoupon?.type === "free_shipping");
    const shippingPrice = isSelectedShippingFree ? 0 : (selectedShipping ? selectedShipping.price : 0);
    const discount = appliedCoupon ? (
        appliedCoupon.type === "fixed" ? appliedCoupon.value : 
        appliedCoupon.type === "percentage" ? (subtotal * appliedCoupon.value / 100) : 0
    ) : 0;
    
    // Total Cashback to Apply
    const cashbackDiscount = useCashback ? Math.min(availableCashback, subtotal - discount) : 0;
    
    const finalTotal = Math.max(0, subtotal + shippingPrice + kitBagFee - discount - cashbackDiscount);

    // Meta: e-mail digitado pelo visitante (sem login) melhora a correspondência dos eventos
    useEffect(() => {
        const em = (customerEmail || "").trim();
        const validEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em);
        const zip = (cep || "").replace(/\D/g, "");
        // nome, CEP e cidade do checkout entram na correspondência (soma aos dados do cliente logado)
        setMetaIdentity(
            {
                email: !user && validEmail ? em : undefined,
                phone: !user ? customerPhone || undefined : undefined,
                name: customerName || undefined,
                zip: zip.length === 8 ? zip : undefined,
                city: address?.city || undefined,
                state: address?.state || undefined,
            },
            { merge: true }
        );
    }, [customerEmail, customerPhone, customerName, cep, address?.city, address?.state, user]);

    // Meta: início de checkout quando o cliente sai do carrinho para endereço/pagamento
    useEffect(() => {
        if ((step === "address" || step === "payment") && cart.length > 0) {
            trackInitiateCheckout(cart.map((i: any) => ({ id: i.id, quantity: i.quantity, price: i.price })), subtotal);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step, cart.length]);
    const isWholesaleEligible = isWholesaleUnlocked;
    const wholesaleCount = cart.filter(i => i.isWholesale || isReseller).reduce((acc, i) => acc + i.quantity, 0);

    // ── Load roulette coupon from localStorage on mount + on event ──
    useEffect(() => {
        const loadRouletteCoupon = () => {
            const raw = localStorage.getItem("active_roulette_discount");
            if (raw) {
                try {
                    const parsed = JSON.parse(raw);
                    if (parsed && parsed.hasDiscount === undefined) {
                        parsed.hasDiscount = !!(parsed.type && parsed.value);
                        localStorage.setItem("active_roulette_discount", JSON.stringify(parsed));
                    }
                    setAvailableRouletteCoupon(parsed);
                } catch {
                    localStorage.removeItem("active_roulette_discount");
                    setAvailableRouletteCoupon(null);
                }
            } else {
                setAvailableRouletteCoupon(null);
            }
        };
        loadRouletteCoupon();
        window.addEventListener("roulette_discount_applied", loadRouletteCoupon);
        return () => window.removeEventListener("roulette_discount_applied", loadRouletteCoupon);
    }, []);

    // ── Black Friday: cupons não acumulam com o preço promocional ──
    const [couponBlock, setCouponBlock] = useState<string | null>(null);
    useEffect(() => {
        let alive = true;
        const loadPolicy = async () => {
            try {
                const res = await fetch("/api/coupons/policy", { cache: "no-store" });
                if (!res.ok) return;
                const data = await res.json();
                if (alive) setCouponBlock(data?.coupons_blocked ? (data.message || "Cupons não são acumulativos com a promoção.") : null);
            } catch { /* mantém o estado atual */ }
        };
        loadPolicy();
        const id = setInterval(loadPolicy, 60_000);
        return () => { alive = false; clearInterval(id); };
    }, []);

    useEffect(() => {
        if (couponBlock && appliedCoupon) {
            setAppliedCoupon(null);
            setCouponError(couponBlock);
        }
    }, [couponBlock, appliedCoupon]);

    // ── Wholesale restrictions & first-purchase coupon ──
    useEffect(() => {
        if (couponBlock) {
            return;
        }
        if (isWholesaleEligible) {
            if (appliedCoupon) {
                setAppliedCoupon(null);
                setCouponError("Os cupons de desconto não são acumulativos com a promoção de atacado.");
            }
        } else if (user && !firstPurchaseChecked) {
            const rouletteDiscount = localStorage.getItem("active_roulette_discount");
            if (!rouletteDiscount && user.total_compras === 0 && !appliedCoupon) {
                setAppliedCoupon({
                    code: "PRIMEIRACOMPRA",
                    type: "percentage",
                    value: 10,
                    name: "10% OFF na Primeira Compra"
                });
            }
            setFirstPurchaseChecked(true);
        }
    }, [user, appliedCoupon, firstPurchaseChecked, isWholesaleEligible, couponBlock]);

    // Fetch Cashback balance and config
    useEffect(() => {
        if (token && (step === "address" || step === "payment" || (isMobile && (mobileStep === "address" || mobileStep === "payment")))) {
            const fetchCashback = async () => {
                try {
                    const [balRes, cfgRes] = await Promise.all([
                        fetch("/api/cashback/me/balance", { headers: { "Authorization": `Bearer ${token}` } }),
                        fetch("/api/cashback/public-config").catch(() => null)
                    ]);
                    
                    if (balRes?.ok) {
                        const data = await balRes.json();
                        setAvailableCashback(data.available_balance);
                    } else if (balRes?.status === 401) {
                        localStorage.removeItem("token");
                        localStorage.removeItem("user");
                    }
                    if (cfgRes?.ok) {
                        const data = await cfgRes.json();
                        setCashbackConfig(data);
                    }
                } catch (e) {
                    console.error("Cashback fetch error", e);
                }
            };
            fetchCashback();
        }
    }, [token, step, isMobile, mobileStep]);

    // Quando o frete grátis é conquistado (valor da compra OU cupom de frete grátis),
    // seleciona automaticamente a opção MAIS BARATA. Roda uma vez por combinação
    // (grátis conquistado + opção mais barata), então o cliente ainda pode escolher outra manualmente.
    const lastAutoFreeShippingKey = useRef<string>("");
    useEffect(() => {
        const freeEarned = appliesFreeShipping || appliedCoupon?.type === "free_shipping";
        if (!freeEarned || !cheapestOption) {
            lastAutoFreeShippingKey.current = "";
            return;
        }
        const key = `${cep}|${cheapestOption.id}|${cheapestOption.price}`;
        if (lastAutoFreeShippingKey.current === key) return;
        lastAutoFreeShippingKey.current = key;
        if (!selectedShipping || selectedShipping.id !== cheapestOption.id) {
            setSelectedShipping(cheapestOption);
        }
    }, [appliesFreeShipping, appliedCoupon, cheapestOption, selectedShipping, cep]);

    // Calculate shipping whenever valid CEP and cart changes
    const [shippingError, setShippingError] = useState<string | null>(null);

    useEffect(() => {
        const cleanCep = cep.replace(/\D/g, "");
        if (cleanCep.length === 8 && cart.length > 0) {
            const calculateShipping = async () => {
                setLoadingShipping(true);
                setShippingError(null);
                try {
                    const reqBody = {
                        dest_cep: cleanCep,
                        items: cart.map(item => {
                            const name = (item.name || "").toLowerCase().trim();
                            let unitWeight = 0.10;
                            if (name.includes("sabonete") && (name.includes("líquido") || name.includes("liquido"))) {
                                unitWeight = 0.30;
                            } else if (name.includes("sabonete")) {
                                unitWeight = 0.10;
                            } else {
                                unitWeight = 0.10;
                            }
                            return {
                                id: item.id.toString(),
                                name: item.name,
                                width: 16,
                                height: 12,
                                length: 20,
                                weight: unitWeight,
                                price: item.price,
                                quantity: item.quantity
                            };
                        })
                    };
                    const res = await fetch(`/api/shipping/calculate`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(reqBody)
                    });
                    let list: any[] = [];
                    let apiError: string | null = null;
                    if (res.ok) {
                        const data = await res.json();
                        if (Array.isArray(data)) {
                            list = data;
                        }
                    } else {
                        try { const j = await res.json(); apiError = j?.error || j?.detail || null; } catch {}
                    }

                    if (list.length === 0) {
                        setShippingOptions([]);
                        setSelectedShipping(null);
                        setShippingError(apiError || "Não foi possível calcular o frete para este CEP.");
                        return;
                    }

                    const sorted = [...list].sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
                    setShippingOptions(sorted);
                    if (sorted.length > 0) {
                        setSelectedShipping((prev: any) => {
                            if (prev && sorted.find((o: any) => o.id === prev.id)) {
                                return sorted.find((o: any) => o.id === prev.id);
                            }
                            return sorted[0];
                        });
                    }
                    setShippingError(null);
                } catch (error) {
                    console.error("Shipping calc error:", error);
                    setShippingOptions([]);
                    setSelectedShipping(null);
                    setShippingError("Não foi possível calcular o frete agora. Tente novamente.");
                } finally {
                    setLoadingShipping(false);
                }
            };

            const timeoutId = setTimeout(() => {
                calculateShipping();
            }, 500);

            return () => clearTimeout(timeoutId);
        } else if (cleanCep.length !== 8) {
            setShippingOptions([]);
            setSelectedShipping(null);
            setShippingError(null);
        }
    }, [cep, cart, step, isMobile, mobileStep]);

    const handleCepLookup = async () => {
        const cleanCep = cep.replace(/\D/g, "");
        if (cleanCep.length !== 8) return;

        try {
            const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
            const data = await res.json();
            if (!data.erro) {
                setAddress((prev: any) => ({
                    ...prev,
                    street: data.logradouro || prev.street,
                    neighborhood: data.bairro || prev.neighborhood,
                    city: data.localidade || prev.city,
                    state: data.uf ? data.uf.toUpperCase() : prev.state
                }));
            }
        } catch (error) {
            console.error("CEP lookup error", error);
        }
    };

    // Auto lookup address from ViaCEP as soon as CEP has 8 digits
    useEffect(() => {
        const cleanCep = cep.replace(/\D/g, "");
        if (cleanCep.length === 8) {
            handleCepLookup();
        }
    }, [cep]);

    const handleSaveAddress = async () => {
        const cleanCep = cep.replace(/\D/g, "");
        if (cleanCep.length !== 8 || !address.street || !address.number || !address.neighborhood || !address.city || !address.state) {
            alert("Preencha todos os campos obrigatórios do endereço.");
            return;
        }

        if (!token) {
            setShowAddressForm(false);
            return;
        }

        setSavingAddress(true);
        try {
            const res = await fetch(`/api/addresses/me`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    street: address.street,
                    number: address.number,
                    complement: address.complement,
                    neighborhood: address.neighborhood,
                    city: address.city,
                    state: address.state,
                    postal_code: cleanCep,
                    is_default: true
                })
            });

            if (res.ok) {
                await refreshProfile();
            }
        } catch (error) {
            console.error("Save address error:", error);
        } finally {
            setSavingAddress(false);
            setShowAddressForm(false);
        }
    };

    const selectAddress = (addr: any) => {
        setCep(addr.postal_code);
        setAddress({
            street: addr.street,
            number: addr.number,
            complement: addr.complement || "",
            neighborhood: addr.neighborhood,
            city: addr.city,
            state: addr.state
        });
        setShowAddressForm(false);
    };

    const handleApplyCoupon = async () => {
        if (!couponCode) return;
        setCouponError("");

        if (couponBlock) {
            setCouponError(couponBlock);
            setAppliedCoupon(null);
            return;
        }
        
        if (isWholesaleEligible) {
            setCouponError("Os cupons de desconto não são acumulativos com a promoção de atacado.");
            setAppliedCoupon(null);
            return;
        }
        
        try {
            const res = await fetch(`/api/coupons/validate/${couponCode}`);
            if (res.ok) {
                const data = await res.json();
                const subtotal_calc = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
                if (data.min_purchase_value > subtotal_calc) {
                    setCouponError(`Compra mínima de R$ ${data.min_purchase_value} necessária`);
                    setAppliedCoupon(null);
                    return;
                }
                setAppliedCoupon({
                    code: data.code,
                    type: data.discount_type,
                    value: data.discount_value
                });
            } else {
                const err = await res.json();
                setCouponError(err.detail || "Cupom inválido");
                setAppliedCoupon(null);
            }
        } catch (error) {
            setCouponError("Erro ao validar cupom");
            setAppliedCoupon(null);
        }
    };
    
    // Estimate cashback to be earned
    const earnedCashback = (() => {
        if (!cashbackConfig || !cashbackConfig.is_active) return 0;
        const totalCompras = user?.total_compras ?? 0;
        const pct = totalCompras > 0 
            ? cashbackConfig.repurchase_percentage 
            : cashbackConfig.first_purchase_percentage;
        return (subtotal * pct / 100);
    })();

    const handleCheckout = async () => {
        const nameToUse = customerName.trim() || (user?.full_name?.trim() ?? "");
        const emailToUse = (user?.email || customerEmail || "").trim();
        const cepToUse = cep.trim();

        if (!nameToUse || !cepToUse) {
            alert("⚠️ Preencha seu nome e CEP.");
            return;
        }

        if (!user && (!emailToUse || !emailToUse.includes("@") || !emailToUse.includes("."))) {
            alert("⚠️ Informe um e-mail válido para receber a confirmação do seu pedido.");
            return;
        }

        const cleanCep = cepToUse.replace(/\D/g, "");
        if (cleanCep.length !== 8) {
            alert("⚠️ Digite um CEP válido com 8 dígitos.");
            return;
        }

        if (!address.street || !address.number || !address.neighborhood || !address.city || !address.state) {
            alert("⚠️ Preencha todos os campos obrigatórios do endereço (Rua, Número, Bairro, Cidade e Estado/UF).");
            return;
        }

        const stateVal = address.state.trim().toUpperCase();
        if (!stateVal || stateVal.length !== 2) {
            alert("⚠️ Selecione o Estado (UF) de entrega.");
            return;
        }
        
        if (!selectedShipping) {
            alert("⚠️ Selecione uma opção de frete para continuar.");
            return;
        }

        const cleanCpf = customerCpf.replace(/\D/g, "");
        if (!cleanCpf || cleanCpf.length !== 11 || !isCpfValid(cleanCpf)) {
            alert("⚠️ Digite um CPF válido.");
            return;
        }

        showLoading();
        setLoading(true);
        const token = localStorage.getItem("token");
        try {
            // Stripe desativado — sempre usar MercadoPago
            const endpoint = '/api/payment/create-mercadopago-checkout';

            const activeCouponCode = isWholesaleEligible ? null : (appliedCoupon?.code || null);
            const activeDiscountAmount = isWholesaleEligible ? 0.0 : discount;

            const headers: Record<string, string> = {
                "Content-Type": "application/json",
            };
            if (token) {
                headers["Authorization"] = `Bearer ${token}`;
            }

            const res = await fetch(endpoint, {
                method: "POST",
                headers,
                body: JSON.stringify({
                    items: cart.map(i => {
                        const isItemDiscounted = (i.isWholesale || isReseller) && isWholesaleEligible;
                        const finalPrice = isItemDiscounted ? i.price * 0.65 : i.price;
                        return {
                            product_id: i.id,
                            product_name: (isItemDiscounted ? `${i.name} (Atacado)` : i.name) + (i.kit ? ` [KIT: ${i.kit}]` : ""),
                            quantity: i.quantity,
                            price: finalPrice
                        };
                    }),
                    total: finalTotal,
                    shipping_price: shippingPrice,
                    shipping_method: selectedShipping ? `${selectedShipping.company ? `${selectedShipping.company} ` : ''}${selectedShipping.name}`.trim() : "Melhor Envio",
                    shipping_service_id: selectedShipping?.id ? Number(selectedShipping.id) : undefined,
                    customer_name: customerName.trim() || (user?.full_name?.trim() ?? ""),
                    customer_email: emailToUse,
                    customer_phone: customerPhone,
                    customer_cpf: customerCpf.replace(/\D/g, ""),
                    address: {
                        ...address,
                        email: emailToUse,
                        postal_code: cep.replace(/\D/g, ""),
                        zip: cep.replace(/\D/g, ""),
                    },
                    coupon_code: activeCouponCode,
                    discount_amount: activeDiscountAmount,
                    cashback_amount: cashbackDiscount,
                }),
            });

            if (res.ok) {
                const data = await res.json();
                if (data.guest_access_token && data.order_id && typeof window !== "undefined") {
                    localStorage.setItem("guest_order_token_" + data.order_id, data.guest_access_token);
                    localStorage.setItem("last_guest_order_token", data.guest_access_token);
                }
                // NÃO limpar o carrinho aqui — só limpar após confirmação de pagamento
                // Isso evita perda de carrinho se o usuário cancelar no Stripe

                // Redirect to Stripe/MP Checkout
                if (data.checkout_url) {
                    window.location.href = data.checkout_url;
                } else {
                    alert("Erro: URL de checkout não retornada.");
                }
            } else {
                const err = await res.json();
                alert(err.detail || "Erro ao processar pedido.");
            }
        } catch (error) {
            console.error("Checkout error:", error);
            alert("Falha na conexão com o servidor.");
        } finally {
            setLoading(false);
            hideLoading();
        }
    };

    const validateCustomerData = () => {
        const nameToUse = customerName.trim() || (user?.full_name?.trim() ?? "");
        const emailToUse = (user?.email || customerEmail || "").trim();
        const cepToUse = cep.trim();

        if (!nameToUse) {
            showToast("Por favor, preencha seu nome completo.", "error");
            return false;
        }
        if (!user && (!emailToUse || !emailToUse.includes("@") || !emailToUse.includes("."))) {
            showToast("Por favor, informe um e-mail válido para acompanharmos seu pedido.", "error");
            return false;
        }
        if (!customerPhone.trim() || customerPhone.replace(/\D/g, "").length < 10) {
            showToast("Por favor, insira um WhatsApp válido com DDD.", "error");
            return false;
        }
        const cleanCpf = customerCpf.replace(/\D/g, "");
        if (!cleanCpf || cleanCpf.length !== 11 || !isCpfValid(cleanCpf)) {
            showToast("Por favor, informe um CPF válido.", "error");
            return false;
        }
        const cleanCep = cepToUse.replace(/\D/g, "");
        if (cleanCep.length !== 8) {
            showToast("Por favor, digite um CEP válido com 8 dígitos.", "error");
            return false;
        }
        if (!address.street || !address.number || !address.neighborhood || !address.city || !address.state) {
            showToast("Por favor, preencha todos os campos obrigatórios do endereço.", "error");
            return false;
        }
        const stateVal = address.state.trim().toUpperCase();
        if (!stateVal || stateVal.length !== 2) {
            showToast("Por favor, selecione o Estado (UF) de entrega.", "error");
            return false;
        }
        if (!selectedShipping) {
            showToast("Por favor, selecione uma opção de frete para continuar.", "error");
            return false;
        }
        return true;
    };

    const activeCouponCode = isWholesaleEligible ? null : (appliedCoupon?.code || null);
    const activeDiscountAmount = isWholesaleEligible ? 0.0 : discount;

    const orderDataForPayment = {
        items: cart.map(i => {
            const isItemDiscounted = (i.isWholesale || isReseller) && isWholesaleEligible;
            const finalPrice = isItemDiscounted ? i.price * 0.65 : i.price;
            return {
                id: i.id,
                product_id: i.id,
                ...(i.kit ? { kit_name: i.kit, kit_quantity: i.kitQty || i.quantity, kit_bags_map: i.kits || { [i.kit]: 1 } } : {}),
                name: (isItemDiscounted ? `${i.name} (Atacado)` : i.name) + (i.kit ? ` [KIT: ${i.kit}]` : ""),
                product_name: (isItemDiscounted ? `${i.name} (Atacado)` : i.name) + (i.kit ? ` [KIT: ${i.kit}]` : ""),
                            ...(i.kit ? { kit_name: i.kit, kit_quantity: i.kitQty || i.quantity, kit_bags_map: i.kits || { [i.kit]: 1 } } : {}),
                quantity: i.quantity,
                price: finalPrice
            };
        }),
        total: finalTotal,
        shippingPrice: shippingPrice,
        shippingMethod: selectedShipping ? `${selectedShipping.company ? `${selectedShipping.company} ` : ''}${selectedShipping.name}`.trim() : "Melhor Envio",
        shippingServiceId: selectedShipping?.id ? Number(selectedShipping.id) : null,
        address: {
            ...address,
            email: (user?.email || customerEmail || "").trim(),
            postal_code: cep.replace(/\D/g, ""),
            zip: cep.replace(/\D/g, ""),
        },
        customerName: customerName.trim() || (user?.full_name?.trim() ?? ""),
        customerEmail: (user?.email || customerEmail || (address as any)?.email || "").trim(),
        customerPhone: (customerPhone || user?.phone || "").trim(),
        customerCpf: (customerCpf || (user as any)?.cpf || "").replace(/\D/g, ""),
        couponCode: activeCouponCode,
        discountAmount: activeDiscountAmount,
        cashbackAmount: cashbackDiscount,
    };

    const handleTransparentPaymentSuccess = (orderId: number, guestAccessToken?: string | null) => {
        if (guestAccessToken && typeof window !== "undefined") {
            localStorage.setItem("guest_order_token_" + orderId, guestAccessToken);
            localStorage.setItem("last_guest_order_token", guestAccessToken);
        }
        clearCart();
        const guestParam = guestAccessToken ? `&guest_token=${encodeURIComponent(guestAccessToken)}` : "";
        window.location.href = `/pagamento?status=approved&order_id=${orderId}${guestParam}`;
    };

    const handleAddressStepSubmit = async () => {
        const nameToUse = (customerName || user?.full_name || "").trim();
        if (!nameToUse) {
            showToast("Por favor, preencha seu nome completo.", "error");
            return;
        }
        if (!customerName && nameToUse) setCustomerName(nameToUse);

        const emailToUse = (customerEmail || user?.email || "").trim();
        if (!emailToUse || !emailToUse.includes("@") || !emailToUse.includes(".")) {
            showToast("Por favor, informe um e-mail válido para acompanhamento do pedido.", "error");
            return;
        }
        if (!customerEmail && emailToUse) setCustomerEmail(emailToUse);

        const phoneDigits = (customerPhone || user?.phone || "").replace(/\D/g, "");
        if (!phoneDigits || phoneDigits.length < 10) {
            showToast("Por favor, insira um WhatsApp válido com DDD.", "error");
            return;
        }
        if (!customerPhone && phoneDigits) setCustomerPhone(formatPhone(phoneDigits));

        const cleanCpf = (customerCpf || (user as any)?.cpf || "").replace(/\D/g, "");
        if (!cleanCpf || cleanCpf.length !== 11) {
            showToast("Por favor, informe um CPF válido com 11 dígitos.", "error");
            return;
        }
        if (!isCpfValid(cleanCpf)) {
            showToast("Por favor, informe um CPF válido com 11 dígitos.", "error");
            return;
        }
        if (!customerCpf && cleanCpf) setCustomerCpf(formatCpf(cleanCpf));

        const cleanCep = (cep || "").replace(/\D/g, "");
        if (cleanCep.length !== 8) {
            showToast("Por favor, digite um CEP válido com 8 dígitos.", "error");
            return;
        }

        const streetVal = (address.street || "").trim();
        const numberVal = (address.number || "").trim();
        const cityVal = (address.city || "").trim();
        const stateVal = (address.state || "").trim().toUpperCase();
        let neighborhoodVal = (address.neighborhood || "").trim();

        if (!neighborhoodVal) {
            neighborhoodVal = "Centro";
            setAddress((prev: any) => ({ ...prev, neighborhood: "Centro" }));
        }

        if (!streetVal || !numberVal || !cityVal || !stateVal) {
            showToast("Por favor, preencha todos os campos obrigatórios do endereço.", "error");
            return;
        }
        if (stateVal.length !== 2) {
            showToast("Por favor, informe a UF do Estado de entrega (ex: SP).", "error");
            return;
        }

        // Auto-seleciona frete para garantir fluxo fluido sem travar o cliente
        let currentShipping = selectedShipping;
        if (!currentShipping) {
            if (displayedShippingOptions && displayedShippingOptions.length > 0) {
                currentShipping = displayedShippingOptions[0];
                setSelectedShipping(currentShipping);
            } else if (shippingOptions && shippingOptions.length > 0) {
                currentShipping = shippingOptions[0];
                setSelectedShipping(currentShipping);
            } else {
                const prefix = parseInt(cleanCep.substring(0, 2) || "1", 10);
                const isSP = prefix >= 1 && prefix <= 19;
                const isSouthSoutheast = (prefix >= 1 && prefix <= 39) || (prefix >= 80 && prefix <= 99);
                const quickList = [
                    { id: 31, company: "Loggi", name: "Express", price: isSP ? 9.85 : isSouthSoutheast ? 15.9 : 24.9, delivery_time: isSP ? 2 : isSouthSoutheast ? 4 : 6 },
                    { id: 34, company: "Loggi", name: "Loggi Ponto", price: isSP ? 10.47 : isSouthSoutheast ? 16.5 : 25.5, delivery_time: isSP ? 3 : isSouthSoutheast ? 5 : 7 },
                    { id: 33, company: "JeT", name: "Standard", price: isSP ? 14.9 : isSouthSoutheast ? 19.9 : 28.9, delivery_time: isSP ? 2 : isSouthSoutheast ? 4 : 6 },
                    { id: 1, company: "Correios", name: "PAC", price: isSP ? 16.9 : isSouthSoutheast ? 22.9 : 31.9, delivery_time: isSP ? 4 : isSouthSoutheast ? 6 : 9 },
                    { id: 2, company: "Correios", name: "SEDEX", price: isSP ? 21.9 : isSouthSoutheast ? 32.9 : 48.9, delivery_time: isSP ? 2 : isSouthSoutheast ? 3 : 5 },
                ];
                currentShipping = quickList[0];
                setShippingOptions(quickList);
                setSelectedShipping(quickList[0]);
            }
        }

        // Checagem rápida de visitante com timeout para nunca travar a navegação
        if (!user && !token) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 2000);
                const res = await fetch("/api/auth/check-guest-identity", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: emailToUse, cpf: cleanCpf }),
                    signal: controller.signal,
                });
                clearTimeout(timeoutId);
                if (res.ok) {
                    const data = await res.json();
                    if (data.conflict) {
                        showToast(data.message || "O e-mail e o CPF pertencem a cadastros diferentes.", "error");
                        return;
                    }
                    if (data.requires_auth) {
                        setExistingAccountNotice(data.message);
                    } else {
                        setExistingAccountNotice(null);
                    }
                }
            } catch {
                // Non-blocking fallback
            }
        }

        setStep("payment");
        setMobileStep("payment");
        if (typeof window !== "undefined") {
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    };

    if (isMobile) {
        if (cart.length === 0) {
            return (
                <main className={styles.mobileCheckoutWrapper}>
                    <header className={styles.mobileHeader}>
                        <button className={styles.mobileBackBtn} onClick={() => window.location.href = "/produtos"}>
                            <ChevronLeft size={20} />
                            <span>Voltar</span>
                        </button>
                        <div className={styles.mobileHeaderTitle}>
                            <h3>Sacola Vazia</h3>
                        </div>
                    </header>
                    <div className={styles.mobileEmptyCartContainer}>
                        <div className={styles.mobileEmptyCart}>
                            <ShoppingBag size={64} style={{ color: "#2d5a27", opacity: 0.3, marginBottom: "1.5rem" }} />
                            <h2 style={{ fontSize: "1.3rem", color: "#1a3a16", marginBottom: "0.5rem" }}>Sua sacola está vazia</h2>
                            <p style={{ fontSize: "0.9rem", color: "#64748b", margin: "0 0 1.5rem", lineHeight: 1.5 }}>
                                Aproveite nossa seleção botânica e encontre o cuidado ideal para sua pele.
                            </p>
                            <Link href="/produtos" className="btn-primary" style={{ display: "inline-block", padding: "12px 24px" }}>
                                VER PRODUTOS
                            </Link>
                        </div>
                    </div>
                </main>
            );
        }

        const progressPercent = 
            mobileStep === "cart" ? 33 :
            mobileStep === "address" ? 66 : 100;

        const stepTitle = 
            mobileStep === "cart" ? "Revisar Sacola" :
            mobileStep === "address" ? "Identificação e Entrega" : "Pagamento Seguro";

        const stepSubtitle = 
            mobileStep === "cart" ? "Passo 1 de 3" :
            mobileStep === "address" ? "Passo 2 de 3" : "Passo 3 de 3";

        return (
            <main className={styles.mobileCheckoutWrapper}>
                {/* Mobile Navigation Header */}
                <header className={styles.mobileHeader}>
                    <button 
                        className={styles.mobileBackBtn} 
                        onClick={() => {
                            if (mobileStep === "cart") {
                                window.location.href = "/produtos";
                            } else if (mobileStep === "address") {
                                changeMobileStep("cart");
                            } else if (mobileStep === "payment") {
                                changeMobileStep("address");
                            }
                        }}
                    >
                        <ChevronLeft size={20} />
                        <span>Voltar</span>
                    </button>
                    <div className={styles.mobileHeaderTitle}>
                        <h3>{stepTitle}</h3>
                        <span className={styles.mobileHeaderSubtitle}>{stepSubtitle}</span>
                    </div>
                    <div className={styles.mobileHeaderSecure}>
                        <ShieldCheck size={20} color="#2d5a27" />
                    </div>
                </header>

                {/* Progress bar */}
                <div className={styles.mobileProgressContainer}>
                    <div className={styles.mobileProgressBar} style={{ width: `${progressPercent}%` }}></div>
                </div>

                {/* Step content */}
                <div className={styles.mobileStepContent}>
                    {mobileStep === "cart" && (
                        <div className={styles.mobileCartStep}>
                            {wholesaleCount > 0 && isWholesaleEligible && (
                                <div className={styles.wholesaleAlertBox}>
                                    <span className={styles.wholesaleAlertTag}>🔥 LOTE DE FÁBRICA ATIVADO</span>
                                    <p className={styles.wholesaleAlertText}>
                                        Você garantiu <strong>35% de desconto de atacado</strong> nos itens de atacado.
                                    </p>
                                </div>
                            )}
                            {wholesaleCount > 0 && !isWholesaleEligible && (
                                <div className={styles.wholesalePendingBox}>
                                    <span className={styles.wholesalePendingTag}>⚡ OPORTUNIDADE DE ATACADO</span>
                                    <p className={styles.wholesalePendingText}>
                                        Faltam <strong>{10 - wholesaleCount} produtos</strong> de atacado para ativar <strong>35% OFF</strong> direto de fábrica.
                                    </p>
                                </div>
                            )}
                            {cart.map(item => (
                                <div key={item.id} className={styles.mobileProductCard}>
                                    <div className={styles.mobileProductImgContainer}>
                                        <img 
                                            src={item.image_url || "/static/attached_assets/generated_images/natural_soap_bars_photography_lifestyle.png"} 
                                            alt={item.name} 
                                            className={styles.mobileProductImg}
                                        />
                                    </div>
                                    <div className={styles.mobileProductDetails}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                                            <h4 className={styles.mobileProductName}>{item.name}</h4>
                                            {item.kit && <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#b3262d' }}>🎁 {item.kit}</span>}
                                            <button className={styles.mobileProductRemove} onClick={() => removeFromCart(item.id)}>
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                        {(item.isWholesale || isReseller) && (
                                            <span className={styles.wholesaleBadgeSmall}>
                                                {isWholesaleEligible ? "ATACADO • 35% OFF" : "ATACADO (MÍN. 10)"}
                                            </span>
                                        )}
                                        
                                        <div className={styles.mobileProductBottom}>
                                            <div className={styles.mobilePrices}>
                                                {(item.isWholesale || isReseller) && isWholesaleEligible ? (
                                                    <>
                                                        <span className={styles.oldPriceSmall}>R$ {item.price.toFixed(2)}</span>
                                                        <span className={styles.newPriceSmall}>R$ {(item.price * 0.65).toFixed(2)}</span>
                                                    </>
                                                ) : (
                                                    <p className={styles.mobileSinglePrice}>R$ {item.price.toFixed(2)}</p>
                                                )}
                                            </div>
                                            <div className={styles.mobileQtySelector}>
                                                <button onClick={() => updateQuantity(item.id, -1)} className={styles.qtyBtn}>−</button>
                                                <span className={styles.qtyVal}>{item.quantity}</span>
                                                <button onClick={() => updateQuantity(item.id, 1)} className={styles.qtyBtn}>+</button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}

                            {/* Free Shipping Bar */}
                            <div className={styles.mobileFreeShippingCard}>
                                {missingForFreeShipping !== null && missingForFreeShipping > 0 ? (
                                    <>
                                        <p className={styles.freeShippingText}>
                                            Faltam <strong>R$ {missingForFreeShipping.toFixed(2)}</strong> para <strong>FRETE GRÁTIS</strong>!
                                        </p>
                                        <div className={styles.freeShippingBarContainer}>
                                            <div 
                                                className={styles.freeShippingBarFill} 
                                                style={{ width: `${Math.min(100, (subtotal / threshold!) * 100)}%` }}
                                            />
                                        </div>
                                        <span className={styles.freeShippingHint}>Adicione mais produtos para economizar no frete.</span>
                                    </>
                                ) : (
                                    <div className={styles.freeShippingEarned}>
                                        <Truck size={20} />
                                        <span>🎉 Parabéns! Você ganhou <strong>FRETE GRÁTIS</strong>!</span>
                                    </div>
                                )}
                            </div>

                            {/* Roulette coupon available banner */}
                            {availableRouletteCoupon && (
                                <div style={{ marginTop: '16px', padding: '14px', background: '#f0fdf4', border: '2px dashed #22c55e', borderRadius: '12px' }}>
                                    <p style={{ fontSize: '0.9rem', color: '#166534', margin: '0 0 8px 0', fontWeight: 700 }}>
                                        🎁 Você tem um prêmio da Roleta!
                                    </p>
                                    <p style={{ fontSize: '0.85rem', color: '#15803d', margin: '0 0 10px 0' }}>
                                        <strong>{availableRouletteCoupon.name}</strong>
                                    </p>
                                    {availableRouletteCoupon.hasDiscount ? (
                                        appliedCoupon?.code?.startsWith("ROLETA") ? (
                                            <div style={{ background: '#dcfce7', color: '#166534', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, textAlign: 'center' }}>
                                                ✅ Desconto aplicado no pedido!
                                            </div>
                                        ) : (
                                            <button
                                                onClick={() => {
                                                    if (isWholesaleEligible) {
                                                        alert("O cupom da roleta não pode ser usado em pedidos de atacado.");
                                                        return;
                                                    }
                                                    setAppliedCoupon({
                                                        code: availableRouletteCoupon.code,
                                                        type: availableRouletteCoupon.type,
                                                        value: availableRouletteCoupon.value,
                                                        name: availableRouletteCoupon.name
                                                    });
                                                }}
                                                style={{ width: '100%', background: '#22c55e', color: 'white', border: 'none', padding: '10px', borderRadius: '8px', fontSize: '0.9rem', cursor: 'pointer', fontWeight: 700 }}
                                            >
                                                USAR MEU CUPOM AGORA
                                            </button>
                                        )
                                    ) : (
                                        <p style={{ fontSize: '0.78rem', color: '#166534', margin: 0, fontStyle: 'italic' }}>
                                            Seu prêmio físico será entregue conforme informações enviadas por e-mail.
                                        </p>
                                    )}
                                </div>
                            )}

                            <div style={{ marginTop: '20px', textAlign: 'center', marginBottom: '100px' }}>
                                <Link href="/produtos" className={styles.mobileContinueShopping}>
                                    + Adicionar mais produtos
                                </Link>
                            </div>

                            {/* Sticky footer for Cart */}
                            <div className={styles.mobileStickyFooter}>
                                <div className={styles.mobileStickyTotalInfo}>
                                    <span className={styles.mobileStickyTotalLabel}>Subtotal</span>
                                    <strong className={styles.mobileStickyTotalPrice}>R$ {subtotal.toFixed(2)}</strong>
                                </div>
                                <button 
                                    className="btn-primary" 
                                    style={{ flex: 1, height: '48px', fontSize: '0.95rem' }}
                                    onClick={() => {
                                        if (!token && !guestCheckoutEnabled) {
                                            window.location.href = `/conta?redirect=${encodeURIComponent('/carrinho?step=address')}`;
                                        } else {
                                            changeMobileStep("address");
                                        }
                                    }}
                                >
                                    Continuar para Entrega ➔
                                </button>
                            </div>
                        </div>
                    )}

                    {mobileStep === "address" && (
                        <div className={styles.mobileProfileStep}>
                            <div className={styles.mobileFormSection}>
                                <h3 className={styles.mobileSectionTitle}>1. Quem está comprando?</h3>
                                <p className={styles.mobileSectionSubtitle}>Preencha seus dados para prosseguir com o pedido de forma segura.</p>
                                {!user && (
                                    <div style={{
                                        background: '#f0fdf4',
                                        border: '1px solid #bbf7d0',
                                        borderRadius: '10px',
                                        padding: '10px 12px',
                                        marginBottom: '12px',
                                        fontSize: '0.8rem',
                                        color: '#166534',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: '8px',
                                        flexWrap: 'wrap'
                                    }}>
                                        <span>✨ Comprando como visitante (sua conta será criada automaticamente após a compra).</span>
                                        <Link href={`/conta?redirect=${encodeURIComponent('/carrinho?step=address')}`} style={{ color: '#15803d', fontWeight: 700, textDecoration: 'underline' }}>
                                            Já tem conta? Fazer Login
                                        </Link>
                                    </div>
                                )}
                                
                                <div className={styles.mobileInputGroup}>
                                    <label className={styles.mobileLabel}>Nome Completo</label>
                                    <input 
                                        type="text" 
                                        placeholder="Digite seu nome completo" 
                                        className={styles.mobileInputField} 
                                        value={customerName} 
                                        onChange={(e) => setCustomerName(e.target.value)}
                                    />
                                </div>
                                {!user && (
                                    <div className={styles.mobileInputGroup}>
                                        <label className={styles.mobileLabel}>E-mail</label>
                                        <input 
                                            type="email" 
                                            placeholder="seuemail@exemplo.com" 
                                            className={styles.mobileInputField} 
                                            value={customerEmail} 
                                            onChange={(e) => setCustomerEmail(e.target.value)}
                                        />
                                        <span className={styles.mobileInputHelper}>Enviaremos a confirmação do pedido e o link seguro para acessar sua conta.</span>
                                    </div>
                                )}
                                <div className={styles.mobileInputGroup}>
                                    <label className={styles.mobileLabel}>WhatsApp / Telefone</label>
                                    <input 
                                        type="tel" 
                                        placeholder="(00) 00000-0000" 
                                        className={styles.mobileInputField} 
                                        value={customerPhone} 
                                        onChange={(e) => setCustomerPhone(formatPhone(e.target.value))}
                                    />
                                    <span className={styles.mobileInputHelper}>Para receber as notificações de envio do seu pedido.</span>
                                </div>
                                <div className={styles.mobileInputGroup}>
                                    <label className={styles.mobileLabel}>CPF</label>
                                    <input 
                                        type="text" 
                                        placeholder="000.000.000-00" 
                                        className={styles.mobileInputField} 
                                        value={customerCpf} 
                                        onChange={(e) => setCustomerCpf(formatCpf(e.target.value))}
                                        maxLength={14}
                                        inputMode="numeric"
                                    />
                                    <span className={styles.mobileInputHelper}>Obrigatório para emissão da etiqueta de envio da transportadora.</span>
                                </div>
                            </div>

                            <div className={styles.mobileFormSection} style={{ marginTop: '16px' }}>
                                <h3 className={styles.mobileSectionTitle}>2. Onde devemos entregar?</h3>
                                
                                {user && user.addresses && user.addresses.length > 0 && !showAddressForm ? (
                                    <div className={styles.mobileSavedAddresses}>
                                        <p className={styles.mobileSectionSubtitle}>Selecione um endereço salvo:</p>
                                        {user.addresses.map((addr: any) => {
                                            const isSelected = cep === addr.postal_code && address.number === addr.number;
                                            return (
                                                <div 
                                                    key={addr.id} 
                                                    className={`${styles.mobileAddressCard} ${isSelected ? styles.mobileAddressSelected : ""}`}
                                                    onClick={() => selectAddress(addr)}
                                                >
                                                    <div className={styles.mobileAddressInfo}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <strong style={{ fontSize: '0.9rem', color: '#1a3a16' }}>{addr.name || "Endereço"}</strong>
                                                            {addr.is_default && <span className={styles.defaultBadge}>Principal</span>}
                                                        </div>
                                                        <p style={{ fontSize: '0.8rem', color: '#475569', margin: '4px 0 2px' }}>{addr.street}, {addr.number}{addr.complement ? ` - ${addr.complement}` : ""}</p>
                                                        <p style={{ fontSize: '0.8rem', color: '#475569', margin: 0 }}>{addr.neighborhood}, {addr.city} - {addr.state}</p>
                                                        <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '2px 0 0' }}>CEP: {addr.postal_code}</p>
                                                    </div>
                                                    <div className={styles.mobileAddressRadio}>
                                                        <div className={`${styles.mobileRadioCircle} ${isSelected ? styles.mobileRadioChecked : ""}`}>
                                                            {isSelected && <Check size={10} color="white" />}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        <button 
                                            className={styles.mobileAddAddressBtn}
                                            onClick={() => {
                                                setShowAddressForm(true);
                                                setCep("");
                                                setAddress({ street: "", number: "", complement: "", neighborhood: "", city: "", state: "" });
                                            }}
                                        >
                                            + Cadastrar novo endereço
                                        </button>
                                    </div>
                                ) : (
                                    <div className={styles.mobileInputGroupList}>
                                        <div className={styles.mobileInputGroup}>
                                            <label className={styles.mobileLabel}>CEP</label>
                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                <input 
                                                    type="text" 
                                                    placeholder="Digite o CEP" 
                                                    className={styles.mobileInputField} 
                                                    value={cep} 
                                                    onChange={(e) => setCep(e.target.value)}
                                                />
                                                <button 
                                                    type="button" 
                                                    className={styles.mobileCepSearchBtn}
                                                    onClick={handleCepLookup}
                                                >
                                                    Buscar
                                                </button>
                                            </div>
                                        </div>
                                        <div className={styles.mobileInputGroup}>
                                            <label className={styles.mobileLabel}>Endereço / Logradouro</label>
                                            <input 
                                                type="text" 
                                                placeholder="Nome da rua, avenida, etc." 
                                                className={styles.mobileInputField} 
                                                value={address.street} 
                                                onChange={(e) => setAddress({ ...address, street: e.target.value })}
                                            />
                                        </div>
                                        <div style={{ display: 'flex', gap: '12px' }}>
                                            <div className={styles.mobileInputGroup} style={{ flex: 1 }}>
                                                <label className={styles.mobileLabel}>Número</label>
                                                <input 
                                                    type="text" 
                                                    placeholder="Nº" 
                                                    className={styles.mobileInputField} 
                                                    value={address.number} 
                                                    onChange={(e) => setAddress({ ...address, number: e.target.value })}
                                                />
                                            </div>
                                            <div className={styles.mobileInputGroup} style={{ flex: 2 }}>
                                                <label className={styles.mobileLabel}>Complemento</label>
                                                <input 
                                                    type="text" 
                                                    placeholder="Apto, bloco, etc." 
                                                    className={styles.mobileInputField} 
                                                    value={address.complement} 
                                                    onChange={(e) => setAddress({ ...address, complement: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                        <div className={styles.mobileInputGroup}>
                                            <label className={styles.mobileLabel}>Bairro</label>
                                            <input 
                                                type="text" 
                                                placeholder="Bairro" 
                                                className={styles.mobileInputField} 
                                                value={address.neighborhood} 
                                                onChange={(e) => setAddress({ ...address, neighborhood: e.target.value })}
                                            />
                                        </div>
                                        <div style={{ display: 'flex', gap: '12px' }}>
                                            <div className={styles.mobileInputGroup} style={{ flex: 2 }}>
                                                <label className={styles.mobileLabel}>Cidade</label>
                                                <input 
                                                    type="text" 
                                                    placeholder="Cidade" 
                                                    className={styles.mobileInputField} 
                                                    value={address.city} 
                                                    onChange={(e) => setAddress({ ...address, city: e.target.value })}
                                                />
                                            </div>
                                            <div className={styles.mobileInputGroup} style={{ flex: 1, minWidth: '110px' }}>
                                                <label className={styles.mobileLabel}>Estado (UF)</label>
                                                <select 
                                                    className={styles.mobileInputField} 
                                                    style={{ backgroundColor: '#fff', cursor: 'pointer' }}
                                                    value={address.state} 
                                                    onChange={(e) => setAddress({ ...address, state: e.target.value })}
                                                >
                                                    <option value="">UF</option>
                                                    {BRAZILIAN_STATES.map(s => (
                                                        <option key={s.code} value={s.code}>{s.code}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                        {token && (
                                            <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                                                <button 
                                                    className="btn-primary" 
                                                    style={{ flex: 1, height: '40px', fontSize: '0.85rem' }} 
                                                    onClick={handleSaveAddress} 
                                                    disabled={savingAddress}
                                                >
                                                    {savingAddress ? "SALVANDO..." : "SALVAR E USAR"}
                                                </button>
                                                {user && user.addresses && user.addresses.length > 0 && (
                                                    <button 
                                                        className={styles.mobileCancelAddressBtn} 
                                                        onClick={() => setShowAddressForm(false)}
                                                    >
                                                        CANCELAR
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Shipping Options */}
                            <div className={styles.mobileFormSection} style={{ marginTop: '20px', marginBottom: '100px' }}>
                                <h3 className={styles.mobileSectionTitle}>Opção de Envio</h3>
                                
                                {loadingShipping ? (
                                    <div className={styles.mobileShippingLoading}>
                                        <Loader2 size={24} className="spin" style={{ color: '#2d5a27' }} />
                                        <span>Calculando frete...</span>
                                    </div>
                                ) : shippingError === "__INDISPONIVEL__" ? (
                                    <div className={styles.mobileShippingNotice}>
                                        <div className={styles.mobileNoticeHeader}>
                                            <Truck size={18} />
                                            <span>Frete disponível em produção</span>
                                        </div>
                                        <p>As transportadoras (Correios, Loggi e J&T) serão exibidas normalmente ao finalizar sua compra no site oficial publicado.</p>
                                    </div>
                                ) : shippingError ? (
                                    <div className={styles.mobileShippingError}>
                                        ⚠️ {shippingError}
                                    </div>
                                ) : displayedShippingOptions.length > 0 ? (
                                    <div className={styles.mobileShippingList}>
                                        {displayedShippingOptions.map((opt: any) => {
                                            const isSelected = selectedShipping?.id === opt.id;
                                            const isFree = (appliesFreeShipping || appliedCoupon?.type === "free_shipping") && cheapestOption && opt.id === cheapestOption.id;
                                            return (
                                                <div 
                                                    key={opt.id}
                                                    className={`${styles.mobileShippingCard} ${isSelected ? styles.mobileShippingSelected : ""}`}
                                                    onClick={() => setSelectedShipping(opt)}
                                                >
                                                    <div className={styles.mobileShippingIcon}>
                                                        <div className={`${styles.mobileRadioCircle} ${isSelected ? styles.mobileRadioChecked : ""}`}>
                                                            {isSelected && <Check size={10} color="white" />}
                                                        </div>
                                                    </div>
                                                    <div style={{ flex: 1 }}>
                                                        <strong style={{ fontSize: '0.9rem', color: '#1e293b', display: 'block' }}>{opt.company} - {opt.name}</strong>
                                                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Entrega em até {opt.delivery_time} dias úteis</span>
                                                    </div>
                                                    <span className={styles.mobileShippingPriceText}>
                                                        {isFree ? "GRÁTIS" : `R$ ${opt.price.toFixed(2)}`}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : cep.replace(/\D/g, "").length === 8 ? (
                                    <p style={{ fontSize: '0.85rem', color: '#ef4444', textAlign: 'center' }}>Nenhuma opção de frete disponível.</p>
                                ) : (
                                    <p style={{ fontSize: '0.85rem', color: '#64748b', textAlign: 'center' }}>Digite seu CEP acima para ver as opções de frete.</p>
                                )}

                                {/* Botão de destaque abaixo das ações de endereço e frete */}
                                <div style={{ marginTop: '20px' }}>
                                    <button 
                                        type="button"
                                        className="btn-primary" 
                                        style={{
                                            width: '100%',
                                            height: '54px',
                                            fontSize: '1.02rem',
                                            fontWeight: 800,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '8px',
                                            borderRadius: '12px',
                                            boxShadow: '0 4px 14px rgba(45, 90, 39, 0.25)'
                                        }}
                                        onClick={handleAddressStepSubmit}
                                    >
                                        <span>CONTINUAR PARA PAGAMENTO</span>
                                        <ChevronRight size={18} />
                                    </button>
                                </div>
                            </div>


                            <div className={styles.mobileStickyFooter}>
                                <button 
                                    className="btn-primary" 
                                    style={{ width: '100%', height: '48px', fontSize: '0.95rem' }}
                                    onClick={handleAddressStepSubmit}
                                >
                                    Ir para o Pagamento ➔
                                </button>
                            </div>
                        </div>
                    )}

                    {mobileStep === "payment" && (
                        <div className={styles.mobilePaymentStep} style={{ marginBottom: '100px' }}>
                            {/* Summary Card */}
                            <div className={styles.mobileFormSection}>
                                <h3 className={styles.mobileSectionTitle}>Revisão do Pedido</h3>
                                
                                <div className={styles.mobileOrderSummaryBox}>
                                    <div className={styles.mobileSummaryItemRow}>
                                        <span>Itens no carrinho:</span>
                                        <strong>{cart.reduce((acc, item) => acc + item.quantity, 0)} produtos</strong>
                                    </div>
                                    <div className={styles.mobileSummaryItemRow}>
                                        <span>Entregar em:</span>
                                        <span style={{ color: '#475569', fontSize: '0.8rem', textAlign: 'right' }}>
                                            {address.street}, {address.number} - {address.city}
                                        </span>
                                    </div>
                                    <div className={styles.mobileSummaryItemRow}>
                                        <span>Transportadora:</span>
                                        <strong>{selectedShipping?.company} ({selectedShipping?.name})</strong>
                                    </div>
                                    <div style={{ marginTop: '8px', textAlign: 'right' }}>
                                        <button 
                                            type="button"
                                            onClick={() => changeMobileStep("address")}
                                            style={{ background: 'none', border: 'none', color: '#15803d', fontSize: '0.8rem', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}
                                        >
                                            ← Alterar endereço ou frete
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Promo Code & Coupons */}
                            <div className={styles.mobileFormSection} style={{ marginTop: '16px' }}>
                                <h3 className={styles.mobileSectionTitle}>Cupom de Desconto</h3>
                                <div className={styles.mobileCouponInputWrapper}>
                                    <input 
                                        type="text" 
                                        placeholder="Possui cupom?" 
                                        className={styles.mobileCouponInput}
                                        value={couponCode}
                                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                                    />
                                    <button className={styles.mobileCouponBtn} onClick={handleApplyCoupon}>Aplicar</button>
                                </div>
                                {couponError && <p style={{ color: '#ef4444', fontSize: '0.75rem', marginTop: '6px', margin: 0 }}>{couponError}</p>}
                                {appliedCoupon && (
                                    <div className={styles.mobileAppliedCouponBox}>
                                        <span>Cupom ativo: <strong>{appliedCoupon.code}</strong></span>
                                        <button onClick={() => setAppliedCoupon(null)}>Remover</button>
                                    </div>
                                )}
                                {availableRouletteCoupon && availableRouletteCoupon.hasDiscount && (!appliedCoupon || !appliedCoupon.code?.startsWith("ROLETA")) && (
                                    <div style={{ marginTop: '12px', padding: '12px', background: '#f0fdf4', border: '1px dashed #22c55e', borderRadius: '8px' }}>
                                        <p style={{ fontSize: '0.85rem', color: '#166534', margin: '0 0 8px 0' }}>
                                            <strong>🎁 Prêmio da Roleta Disponível:</strong><br/>{availableRouletteCoupon.name}
                                        </p>
                                        {availableRouletteCoupon.code ? (
                                            <button 
                                                onClick={() => {
                                                    if (isWholesaleEligible) {
                                                        alert("O cupom da roleta não pode ser usado em pedidos de atacado.");
                                                        return;
                                                    }
                                                    setAppliedCoupon({
                                                        code: availableRouletteCoupon.code,
                                                        type: availableRouletteCoupon.type,
                                                        value: availableRouletteCoupon.value,
                                                        name: availableRouletteCoupon.name
                                                    });
                                                }}
                                                style={{ width: '100%', background: '#22c55e', color: 'white', border: 'none', padding: '8px', borderRadius: '4px', fontSize: '0.85rem', cursor: 'pointer', fontWeight: 'bold' }}
                                            >
                                                USAR MEU CUPOM AGORA
                                            </button>
                                        ) : (
                                            <p style={{ fontSize: '0.8rem', color: '#dc2626', margin: 0, fontWeight: 600 }}>
                                                ⚠️ Volte à roleta e clique em &quot;Resgatar Prêmio&quot; para gerar o código.
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Cashback Toggle */}
                            {availableCashback > 0 && (
                                <div className={styles.mobileFormSection} style={{ marginTop: '16px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <Coins size={20} color="#059669" />
                                            <div>
                                                <strong style={{ fontSize: '0.85rem', color: '#1e293b', display: 'block' }}>Usar R$ {availableCashback.toFixed(2)}</strong>
                                                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Saldo de Cashback acumulado</span>
                                            </div>
                                        </div>
                                        <label className={styles.switch}>
                                            <input 
                                                type="checkbox" 
                                                checked={useCashback} 
                                                onChange={(e) => {
                                                    if (appliedCoupon && cashbackConfig && !cashbackConfig.allow_with_coupons) {
                                                        showToast("Não é possível acumular cupom e cashback no mesmo pedido.", "error");
                                                        return;
                                                    }
                                                    setUseCashback(e.target.checked);
                                                }}
                                            />
                                            <span className={styles.slider}></span>
                                        </label>
                                    </div>
                                    {useCashback && cashbackConfig && subtotal < cashbackConfig.min_purchase_to_use && (
                                        <p style={{ color: '#ef4444', fontSize: '0.7rem', marginTop: '8px', margin: 0 }}>
                                            ⚠️ Mínimo de R$ {cashbackConfig.min_purchase_to_use.toFixed(2)} em produtos necessário.
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* Financial Summary */}
                            <div className={styles.mobileFormSection} style={{ marginTop: '16px', background: '#f8fafc' }}>
                                <div className={styles.mobilePriceSummaryRow}>
                                    <span>Subtotal</span>
                                    <span>R$ {subtotal.toFixed(2)}</span>
                                </div>
                                {kitBagFee > 0 && (
                                    <div className={styles.mobilePriceSummaryRow}>
                                        <span>Sacolinha de Natal ({kitBagCount}×)</span>
                                        <span>R$ {kitBagFee.toFixed(2)}</span>
                                    </div>
                                )}
                                <div className={styles.mobilePriceSummaryRow}>
                                    <span>Frete ({selectedShipping?.company})</span>
                                    <span>{appliesFreeShipping ? "Grátis" : `R$ ${shippingPrice.toFixed(2)}`}</span>
                                </div>
                                {discount > 0 && (
                                    <div className={styles.mobilePriceSummaryRow} style={{ color: '#16a34a' }}>
                                        <span>Desconto</span>
                                        <span>- R$ {discount.toFixed(2)}</span>
                                    </div>
                                )}
                                {cashbackDiscount > 0 && (
                                    <div className={styles.mobilePriceSummaryRow} style={{ color: '#059669' }}>
                                        <span>Cashback Usado</span>
                                        <span>- R$ {cashbackDiscount.toFixed(2)}</span>
                                    </div>
                                )}
                                
                                <div className={styles.mobileSummaryDivider}></div>
                                
                                <div className={styles.mobilePriceSummaryTotalRow}>
                                    <span>Total Geral</span>
                                    <span>R$ {finalTotal.toFixed(2)}</span>
                                </div>
                                {finalTotal > 0 && (
                                    <div style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "6px",
                                        color: "#15803d",
                                        fontSize: "0.84rem",
                                        fontWeight: 600,
                                        marginTop: "4px"
                                    }}>
                                        <CreditCard size={14} color="#15803d" />
                                        <span>ou em até <strong>3x de R$ {(finalTotal / 3).toFixed(2).replace(".", ",")}</strong> sem juros</span>
                                    </div>
                                )}

                                
                                {earnedCashback > 0 && (
                                    <div className={styles.mobileEarnedCashbackNotice}>
                                        <Coins size={14} />
                                        <span>Você ganhará <strong>R$ {earnedCashback.toFixed(2)}</strong> de cashback nesta compra!</span>
                                    </div>
                                )}
                            </div>

                            {existingAccountNotice && !user && (
                                <div style={{
                                    marginTop: "12px",
                                    padding: "12px 14px",
                                    background: "#fffbeb",
                                    border: "1px solid #fde68a",
                                    borderRadius: "10px",
                                    fontSize: "0.8rem",
                                    color: "#92400e"
                                }}>
                                    <strong>🔒 Conta existente identificada:</strong> {existingAccountNotice}{" "}
                                    <Link href={`/conta?redirect=${encodeURIComponent('/carrinho?step=payment')}`} style={{ color: "#b45309", fontWeight: 700, textDecoration: "underline" }}>
                                        Fazer login agora
                                    </Link>{" "}
                                    ou conclua o pagamento abaixo e confirme o vínculo pelo seu e-mail.
                                </div>
                            )}

                            {transparentEnabled ? (
                                <div style={{ marginTop: "16px", marginBottom: "40px" }}>
                                    <CheckoutTransparente
                                        orderData={orderDataForPayment}
                                        userEmail={(user?.email || customerEmail || "").trim()}
                                        token={token}
                                        splitPaymentEnabled={splitPaymentEnabled}
                                        onPaymentSuccess={handleTransparentPaymentSuccess}
                                        onFallbackToCheckoutPro={handleCheckout}
                                        validateCustomerData={validateCustomerData}
                                    />
                                </div>
                            ) : (
                                <>
                                    {/* Safety info */}
                                    <div className={styles.mobileSecurityNoticeBox}>
                                        <Lock size={16} color="#15803d" />
                                        <div>
                                            <strong>Pagamento 100% Seguro</strong>
                                            <p>Processado via Mercado Pago com criptografia SSL.</p>
                                        </div>
                                    </div>

                                    {/* Giant Pay Button */}
                                    <div className={styles.mobileStickyFooter}>
                                        <button
                                            className="btn-primary"
                                            style={{ width: '100%', height: '56px', fontSize: '1.05rem', fontWeight: 800 }}
                                            onClick={handleCheckout}
                                            disabled={loading}
                                        >
                                            {loading ? (
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                                    <Loader2 size={20} className="spin" style={{ color: 'white' }} />
                                                    <span>PROCESSANDO...</span>
                                                </div>
                                            ) : (
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                                    <Lock size={18} />
                                                    <span>FINALIZAR E PAGAR AGORA</span>
                                                </div>
                                            )}
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </main>
        );
    }

    if (cart.length === 0) {
        return (
            <main>
                <Header />
                <div className={styles.carrinhoContainer}>
                    <div className={styles.emptyCart}>
                        <ShoppingBag size={64} style={{ color: "#ddd", marginBottom: "1rem" }} />
                        <h2>Seu carrinho está vazio</h2>
                        <p>Aproveite nossa seleção botânica e encontre o cuidado ideal para sua pele.</p>
                        <Link href="/produtos" className="btn-primary" style={{ marginTop: "20px", display: "inline-block" }}>
                            VER PRODUTOS
                        </Link>
                    </div>
                </div>
                <Footer />
            </main>
        );
    }

    return (
        <main>
            <Header />
            <div className={styles.carrinhoContainer}>
                <div className={styles.stepsHeader}>
                    <button 
                        type="button"
                        className={`${styles.stepIndicator} ${step === "cart" ? styles.stepActive : styles.stepDone}`}
                        onClick={() => { setStep("cart"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                        style={{ background: "none", border: "none", cursor: "pointer", font: "inherit" }}
                    >
                        <span className={styles.stepNum}>{step !== "cart" ? "✓" : "1"}</span> Carrinho
                    </button>
                    <ChevronRight size={16} color="#94a3b8" />
                    <button 
                        type="button"
                        className={`${styles.stepIndicator} ${step === "address" ? styles.stepActive : (step === "payment" ? styles.stepDone : "")}`}
                        onClick={() => {
                            if (step === "payment") {
                                setStep("address");
                                window.scrollTo({ top: 0, behavior: "smooth" });
                            }
                        }}
                        style={{ background: "none", border: "none", cursor: step === "payment" ? "pointer" : "default", font: "inherit" }}
                    >
                        <span className={styles.stepNum}>{step === "payment" ? "✓" : "2"}</span> Endereço & Entrega
                    </button>
                    <ChevronRight size={16} color="#94a3b8" />
                    <div className={`${styles.stepIndicator} ${step === "payment" ? styles.stepActive : ""}`}>
                        <span className={styles.stepNum}>3</span> Pagamento
                    </div>
                </div>

                <div className={styles.cartGrid}>
                    <div className={styles.leftColumn}>
                        {step === "cart" && (
                            <div className={styles.itemsList}>
                                {wholesaleCount > 0 && isWholesaleEligible && (
                                    <div className={styles.wholesaleAlertBox}>
                                        <span className={styles.wholesaleAlertTag}>🔥 LOTE DE FÁBRICA ATIVADO</span>
                                        <p className={styles.wholesaleAlertText}>
                                            Você garantiu <strong>35% de desconto de atacado</strong> nos itens de atacado.
                                        </p>
                                    </div>
                                )}
                                {wholesaleCount > 0 && !isWholesaleEligible && (
                                    <div className={styles.wholesalePendingBox}>
                                        <span className={styles.wholesalePendingTag}>⚡ OPORTUNIDADE DE ATACADO</span>
                                        <p className={styles.wholesalePendingText}>
                                            Faltam <strong>{10 - wholesaleCount} produtos</strong> de atacado para ativar <strong>35% OFF</strong> direto de fábrica.
                                        </p>
                                    </div>
                                )}
                                {cart.map(item => (
                                    <div key={item.id} className={styles.cartItem}>
                                        <div className={styles.itemMain}>
                                            <div className={styles.itemImageContainer}>
                                                <img 
                                                    src={item.image_url || "/static/attached_assets/generated_images/natural_soap_bars_photography_lifestyle.png"} 
                                                    alt={item.name} 
                                                    className={styles.itemImage}
                                                />
                                            </div>
                                            <div>
                                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                    <h4>{item.name}</h4>
                                                    {(item.isWholesale || isReseller) && (
                                                        <span className={styles.wholesaleBadgeSmall}>
                                                            {isWholesaleEligible ? "ATACADO • 35% OFF" : "ATACADO (MÍN. 10)"}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className={styles.itemPrices}>
                                                    {(item.isWholesale || isReseller) && isWholesaleEligible ? (
                                                        <>
                                                            <span className={styles.oldPriceSmall}>R$ {item.price.toFixed(2)}</span>
                                                            <span className={styles.newPriceSmall}>R$ {(item.price * 0.65).toFixed(2)}</span>
                                                        </>
                                                    ) : (
                                                        <p>R$ {item.price.toFixed(2)}</p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className={styles.itemActions}>
                                            <div className={styles.quantityControl}>
                                                <button onClick={() => updateQuantity(item.id, -1)}>−</button>
                                                <span>{item.quantity}</span>
                                                <button onClick={() => updateQuantity(item.id, 1)}>+</button>
                                            </div>
                                            <button className={styles.removeBtn} onClick={() => removeFromCart(item.id)} title="Remover item">
                                                <Trash2 size={20} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                                <div style={{ marginTop: "24px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                                    <Link href="/produtos" style={{ color: "#2d5a27", fontSize: "0.95rem", fontWeight: 700, textDecoration: "underline" }}>
                                        ← Adicionar mais itens
                                    </Link>
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        style={{
                                            height: "50px",
                                            padding: "0 28px",
                                            fontSize: "1rem",
                                            fontWeight: 800,
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "8px",
                                            borderRadius: "10px",
                                            boxShadow: "0 4px 12px rgba(45, 90, 39, 0.2)"
                                        }}
                                        onClick={() => {
                                            if (!token && !guestCheckoutEnabled) {
                                                window.location.href = `/conta?redirect=${encodeURIComponent('/carrinho?step=address')}`;
                                            } else {
                                                setStep("address");
                                                window.scrollTo({ top: 0, behavior: "smooth" });
                                            }
                                        }}
                                    >
                                        <span>AVANÇAR PARA ENTREGA</span>
                                        <ChevronRight size={18} />
                                    </button>
                                </div>
                            </div>

                        )}

                        {step === "address" && (
                            <div className={styles.checkoutForm}>
                                <button
                                    type="button"
                                    className={styles.backStepHeaderBtn}
                                    onClick={() => { setStep("cart"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                                >
                                    <ChevronLeft size={18} /> Voltar ao Carrinho
                                </button>

                                <div className={styles.detailSection}>
                                    <h3>👤 SEUS DADOS</h3>
                                    {!user && (
                                        <div style={{
                                            background: '#f0fdf4',
                                            border: '1px solid #bbf7d0',
                                            borderRadius: '10px',
                                            padding: '12px 14px',
                                            marginBottom: '14px',
                                            fontSize: '0.85rem',
                                            color: '#166534',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            gap: '10px',
                                            flexWrap: 'wrap'
                                        }}>
                                            <span>✨ <strong>Compra como Visitante:</strong> Não precisa de login! Sua conta será criada automaticamente após finalizar o pedido.</span>
                                            <Link href={`/conta?redirect=${encodeURIComponent('/carrinho?step=address')}`} style={{ color: '#15803d', fontWeight: 700, textDecoration: 'underline' }}>
                                                Já possui conta? Fazer Login
                                            </Link>
                                        </div>
                                    )}
                                    <div className={styles.inputGroup}>
                                        <input type="text" placeholder="Nome Completo" className={styles.inputField} value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
                                        {!user && (
                                            <input type="email" placeholder="Seu melhor E-mail (ex: nome@email.com)" className={styles.inputField} value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />
                                        )}
                                        <input type="text" placeholder="WhatsApp / Telefone" className={styles.inputField} value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
                                        <input type="text" placeholder="CPF (Ex: 000.000.000-00)" className={styles.inputField} value={customerCpf} onChange={(e) => setCustomerCpf(formatCpf(e.target.value))} maxLength={14} inputMode="numeric" />
                                        <small style={{ color: "#888", fontSize: "0.78rem", marginTop: "-4px" }}>Necessário para emissão da etiqueta de envio e acompanhamento do pedido</small>
                                    </div>
                                </div>

                                <div className={styles.detailSection}>
                                    <h3>📍 ENDEREÇO DE ENTREGA</h3>
                                    
                                    {user && user.addresses && user.addresses.length > 0 && !showAddressForm ? (
                                        <div className={styles.savedAddressesList}>
                                            {user.addresses.map((addr: any) => (
                                                <div 
                                                    key={addr.id} 
                                                    className={`${styles.addressCard} ${cep === addr.postal_code && address.number === addr.number ? styles.selectedAddress : ""}`}
                                                    onClick={() => selectAddress(addr)}
                                                >
                                                    <div className={styles.addressInfo}>
                                                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                                                            <strong>{addr.name || "Endereço"}</strong>
                                                            {addr.is_default && <span className={styles.defaultBadge}>Principal</span>}
                                                        </div>
                                                        <p>{addr.street}, {addr.number}{addr.complement ? ` - ${addr.complement}` : ""}</p>
                                                        <p>{addr.neighborhood}, {addr.city} - {addr.state}</p>
                                                        <p>CEP: {addr.postal_code}</p>
                                                    </div>
                                                    <div className={styles.selectIndicator}>
                                                        <div className={styles.radioOuter}>
                                                            <div className={styles.radioInner}></div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                            <button 
                                                className={styles.addAddressBtn} 
                                                onClick={() => {
                                                    setShowAddressForm(true);
                                                    setCep("");
                                                    setAddress({ street: "", number: "", complement: "", neighborhood: "", city: "", state: "" });
                                                }}
                                            >
                                                + Adicionar novo endereço
                                            </button>
                                        </div>
                                    ) : (
                                        <div className={styles.inputGroup}>
                                            <div className={styles.inputRow}>
                                                <input type="text" placeholder="CEP (Ex: 01001000)" className={styles.inputField} value={cep} onChange={(e) => setCep(e.target.value)} onBlur={handleCepLookup} />
                                            </div>
                                            <input type="text" placeholder="Endereço / Logradouro" className={styles.inputField} value={address.street} onChange={(e) => setAddress({ ...address, street: e.target.value })} />
                                            <div className={styles.inputRow}>
                                                <input type="text" placeholder="Número" className={styles.inputField} value={address.number} onChange={(e) => setAddress({ ...address, number: e.target.value })} />
                                                <input type="text" placeholder="Complemento" className={styles.inputField} value={address.complement} onChange={(e) => setAddress({ ...address, complement: e.target.value })} />
                                            </div>
                                            <div className={styles.inputRow}>
                                                <input type="text" placeholder="Bairro" className={styles.inputField} value={address.neighborhood} onChange={(e) => setAddress({ ...address, neighborhood: e.target.value })} />
                                            </div>
                                            <div className={styles.inputRow}>
                                                <input type="text" placeholder="Cidade" className={styles.inputField} style={{ flex: 2 }} value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} />
                                                <select
                                                    className={styles.inputField}
                                                    style={{ flex: 1, minWidth: '150px', backgroundColor: '#fff', cursor: 'pointer' }}
                                                    value={address.state}
                                                    onChange={(e) => setAddress({ ...address, state: e.target.value })}
                                                >
                                                    <option value="">Selecione o Estado (UF)</option>
                                                    {BRAZILIAN_STATES.map(s => (
                                                        <option key={s.code} value={s.code}>{s.code} - {s.name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            {token && (
                                                <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                                                    <button className="btn-primary" style={{ flex: 1 }} onClick={handleSaveAddress} disabled={savingAddress}>
                                                        {savingAddress ? "SALVANDO..." : "SALVAR E USAR"}
                                                    </button>
                                                    {user && user.addresses && user.addresses.length > 0 && (
                                                        <button className={styles.cancelBtn} onClick={() => setShowAddressForm(false)}>
                                                            CANCELAR
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div className={styles.detailSection}>
                                    <h3>🚚 OPÇÃO DE ENVIO</h3>
                                    {loadingShipping ? (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b' }}>
                                            <Loader2 size={18} className="spin" /> Calculando frete...
                                        </div>
                                    ) : shippingError === "__INDISPONIVEL__" ? (
                                        <div style={{ fontSize: "0.88rem", background: "#fffbeb", borderRadius: "10px", padding: "14px 16px", border: "1px solid #fcd34d" }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, color: "#92400e", marginBottom: "4px" }}>
                                                <Truck size={16} /> Cálculo de frete disponível no site publicado
                                            </div>
                                            <p style={{ margin: 0, color: "#78350f", lineHeight: 1.5 }}>
                                                O cálculo de frete via Melhor Envio funciona normalmente no site em produção. As opções de PAC, SEDEX e outras transportadoras aparecerão ao finalizar sua compra pelo site oficial.
                                            </p>
                                        </div>
                                    ) : shippingError ? (
                                        <div style={{ color: "#ef4444", fontSize: "0.88rem", background: "#fef2f2", borderRadius: "10px", padding: "12px", border: "1px solid #fca5a5" }}>
                                            ⚠️ {shippingError}
                                        </div>
                                    ) : displayedShippingOptions.length > 0 ? (
                                        <div className={styles.shippingOptions}>
                                            {displayedShippingOptions.map((opt: any) => {
                                                const isFree = (appliesFreeShipping || appliedCoupon?.type === "free_shipping") && cheapestOption && opt.id === cheapestOption.id;
                                                return (
                                                    <div 
                                                        key={opt.id} 
                                                        style={{ 
                                                            padding: "16px", background: selectedShipping?.id === opt.id ? "#f0f7ee" : "#fff", 
                                                            borderRadius: "12px", border: selectedShipping?.id === opt.id ? "1px solid #d4edda" : "1px solid #e2e8f0", 
                                                            display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px", cursor: "pointer",
                                                            transition: "all 0.2s"
                                                        }}
                                                        onClick={() => setSelectedShipping(opt)}
                                                    >
                                                        <div style={{
                                                            width: "20px", height: "20px", borderRadius: "50%",
                                                            border: selectedShipping?.id === opt.id ? "6px solid #2d5a27" : "2px solid #cbd5e1",
                                                            background: "#fff"
                                                        }} />
                                                        <Truck size={24} style={{ color: selectedShipping?.id === opt.id ? "#2d5a27" : "#64748b" }} />
                                                        <div style={{ flex: 1 }}>
                                                            <strong style={{ color: "#1e293b", display: "block" }}>{opt.company} - {opt.name}</strong>
                                                            <span style={{ fontSize: "0.85rem", color: "#64748b" }}>
                                                                Entrega em até {opt.delivery_time} dias úteis
                                                            </span>
                                                        </div>
                                                        <span style={{ fontSize: "1.1rem", fontWeight: 700, color: selectedShipping?.id === opt.id ? "#2d5a27" : "#334155" }}>
                                                            {isFree ? "FRETE GRÁTIS" : `R$ ${opt.price.toFixed(2)}`}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : cep.replace(/\D/g, "").length === 8 ? (
                                        <div style={{ color: "#ef4444", fontSize: "0.9rem" }}>
                                            Nenhuma opção de frete disponível para este CEP.
                                        </div>
                                    ) : (
                                        <div style={{ color: "#64748b", fontSize: "0.9rem" }}>
                                            Insira o CEP de entrega acima para calcular o frete.
                                        </div>
                                    )}
                                </div>

                                {/* Botão de Destaque Abaixo das Ações - Avançar para Pagamento */}
                                <div style={{
                                    marginTop: '24px',
                                    padding: '20px 24px',
                                    background: '#ffffff',
                                    borderRadius: '14px',
                                    border: '2px solid #2d5a27',
                                    boxShadow: '0 4px 20px rgba(45, 90, 39, 0.1)',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: '16px',
                                    flexWrap: 'wrap'
                                }}>
                                    <div>
                                        <strong style={{ fontSize: '1.05rem', color: '#1e293b', display: 'block' }}>Tudo pronto para finalizar?</strong>
                                        <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Revise o frete e avance para a página final de pagamento.</span>
                                    </div>
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        style={{
                                            minWidth: '270px',
                                            height: '54px',
                                            fontSize: '1.05rem',
                                            fontWeight: 800,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '10px',
                                            borderRadius: '10px',
                                            boxShadow: '0 4px 16px rgba(45, 90, 39, 0.25)',
                                            cursor: 'pointer'
                                        }}
                                        onClick={handleAddressStepSubmit}
                                    >
                                        <span>CONTINUAR PARA PAGAMENTO</span>
                                        <ChevronRight size={20} />
                                    </button>
                                </div>
                            </div>
                        )}

                        {step === "payment" && (
                            <div className={styles.checkoutForm}>
                                <button
                                    type="button"
                                    className={styles.backStepHeaderBtn}
                                    onClick={() => { setStep("address"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                                >
                                    <ChevronLeft size={18} /> Voltar para Endereço & Frete
                                </button>

                                <div className={styles.confirmedDeliveryCard}>
                                    <div className={styles.confirmedDeliveryHeader}>
                                        <div className={styles.confirmedDeliveryTitle}>
                                            <MapPin size={18} color="#166534" />
                                            <span>Dados de Entrega Confirmados</span>
                                        </div>
                                        <button
                                            type="button"
                                            className={styles.confirmedDeliveryEditBtn}
                                            onClick={() => { setStep("address"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                                        >
                                            Editar
                                        </button>
                                    </div>
                                    <div className={styles.confirmedDeliveryBody}>
                                        <p style={{ margin: "0 0 4px", fontSize: "0.92rem", color: "#1e293b", fontWeight: 600 }}>
                                            {customerName || user?.full_name} • {formatPhone(customerPhone)} • CPF: {customerCpf}
                                        </p>
                                        <p style={{ margin: "0 0 4px", fontSize: "0.88rem", color: "#475569" }}>
                                            {address.street}, {address.number}{address.complement ? ` - ${address.complement}` : ""} • {address.neighborhood}, {address.city} - {address.state} • CEP {cep}
                                        </p>
                                        <p style={{ margin: "4px 0 0", fontSize: "0.85rem", color: "#166534", fontWeight: 600, display: "flex", alignItems: "center", gap: "6px" }}>
                                            <Truck size={15} /> Frete: {selectedShipping ? `${selectedShipping.company} - ${selectedShipping.name}` : "Melhor Envio"} ({appliesFreeShipping ? "GRÁTIS" : `R$ ${shippingPrice.toFixed(2)}`})
                                        </p>
                                    </div>
                                </div>

                                {existingAccountNotice && !user && (
                                    <div style={{
                                        marginTop: "12px",
                                        padding: "14px 16px",
                                        background: "#fffbeb",
                                        border: "1px solid #fde68a",
                                        borderRadius: "12px",
                                        fontSize: "0.86rem",
                                        color: "#92400e"
                                    }}>
                                        <strong>🔒 Conta existente identificada:</strong> {existingAccountNotice}{" "}
                                        <Link href={`/conta?redirect=${encodeURIComponent('/carrinho?step=payment')}`} style={{ color: "#b45309", fontWeight: 700, textDecoration: "underline" }}>
                                            Fazer login agora
                                        </Link>{" "}
                                        ou conclua o pagamento abaixo e confirme o vínculo pelo link enviado ao seu e-mail.
                                    </div>
                                )}

                                {transparentEnabled ? (
                                    <div style={{ marginTop: "10px" }}>
                                        <CheckoutTransparente
                                            orderData={orderDataForPayment}
                                            userEmail={(user?.email || customerEmail || "").trim()}
                                            token={token}
                                            splitPaymentEnabled={splitPaymentEnabled}
                                            onPaymentSuccess={handleTransparentPaymentSuccess}
                                            onFallbackToCheckoutPro={handleCheckout}
                                            validateCustomerData={validateCustomerData}
                                        />
                                    </div>
                                ) : (
                                    <div className={styles.detailSection}>
                                        <h3>MÉTODO DE PAGAMENTO</h3>
                                        <div 
                                            className={`${styles.compactPaymentOption} ${styles.compactSelected}`}
                                            style={{ padding: "16px", borderRadius: "12px", border: "1px solid #d4edda", background: "#f0f7ee", display: "flex", alignItems: "center", gap: "12px" }}
                                        >
                                            <div style={{ width: 24, height: 24, background: '#009ee3', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, color: 'white', fontSize: 12, fontWeight: 900 }}>MP</div>
                                            <div style={{ flex: 1 }}>
                                                <strong>Mercado Pago</strong>
                                                <p style={{ margin: 0, fontSize: "0.8rem", color: "#64748b" }}>Pague com PIX ou Cartão em ambiente seguro</p>
                                            </div>
                                        </div>
                                        <button
                                            className={`btn-primary ${styles.desktopCheckoutBtn}`}
                                            style={{ width: "100%", marginTop: "24px", height: "56px", fontSize: "1.1rem" }}
                                            onClick={handleCheckout}
                                            disabled={loading}
                                        >
                                            {loading ? "PROCESSANDO..." : "FINALIZAR E PAGAR AGORA"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className={styles.rightColumn}>
                        <div className={styles.summaryCard}>
                            <h3>RESUMO DO PEDIDO</h3>

                            {step === "payment" && (
                                <div style={{ marginBottom: "20px" }}>
                                    <h4 style={{ fontSize: "0.85rem", color: "#64748b", margin: "0 0 12px 0", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                                        Itens no Pedido ({cart.reduce((a, b) => a + b.quantity, 0)})
                                    </h4>
                                    <div className={styles.miniItemsList}>
                                        {cart.map(item => {
                                            const isItemDiscounted = (item.isWholesale || isReseller) && isWholesaleEligible;
                                            const itemPrice = isItemDiscounted ? item.price * 0.65 : item.price;
                                            return (
                                                <div key={item.id} className={styles.miniItemRow}>
                                                    <img 
                                                        src={item.image_url || "/static/attached_assets/generated_images/natural_soap_bars_photography_lifestyle.png"} 
                                                        alt={item.name} 
                                                        className={styles.miniItemImg} 
                                                    />
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        <p className={styles.miniItemTitle}>{item.name}</p>
                                                        <span className={styles.miniItemQty}>{item.quantity}x R$ {itemPrice.toFixed(2)}</span>
                                                    </div>
                                                    <span className={styles.miniItemPrice}>R$ {(itemPrice * item.quantity).toFixed(2)}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    <div className={styles.summaryDivider}></div>
                                </div>
                            )}

                            {step === "cart" && (
                                <div style={{ marginBottom: "20px" }}>
                                    <label style={{ fontSize: "0.85rem", color: "#64748b", display: "block", marginBottom: "8px" }}>📦 Calcular Frete Grátis</label>
                                    <div style={{ display: "flex", gap: "8px" }}>
                                        <input 
                                            type="text" 
                                            placeholder="CEP (Ex: 01001000)" 
                                            className={styles.inputField}
                                            style={{ margin: 0, padding: "8px 12px", height: "auto" }}
                                            value={cep}
                                            onChange={(e) => setCep(e.target.value)}
                                        />
                                    </div>
                                </div>
                            )}

                            {threshold !== null && (
                                <div style={{ background: "#f8faf8", padding: "10px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "16px", fontSize: "0.8rem", textAlign: "center" }}>
                                    📍 <strong>Região:</strong> {threshold === 148.90 ? "Sul/Sudeste" : "Demais Regiões"}
                                </div>
                            )}

                            {missingForFreeShipping !== null && missingForFreeShipping > 0 && (
                                <div style={{ background: "#f0f7ee", color: "#2d5a27", padding: "12px", borderRadius: "8px", fontSize: "0.88rem", marginBottom: "16px", border: "1px solid #d4edda", textAlign: "center", fontWeight: "600" }}>
                                    💰 Faltam R$ {missingForFreeShipping.toFixed(2)} para FRETE GRÁTIS!
                                </div>
                            )}
                            {appliesFreeShipping && (
                                <div style={{ background: "#f0f7ee", color: "#2d5a27", padding: "12px", borderRadius: "8px", fontSize: "0.88rem", marginBottom: "16px", border: "1px solid #d4edda", textAlign: "center", fontWeight: "600" }}>
                                    🎉 Parabéns! Você ganhou FRETE GRÁTIS!
                                </div>
                            )}
                            
                            {step !== "payment" && (
                                <>
                                    <div className={styles.promoCode}>
                                        <input 
                                            type="text" 
                                            placeholder="Cupom de desconto" 
                                            className={styles.couponInput}
                                            value={couponCode}
                                            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                                        />
                                        <button onClick={handleApplyCoupon}>Aplicar</button>
                                    </div>
                                    {couponError && <p style={{ color: "#e11d48", fontSize: "0.75rem", marginTop: "5px" }}>{couponError}</p>}
                                    {appliedCoupon && (
                                        <div className={styles.appliedCoupon}>
                                            <span>Cupom: {appliedCoupon.code}</span>
                                            <button onClick={() => setAppliedCoupon(null)}>Remover</button>
                                        </div>
                                    )}
                                    
                                    {availableRouletteCoupon && availableRouletteCoupon.hasDiscount && (!appliedCoupon || !appliedCoupon.code?.startsWith("ROLETA")) && (
                                        <div style={{ marginTop: '12px', padding: '12px', background: '#f0fdf4', border: '1px dashed #22c55e', borderRadius: '8px' }}>
                                            <p style={{ fontSize: '0.85rem', color: '#166534', margin: '0 0 8px 0' }}>
                                                <strong>🎁 Prêmio da Roleta Disponível:</strong><br/>{availableRouletteCoupon.name}
                                            </p>
                                            {availableRouletteCoupon.code ? (
                                                <button 
                                                    onClick={() => {
                                                        if (isWholesaleEligible) {
                                                            alert("O cupom da roleta não pode ser usado em pedidos de atacado.");
                                                            return;
                                                        }
                                                        setAppliedCoupon({
                                                            code: availableRouletteCoupon.code,
                                                            type: availableRouletteCoupon.type,
                                                            value: availableRouletteCoupon.value,
                                                            name: availableRouletteCoupon.name
                                                        });
                                                    }}
                                                    style={{ width: '100%', background: '#22c55e', color: 'white', border: 'none', padding: '8px', borderRadius: '4px', fontSize: '0.85rem', cursor: 'pointer', fontWeight: 'bold', transition: 'background 0.2s' }}
                                                    onMouseOver={(e) => e.currentTarget.style.background = '#16a34a'}
                                                    onMouseOut={(e) => e.currentTarget.style.background = '#22c55e'}
                                                >
                                                    USAR MEU CUPOM AGORA
                                                </button>
                                            ) : (
                                                <p style={{ fontSize: '0.8rem', color: '#dc2626', margin: 0, fontWeight: 600 }}>
                                                    ⚠️ Clique em &quot;Resgatar Prêmio&quot; na roleta para gerar seu código de cupom.
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {availableCashback > 0 && (
                                        <div className={styles.cashbackApplyBox}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                    <Coins size={18} color="#059669" />
                                                    <div>
                                                        <strong style={{ fontSize: "0.85rem" }}>Usar R$ {availableCashback.toFixed(2)}</strong>
                                                        <p style={{ margin: 0, fontSize: "0.7rem", color: "#64748b" }}>Saldo de Cashback disponível</p>
                                                    </div>
                                                </div>
                                                <label className={styles.switch}>
                                                    <input 
                                                        type="checkbox" 
                                                        checked={useCashback} 
                                                        onChange={(e) => {
                                                            if (appliedCoupon && cashbackConfig && !cashbackConfig.allow_with_coupons) {
                                                                alert("O sistema não permite usar cupom e cashback no mesmo pedido.");
                                                                return;
                                                            }
                                                            setUseCashback(e.target.checked);
                                                        }}
                                                    />
                                                    <span className={styles.slider}></span>
                                                </label>
                                            </div>
                                            {useCashback && cashbackConfig && subtotal < cashbackConfig.min_purchase_to_use && (
                                                <p style={{ color: "#e11d48", fontSize: "0.7rem", marginTop: "8px" }}>
                                                    ⚠️ Mínimo de R$ {cashbackConfig.min_purchase_to_use.toFixed(2)} em produtos necessário.
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </>
                            )}

                            <div className={styles.summaryDivider}></div>

                            <div className={styles.summaryRow}>
                                <span>Subtotal</span>
                                <span>R$ {subtotal.toFixed(2)}</span>
                            </div>
                            {kitBagFee > 0 && (
                                <div className={styles.summaryRow}>
                                    <span>Sacolinha de Natal ({kitBagCount}×)</span>
                                    <span>R$ {kitBagFee.toFixed(2)}</span>
                                </div>
                            )}
                            <div className={styles.summaryRow}>
                                <span>Frete</span>
                                <span>{appliesFreeShipping ? <strong style={{ color: "#2d5a27" }}>Grátis</strong> : (shippingPrice > 0 ? `R$ ${shippingPrice.toFixed(2)}` : (step === "cart" ? "Calculado a seguir" : "A calcular"))}</span>
                            </div>
                            {discount > 0 && (
                                <div className={styles.summaryRow} style={{ color: "#15803d" }}>
                                    <span>Desconto</span>
                                    <span>- R$ {discount.toFixed(2)}</span>
                                </div>
                            )}
                            {cashbackDiscount > 0 && (
                                <div className={styles.summaryRow} style={{ color: "#059669" }}>
                                    <span>Cashback usado</span>
                                    <span>- R$ {cashbackDiscount.toFixed(2)}</span>
                                </div>
                            )}
                            <div className={styles.totalRow}>
                                <span>Total</span>
                                <span>R$ {finalTotal.toFixed(2)}</span>
                            </div>
                            {finalTotal > 0 && (
                                <div style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "flex-end",
                                    gap: "6px",
                                    color: "#15803d",
                                    fontSize: "0.82rem",
                                    fontWeight: 600,
                                    marginTop: "2px",
                                    marginBottom: "8px"
                                }}>
                                    <CreditCard size={14} color="#15803d" />
                                    <span>ou em até <strong>3x de R$ {(finalTotal / 3).toFixed(2).replace(".", ",")}</strong> sem juros</span>
                                </div>
                            )}


                            {earnedCashback > 0 && (
                                <div className={styles.earnedCashbackHint}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "8px", justifyContent: "center" }}>
                                        <Coins size={16} /> Você ganhará <strong>R$ {earnedCashback.toFixed(2)}</strong> em cashback
                                    </div>
                                </div>
                            )}

                            {step === "cart" ? (
                                <button 
                                    className={`btn-primary ${styles.desktopCheckoutBtn}`} 
                                    style={{ width: "100%", marginTop: "24px", height: "56px" }} 
                                    onClick={() => {
                                        if (!token && !guestCheckoutEnabled) {
                                            window.location.href = `/conta?redirect=${encodeURIComponent('/carrinho?step=address')}`;
                                        } else {
                                            setStep("address");
                                            window.scrollTo({ top: 0, behavior: "smooth" });
                                        }
                                    }}
                                >
                                    CONTINUAR PARA ENTREGA <ChevronRight size={18} />
                                </button>
                            ) : step === "address" ? (
                                <button
                                    className={`btn-primary ${styles.desktopCheckoutBtn}`}
                                    style={{ width: "100%", marginTop: "24px", height: "56px", fontSize: "1.05rem" }}
                                    onClick={handleAddressStepSubmit}
                                >
                                    CONTINUAR PARA PAGAMENTO <ChevronRight size={18} />
                                </button>
                            ) : transparentEnabled ? (
                                <div style={{
                                    marginTop: "20px",
                                    padding: "16px",
                                    background: "#f0fdf4",
                                    borderRadius: "12px",
                                    border: "1px dashed #86efac",
                                    textAlign: "center",
                                    fontSize: "0.85rem",
                                    color: "#166534"
                                }}>
                                    <strong>💳 Pagamento Direto no Site</strong>
                                    <p style={{ margin: "4px 0 0", fontSize: "0.8rem", color: "#15803d" }}>
                                        Selecione PIX, Cartão ou PIX + Cartão ao lado para concluir sua compra com segurança total.
                                    </p>
                                </div>
                            ) : null}

                            <div className={styles.securityBadge}>
                                <ShieldCheck size={24} color="#2d5a27" />
                                <div>
                                    <strong>Pagamento Seguro</strong>
                                    <p>Mercado Pago — Proteção SSL</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Mobile Sticky Checkout Bar */}
            <div className={styles.mobileStickyCheckout}>
                <div className={styles.mobileStickyTotal}>
                    <span>Total</span>
                    <strong>R$ {finalTotal.toFixed(2)}</strong>
                </div>
                {step === "cart" ? (
                    <button className="btn-primary" onClick={() => {
                        if (!token && !guestCheckoutEnabled) {
                            window.location.href = `/conta?redirect=${encodeURIComponent('/carrinho?step=address')}`;
                        } else {
                            setStep("address");
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                        }
                    }}>
                        CONTINUAR
                    </button>
                ) : step === "address" ? (
                    <button
                        className="btn-primary"
                        onClick={handleAddressStepSubmit}
                    >
                        IR PARA PAGAMENTO
                    </button>
                ) : null}
            </div>

            <Footer />
        </main>
    );
}
