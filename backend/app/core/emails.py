import html as html_lib
import resend
import os
from typing import List, Dict, Any, Optional
from dotenv import load_dotenv

load_dotenv()

resend.api_key = os.getenv("RESEND_API_KEY")

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")
STORE_NAME = os.getenv("STORE_NAME", "ECOSOPIS")
# The "from" address should be verified in your Resend dashboard
FROM_EMAIL = os.getenv("FROM_EMAIL", f"{STORE_NAME} <nao-responda@ecosopis.com.br>")

# DEBUG: Force push to resolve indentation issues
def send_email(to_email: str, subject: str, html_content: str, attachments: List[Dict[str, Any]] | None = None):
    """Send an email via Resend. Supports optional attachments.
    Attachments should be a list of dicts with keys: 'filename', 'content' (base64 string), 'type'."""
    try:
        params: Dict[str, Any] = {
            "from": FROM_EMAIL,
            "to": to_email,
            "subject": subject,
            "html": html_content,
        }
        if attachments:
            params["attachments"] = attachments
        r = resend.Emails.send(params)
        print(f"Email sent successfully to {to_email}. Response ID: {r.get('id')}")
        return True
    except Exception as e:
        print(f"CRITICAL ERROR: Failed to send email to {to_email}. Error: {str(e)}")
        return False


def send_verification_email(email: str, token: str):
    verification_link = f"{FRONTEND_URL}/verify-email?token={token}"
    subject = "🌳 Bem-vinda à ECOSOPIS! Confirme seu e-mail"
    html = f"""
    <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
        <h2 style="color: #4B8411; text-align: center;">Olá! Ficamos muito felizes com seu cadastro.</h2>
        <p>Para começar a cuidar da sua pele com o poder da natureza, precisamos apenas que você confirme seu e-mail clicando no botão abaixo:</p>
        <div style="text-align: center; margin: 30px 0;">
            <a href="{verification_link}" style="background-color: #4B8411; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold;">Confirmar meu E-mail</a>
        </div>
        <p style="color: #666; font-size: 0.9rem;">Se o botão não funcionar, copie e cole este link no seu navegador: <br> {verification_link}</p>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="text-align: center; color: #999; font-size: 0.8rem;">Equipe ECOSOPIS - Cosméticos Naturais e Veganos</p>
    </div>
    """
    return send_email(email, subject, html)

def send_order_confirmation_with_pdf(email: str, order_id: int, items: List[Dict[str, Any]], total: float, pdf_bytes: bytes):
    """Send order confirmation email with PDF attachment of the order invoice/label."""
    subject = f"✨ Pedido #{order_id} Confirmado! - ECOSOPIS"
    items_html = "".join([f"<li>{item['name']} (x{item['quantity']}) - R$ {item['price']:.2f}</li>" for item in items])
    html = f"""
    <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
        <h2 style="color: #4B8411;">Obrigada por escolher a ECOSOPIS!</h2>
        <p>Seu pedido <strong>#{order_id}</strong> foi recebido com sucesso e já estamos preparando tudo com muito carinho.</p>
        <h3>Resumo do Pedido:</h3>
        <ul>{items_html}</ul>
        <p><strong>Total: R$ {total:.2f}</strong></p>
        <p>Você receberá novas atualizações assim que seu pacote for enviado.</p>
        <div style="text-align: center; margin: 20px 0;">
            <a href="{FRONTEND_URL}/minha-conta/pedidos" style="color: #4B8411; font-weight: bold;">Acompanhar meu pedido</a>
        </div>
    </div>
    """
    import base64
    b64_pdf = base64.b64encode(pdf_bytes).decode('utf-8')
    attachments = [{
        "filename": f"pedido_{order_id}.pdf",
        "content": b64_pdf,
        "type": "application/pdf"
    }]
    return send_email(email, subject, html, attachments)

def send_order_update_email(email: str, order_id: int, status: str, tracking_code: str | None = None):
    status_map = {
        "paid": "Pagamento Confirmado! ✅",
        "processando_envio": "Preparando seu Envio 📦",
        "shipped": "Seu pedido está a caminho! 🚚",
        "delivered": "Pedido Entregue! 🏠✨",
        "cancelled": "Pedido Cancelado"
    }
    status_text = status_map.get(status, status)
    subject = f"📦 Atualização no Pedido #{order_id} - {status_text}"
    
    tracking_block = ""
    if status == "shipped" and tracking_code:
        tracking_url = f"https://melhorrastreio.com.br/rastreio/{tracking_code}"
        tracking_block = f"""
        <div style="margin: 24px 0; padding: 20px; background: #eff6ff; border: 1.5px solid #bfdbfe; border-radius: 12px; text-align: center;">
            <p style="margin: 0 0 6px; font-size: 0.8rem; font-weight: bold; color: #1e40af; text-transform: uppercase; letter-spacing: 1px;">
                Código de Rastreamento (Melhor Envio)
            </p>
            <div style="font-family: monospace; font-size: 1.4rem; font-weight: bold; color: #1e3a8a; letter-spacing: 2px; margin-bottom: 14px;">
                {tracking_code}
            </div>
            <a href="{tracking_url}" style="background-color: #2563eb; color: #ffffff; padding: 10px 22px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 0.88rem; display: inline-block;">
                📍 Rastrear minha Encomenda
            </a>
        </div>
        """
    elif status == "delivered":
        tracking_block = """
        <div style="margin: 24px 0; padding: 18px; background: #f0fdf4; border: 1.5px solid #bbf7d0; border-radius: 12px; text-align: center;">
            <p style="margin: 0; font-size: 0.95rem; color: #15803d; font-weight: 600;">
                Seu pacote foi entregue no seu endereço. Esperamos que você ame a sua experiência com a ECOSOPIS! 🌿
            </p>
        </div>
        """

    order_url = f"{FRONTEND_URL}/pedido/{order_id}"

    html = f"""
    <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
        <div style="background-color: #2d5a27; color: white; padding: 24px; text-align: center;">
            <h1 style="margin: 0; font-size: 1.4rem; font-weight: bold;">ECOSOPIS</h1>
            <p style="margin: 4px 0 0; opacity: 0.9; font-size: 0.85rem;">Cosméticos Naturais e Veganos</p>
        </div>
        <div style="padding: 28px; background-color: #ffffff;">
            <h2 style="color: #2d5a27; font-size: 1.2rem; margin-top: 0;">Temos novidades sobre o seu pedido!</h2>
            <p style="color: #475569; font-size: 0.95rem; line-height: 1.6;">
                O status do seu pedido <strong>#{order_id}</strong> foi atualizado para:
            </p>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; border-radius: 10px; text-align: center; font-size: 1.15rem; font-weight: bold; color: #1e293b; margin: 16px 0;">
                {status_text}
            </div>

            {tracking_block}

            <div style="text-align: center; margin: 28px 0 10px;">
                <a href="{order_url}" style="background-color: #2d5a27; color: white; padding: 12px 26px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 0.9rem; display: inline-block;">
                    Ver Detalhes do Pedido
                </a>
            </div>
            <p style="color: #94a3b8; font-size: 0.8rem; text-align: center; margin-top: 20px;">
                Se você tiver qualquer dúvida, responda diretamente a este e-mail ou fale com a gente no WhatsApp.
            </p>
        </div>
        <div style="background-color: #f8fafc; padding: 14px; text-align: center; font-size: 0.75rem; color: #94a3b8; border-top: 1px solid #e2e8f0;">
            Equipe ECOSOPIS • contato@ecosopis.com.br
        </div>
    </div>
    """
    return send_email(email, subject, html)

def send_order_confirmation_email(email: str, order_id: int, items: List[Dict[str, Any]], total: float):
    subject = f"✨ Pedido #{order_id} Confirmado! - ECOSOPIS"
    items_html = "".join([f"<li>{item.get('name') or item.get('product_name')} (x{item.get('quantity', 1)}) - R$ {item.get('price', 0.0):.2f}</li>" for item in items])
    html = f"""
    <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
        <h2 style="color: #4B8411;">Obrigada por escolher a ECOSOPIS!</h2>
        <p>Seu pedido <strong>#{order_id}</strong> foi recebido com sucesso e já estamos preparando tudo com muito carinho.</p>
        <h3>Resumo do Pedido:</h3>
        <ul>{items_html}</ul>
        <p><strong>Total: R$ {total:.2f}</strong></p>
        <p>Você receberá novas atualizações assim que seu pacote for enviado.</p>
        <div style="text-align: center; margin: 20px 0;">
            <a href="{FRONTEND_URL}/minha-conta/pedidos" style="color: #4B8411; font-weight: bold;">Acompanhar meu pedido</a>
        </div>
    </div>
    """
    return send_email(email, subject, html)


def send_admin_notification_email(admin_email: str, order_id: int, total: float, customer_name: str, order: Any = None):
    subject = f"🚨 Nova Venda Realizada! Pedido #{order_id}"
    
    if order:
        # Formatar itens
        items_list = getattr(order, "items", None) or []
        if not items_list and hasattr(order, "order_items") and order.order_items:
            items_list = [
                {
                    "name": item.product.name if item.product else (getattr(item, "product_name", "Produto")),
                    "quantity": item.quantity,
                    "price": item.price
                }
                for item in order.order_items
            ]
        
        items_rows = ""
        for item in items_list:
            name = item.get("name") or item.get("product_name") or "Produto"
            qty = item.get("quantity") or 1
            price = item.get("price") or 0.0
            sub = price * qty
            items_rows += f"""
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #f1f5f9; color: #334155;">{name}</td>
                <td style="padding: 10px; border-bottom: 1px solid #f1f5f9; text-align: center; color: #334155;">{qty}</td>
                <td style="padding: 10px; border-bottom: 1px solid #f1f5f9; text-align: right; color: #334155;">R$ {price:.2f}</td>
                <td style="padding: 10px; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: bold; color: #1e293b;">R$ {sub:.2f}</td>
            </tr>
            """
            
        # Formatar endereço
        addr = getattr(order, "address", None) or {}
        street = addr.get("street") or addr.get("logradouro") or "Endereço não informado"
        number = addr.get("number") or "S/N"
        complement = f" - {addr.get('complement')}" if addr.get("complement") else ""
        neighborhood = addr.get("neighborhood") or addr.get("bairro") or ""
        city = addr.get("city") or addr.get("localidade") or ""
        state = addr.get("state") or addr.get("uf") or ""
        cep = addr.get("postal_code") or addr.get("cep") or ""
        
        address_html = f"""
        <strong>Logradouro:</strong> {street}, {number}{complement}<br>
        <strong>Bairro:</strong> {neighborhood}<br>
        <strong>Cidade/UF:</strong> {city}/{state.upper()}<br>
        <strong>CEP:</strong> {cep}
        """
        
        # Descontos
        discount_rows = ""
        discount_amount = getattr(order, "discount_amount", 0.0) or 0.0
        if discount_amount > 0:
            coupon_part = f" ({order.coupon_code})" if getattr(order, "coupon_code", None) else ""
            discount_rows = f"""
            <tr>
                <td colspan="3" style="padding: 6px 10px; text-align: right; color: #64748b;">Desconto{coupon_part}:</td>
                <td style="padding: 6px 10px; text-align: right; color: #059669; font-weight: bold;">-R$ {discount_amount:.2f}</td>
            </tr>
            """
            
        shipping_price = getattr(order, "shipping_price", 0.0) or 0.0
        shipping_method = getattr(order, "shipping_method", "Padrão") or "Padrão"
        payment_method = getattr(order, "payment_method", "N/A") or "N/A"
        payment_text = "Mercado Pago" if payment_method == "mercadopago" else "Stripe" if payment_method == "stripe" else payment_method.upper()
        
        customer_email = getattr(order, "buyer_email", None) or getattr(order, "customer_email", None) or "N/A"
        customer_phone = getattr(order, "customer_phone", None) or "N/A"
        customer_cpf = getattr(order, "customer_cpf", None) or "N/A"
        
        html = f"""
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
            <div style="background-color: #2d5a27; color: white; padding: 24px; text-align: center;">
                <h1 style="margin: 0; font-size: 1.5rem; font-weight: bold; letter-spacing: -0.5px;">🚨 Nova Venda Realizada!</h1>
                <p style="margin: 6px 0 0; opacity: 0.9; font-size: 0.9rem;">Pedido #{order_id} • ECOSOPIS</p>
            </div>
            <div style="padding: 24px; background-color: #ffffff;">
                <h2 style="color: #2d5a27; font-size: 1.15rem; border-bottom: 2px solid #f1f5f9; padding-bottom: 8px; margin-top: 0; margin-bottom: 16px;">👤 Dados do Cliente</h2>
                <table style="width: 100%; border-collapse: collapse; font-size: 0.85rem; margin-bottom: 24px; line-height: 1.5;">
                    <tr>
                        <td style="padding: 4px 0; color: #64748b; width: 120px;">Nome:</td>
                        <td style="padding: 4px 0; font-weight: bold; color: #1e293b;">{customer_name}</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 0; color: #64748b;">CPF:</td>
                        <td style="padding: 4px 0; color: #1e293b;">{customer_cpf}</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 0; color: #64748b;">E-mail:</td>
                        <td style="padding: 4px 0; color: #1e293b;">{customer_email}</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 0; color: #64748b;">WhatsApp/Tel:</td>
                        <td style="padding: 4px 0; color: #1e293b;">{customer_phone}</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 0; color: #64748b;">Forma de Pgto:</td>
                        <td style="padding: 4px 0; font-weight: bold; color: #2d5a27;">{payment_text}</td>
                    </tr>
                </table>

                <h2 style="color: #2d5a27; font-size: 1.15rem; border-bottom: 2px solid #f1f5f9; padding-bottom: 8px; margin-top: 0; margin-bottom: 16px;">🛒 Itens do Pedido</h2>
                <table style="width: 100%; border-collapse: collapse; font-size: 0.85rem; margin-bottom: 24px;">
                    <thead>
                        <tr style="background-color: #f8fafc; text-align: left;">
                            <th style="padding: 10px; color: #64748b; font-weight: 600;">Produto</th>
                            <th style="padding: 10px; color: #64748b; font-weight: 600; text-align: center; width: 50px;">Qtd</th>
                            <th style="padding: 10px; color: #64748b; font-weight: 600; text-align: right; width: 90px;">Preço Unit.</th>
                            <th style="padding: 10px; color: #64748b; font-weight: 600; text-align: right; width: 90px;">Subtotal</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items_rows}
                    </tbody>
                </table>

                <h2 style="color: #2d5a27; font-size: 1.15rem; border-bottom: 2px solid #f1f5f9; padding-bottom: 8px; margin-top: 0; margin-bottom: 16px;">📍 Endereço de Entrega</h2>
                <div style="font-size: 0.85rem; color: #334155; line-height: 1.6; background-color: #f8fafc; padding: 16px; border-radius: 12px; border: 1px solid #f1f5f9; margin-bottom: 24px;">
                    {address_html}
                </div>

                <table style="width: 100%; border-collapse: collapse; font-size: 0.9rem; margin-top: 16px;">
                    <tr>
                        <td colspan="3" style="padding: 6px 10px; text-align: right; color: #64748b;">Frete ({shipping_method}):</td>
                        <td style="padding: 6px 10px; text-align: right; color: #1e293b;">R$ {shipping_price:.2f}</td>
                    </tr>
                    {discount_rows}
                    <tr style="font-size: 1.1rem; font-weight: bold; color: #2d5a27; border-top: 2px dashed #e2e8f0;">
                        <td colspan="3" style="padding: 14px 10px 0; text-align: right;">Total Geral:</td>
                        <td style="padding: 14px 10px 0; text-align: right;">R$ {total:.2f}</td>
                    </tr>
                </table>

                <div style="text-align: center; margin-top: 32px; margin-bottom: 8px;">
                    <a href="{FRONTEND_URL}/admin/pedidos" style="background-color: #2d5a27; color: white; padding: 12px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 0.9rem; display: inline-block;">Acessar Painel de Pedidos</a>
                </div>
            </div>
            <div style="background-color: #f8fafc; padding: 16px; text-align: center; font-size: 0.75rem; color: #94a3b8; border-top: 1px solid #e2e8f0;">
                Equipe ECOSOPIS • Painel Automático de Vendas
            </div>
        </div>
        """
    else:
        html = f"""
        <div style="font-family: sans-serif; max-width: 600px; border: 1px solid #eee; padding: 20px;">
            <h2 style="color: #2d5a27;">Nova venda no site!</h2>
            <p>Um novo pedido foi finalizado.</p>
            <p><strong>Pedido:</strong> #{order_id}</p>
            <p><strong>Cliente:</strong> {customer_name}</p>
            <p><strong>Valor Total:</strong> R$ {total:.2f}</p>
            <p>Acesse o painel administrativo para processar o pedido.</p>
        </div>
        """
    return send_email(admin_email, subject, html)

def send_password_reset_email(email: str, token: str):
    reset_link = f"{FRONTEND_URL}/redefinir-senha?token={token}"
    subject = "🔑 Redefinição de senha - ECOSOPIS"
    html = f"""
    <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
        <div style="background-color: #2d5a27; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center;">
            <h1 style="margin: 0; font-size: 1.4rem;">🔑 Redefinição de Senha</h1>
        </div>
        <div style="padding: 24px;">
            <p style="color: #334155;">Recebemos uma solicitação para redefinir a senha da sua conta ECOSOPIS.</p>
            <p style="color: #334155;">Clique no botão abaixo para criar uma nova senha. Este link é válido por <strong>1 hora</strong>.</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="{reset_link}" style="background-color: #2d5a27; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 1rem; display: inline-block;">Redefinir minha Senha</a>
            </div>
            <p style="color: #666; font-size: 0.9rem;">Se o botão não funcionar, copie e cole este link no seu navegador:<br><a href="{reset_link}" style="color: #2d5a27;">{reset_link}</a></p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
            <p style="color: #94a3b8; font-size: 0.8rem; text-align: center;">Se você não solicitou a redefinição de senha, pode ignorar este e-mail com segurança. Sua senha não será alterada.</p>
        </div>
        <div style="background-color: #f8fafc; padding: 12px; text-align: center; font-size: 0.75rem; color: #94a3b8; border-radius: 0 0 8px 8px;">
            Equipe ECOSOPIS - Cosméticos Naturais e Veganos
        </div>
    </div>
    """
    return send_email(email, subject, html)


def send_abandoned_cart_email(email: str, name: str):
    subject = "🍃 Esqueceu algo especial no carrinho?"
    html = f"""
    <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
        <h2 style="color: #4B8411;">Olá, {name}!</h2>
        <p>Vimos que você escolheu alguns produtos naturais incríveis, mas não finalizou sua compra.</p>
        <p>Ainda separamos seus itens favoritos por aqui! Que tal dar esse presente para sua pele hoje?</p>
        <div style="text-align: center; margin: 30px 0;">
            <a href="{FRONTEND_URL}/carrinho" style="background-color: #4B8411; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold;">Voltar para o meu carrinho</a>
        </div>
        <footer style="margin-top: 20px; font-size: 0.8rem; color: #999;">
            Se precisar de ajuda com seu pedido, responda a este e-mail.
        </footer>
    </div>
    """
    return send_email(email, subject, html)


def send_bolao_winner_email(email: str, name: str, coupon_code: str, discount_value: float):
    subject = "🏆 Você acertou o placar! Ganhou um cupom na ECOSOPIS!"
    html = f"""
    <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
        <h2 style="color: #4B8411; text-align: center;">🏆 Parabéns, {name}!</h2>
        <p>Você acertou em cheio o placar do jogo do Brasil! Como recompensa, você ganhou um cupom de desconto especial de <strong>{discount_value}% OFF</strong> para usar em nosso site!</p>
        <div style="background-color: #f9f9f9; padding: 15px; border-radius: 5px; text-align: center; font-size: 1.5rem; font-weight: bold; color: #4B8411; border: 2px dashed #4B8411; margin: 25px 0;">
            {coupon_code}
        </div>
        <p style="text-align: center;">O cupom é válido por 30 dias e pode ser aplicado no fechamento do seu pedido.</p>
        <div style="text-align: center; margin: 30px 0;">
            <a href="{FRONTEND_URL}" style="background-color: #4B8411; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold;">Ir para a Loja</a>
        </div>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="text-align: center; color: #999; font-size: 0.8rem;">Equipe ECOSOPIS - Cosméticos Naturais e Veganos</p>
    </div>
    """
    return send_email(email, subject, html)


def send_scratchcard_coupon_email(email: str, coupon_code: str, reward_type: str, reward_value: float, expires_at: str):
    """Envia o cupom da raspadinha de boas-vindas para o e-mail do usuário."""
    if reward_type == "percentage":
        reward_label = f"{reward_value:.0f}% de desconto"
    elif reward_type == "fixed":
        reward_label = f"R$ {reward_value:.2f} de desconto"
    else:
        reward_label = "Frete grátis"

    subject = "🎁 Seu cupom de boas-vindas chegou! - ECOSOPIS"
    html = f"""
    <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 560px; margin: auto; background: #ffffff; border: 1px solid #e8e8e8; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #4B8411; padding: 28px 32px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 1.4rem; font-weight: 700; letter-spacing: 1px;">ECOSOPIS</h1>
            <p style="color: rgba(255,255,255,0.85); margin: 6px 0 0; font-size: 0.8rem; letter-spacing: 2px;">COSMÉTICOS NATURAIS E VEGANOS</p>
        </div>
        <div style="padding: 32px;">
            <h2 style="color: #1a1a1a; font-size: 1.25rem; margin: 0 0 12px;">Você ganhou um presente! 🎉</h2>
            <p style="color: #555; line-height: 1.7; margin: 0 0 24px;">
                Obrigada por se cadastrar na ECOSOPIS! Você raspou nossa raspadinha de boas-vindas e ganhou
                <strong style="color: #4B8411;">{reward_label}</strong> para usar em sua compra.
            </p>
            <div style="background: #f7faf3; border: 2px dashed #4B8411; border-radius: 8px; padding: 24px; text-align: center; margin: 0 0 24px;">
                <p style="color: #888; font-size: 0.72rem; letter-spacing: 2px; text-transform: uppercase; margin: 0 0 8px;">Seu código exclusivo</p>
                <div style="font-family: 'Courier New', monospace; font-size: 2rem; font-weight: 900; color: #4B8411; letter-spacing: 4px;">{coupon_code}</div>
                <p style="color: #aaa; font-size: 0.78rem; margin: 10px 0 0;">Válido até: <strong style="color: #666;">{expires_at}</strong></p>
            </div>
            <p style="color: #777; font-size: 0.85rem; line-height: 1.6; margin: 0 0 24px;">
                📌 <strong>Como usar:</strong> No carrinho, clique em "Inserir cupom" e cole o código acima. O desconto será aplicado automaticamente.
            </p>
            <div style="text-align: center;">
                <a href="{FRONTEND_URL}/produtos" style="background-color: #4B8411; color: #ffffff; padding: 13px 32px; text-decoration: none; border-radius: 4px; font-weight: 700; font-size: 0.92rem; display: inline-block;">
                    Usar meu desconto agora →
                </a>
            </div>
        </div>
        <div style="background: #f9f9f9; border-top: 1px solid #eee; padding: 16px 32px; text-align: center;">
            <p style="color: #bbb; font-size: 0.73rem; margin: 0;">© ECOSOPIS · Cosméticos Naturais e Veganos · nao-responda@ecosopis.com.br</p>
        </div>
    </div>
    """
    return send_email(email, subject, html)


def send_promotional_campaign_email(
    email: str,
    subject: str,
    title: str,
    body: str,
    image_url: str | None = None,
    coupon_code: str | None = None,
    discount_info: str | None = None,
    button_text: str = "Acessar Loja Ecosopis",
    button_link: str = "/produtos"
):
    """Envia um e-mail de campanha promocional com layout moderno e responsivo."""
    # Resolve CTA link
    if button_link.startswith("http://") or button_link.startswith("https://"):
        target_link = button_link
    else:
        target_link = f"{FRONTEND_URL.rstrip('/')}/{button_link.lstrip('/')}"

    # Resolve Image URL
    image_block = ""
    if image_url:
        full_img_url = image_url if (image_url.startswith("http://") or image_url.startswith("https://")) else f"{FRONTEND_URL.rstrip('/')}/{image_url.lstrip('/')}"
        image_block = f"""
        <div style="width: 100%; max-height: 280px; overflow: hidden; border-radius: 8px 8px 0 0; background: #f4f6f0; text-align: center;">
            <img src="{full_img_url}" alt="{title}" style="width: 100%; max-height: 280px; object-fit: cover; display: block;" />
        </div>
        """

    # Resolve Coupon block
    coupon_block = ""
    if coupon_code:
        discount_text = f"<p style='margin: 4px 0 0; color: #2d5a27; font-weight: 600; font-size: 0.95rem;'>{discount_info}</p>" if discount_info else ""
        coupon_block = f"""
        <div style="margin: 28px 0; padding: 22px 20px; background: #f5f9f2; border: 2px dashed #4B8411; border-radius: 12px; text-align: center;">
            <span style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 1.5px; color: #6b7280; font-weight: 700; display: block; margin-bottom: 6px;">
                CUPOM PROMOCIONAL EXCLUSIVO
            </span>
            <div style="font-family: 'Courier New', Courier, monospace; font-size: 2rem; font-weight: 800; color: #2d5a27; letter-spacing: 3px; margin: 4px 0;">
                {coupon_code}
            </div>
            {discount_text}
            <p style="margin: 12px 0 0; font-size: 0.8rem; color: #6b7280;">
                Copie o código acima e insira no carrinho para garantir o seu benefício.
            </p>
        </div>
        """

    # Formatted Body (convert newlines to paragraphs)
    body_paragraphs = "".join(
        f"<p style='color: #4b5563; font-size: 1rem; line-height: 1.7; margin: 0 0 16px;'>{line}</p>"
        for line in body.split("\n") if line.strip()
    )

    html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>{subject}</title>
    </head>
    <body style="margin: 0; padding: 30px 10px; background-color: #f7f9f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <div style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 14px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #e5e7eb;">
            
            {image_block}

            <!-- Header -->
            <div style="padding: 26px 32px 16px; text-align: center; border-bottom: 1px solid #f3f4f6;">
                <h1 style="color: #2d5a27; margin: 0; font-size: 1.5rem; letter-spacing: 1px; font-weight: 800;">
                    ECOSOPIS
                </h1>
                <p style="color: #6b7280; margin: 4px 0 0; font-size: 0.78rem; letter-spacing: 2px; text-transform: uppercase;">
                    Cosméticos Naturais &amp; Veganos
                </p>
            </div>

            <!-- Content Area -->
            <div style="padding: 32px 32px 24px;">
                <h2 style="color: #111827; font-size: 1.4rem; font-weight: 700; margin: 0 0 18px; line-height: 1.35; text-align: center;">
                    {title}
                </h2>

                {body_paragraphs}

                {coupon_block}

                <!-- CTA Button -->
                <div style="text-align: center; margin: 30px 0 10px;">
                    <a href="{target_link}" style="background-color: #2d5a27; color: #ffffff; padding: 14px 34px; text-decoration: none; border-radius: 8px; font-weight: 700; font-size: 1rem; display: inline-block; box-shadow: 0 4px 12px rgba(45, 90, 39, 0.25);">
                        {button_text} →
                    </a>
                </div>
            </div>

            <!-- Footer -->
            <div style="background-color: #f9fafb; padding: 22px 32px; text-align: center; border-top: 1px solid #f3f4f6;">
                <p style="color: #9ca3af; font-size: 0.78rem; margin: 0 0 6px; line-height: 1.5;">
                    Você está recebendo este e-mail porque é um cliente cadastrado na ECOSOPIS.
                </p>
                <p style="color: #9ca3af; font-size: 0.78rem; margin: 0;">
                    © {STORE_NAME} · Cosméticos Naturais e Veganos · Todos os direitos reservados.
                </p>
            </div>
        </div>
    </body>
    </html>
    """
    return send_email(email, subject, html)


def send_guest_account_activation_email(
    email: str,
    customer_name: str,
    order_id: int,
    total: float,
    activation_token: str,
    guest_access_token: Optional[str] = None,
):
    """
    Envia e-mail para cliente que comprou como visitante informando que o pedido foi registrado,
    sua conta foi criada automaticamente e fornecendo o link exclusivo e temporário de uso único
    para definir sua própria senha e ativar o acesso completo ao histórico de pedidos.
    """
    activation_link = f"{FRONTEND_URL}/redefinir-senha?token={activation_token}&activate=1"
    order_link = (
        f"{FRONTEND_URL}/pedido/{order_id}?guest_token={guest_access_token}"
        if guest_access_token
        else f"{FRONTEND_URL}/pedido/{order_id}"
    )
    subject = f"🌿 Pedido #{order_id} registrado e sua conta foi criada - {STORE_NAME}"
    html = f"""
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background-color: #ffffff;">
        <div style="background-color: #2d5a27; color: white; padding: 28px 24px; text-align: center;">
            <h1 style="margin: 0; font-size: 1.5rem;">🌿 Compra Registrada &amp; Conta Criada!</h1>
            <p style="margin: 8px 0 0; opacity: 0.9; font-size: 0.95rem;">Pedido #{order_id} • {STORE_NAME}</p>
        </div>
        <div style="padding: 28px 24px; color: #1e293b; line-height: 1.6;">
            <p style="margin-top: 0;">Olá, <strong>{customer_name or 'Cliente'}</strong>!</p>
            <p>Sua compra <strong>#{order_id}</strong> (Total: <strong>R$ {total:.2f}</strong>) foi registrada com sucesso na <strong>{STORE_NAME}</strong>.</p>
            <p>Para sua comodidade, criamos automaticamente o seu cadastro vinculado a este pedido. Assim você poderá acompanhar o status de pagamento, entrega, código de rastreio e todo o seu histórico de compras.</p>
            <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 18px; margin: 22px 0; text-align: center;">
                <p style="margin: 0 0 12px; color: #166534; font-weight: 600; font-size: 0.95rem;">
                    🔐 Ative sua conta e defina sua senha de acesso
                </p>
                <a href="{activation_link}" style="background-color: #2d5a27; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block; font-size: 0.95rem;">
                    Definir Minha Senha e Acessar Conta
                </a>
                <p style="margin: 12px 0 0; font-size: 0.78rem; color: #64748b;">
                    Este link é individual, temporário (válido por 72 horas) e de uso único.
                </p>
            </div>
            <p style="font-size: 0.9rem; color: #475569;">
                Você também pode visualizar os detalhes imediatos do seu pedido clicando em:
                <a href="{order_link}" style="color: #2d5a27; font-weight: 600;">Acompanhar Pedido #{order_id}</a>
            </p>
        </div>
        <div style="background-color: #f8fafc; padding: 16px; text-align: center; font-size: 0.78rem; color: #94a3b8; border-top: 1px solid #e2e8f0;">
            Equipe {STORE_NAME} • Cosméticos Naturais e Veganos
        </div>
    </div>
    """
    return send_email(email, subject, html)


def send_guest_order_existing_account_verification_email(
    email: str,
    customer_name: str,
    order_id: int,
    total: float,
    link_token: str,
):
    """
    Quando um visitante realiza um pedido informando e-mail/CPF que já possui conta ativa,
    não sobrescreve dados existentes e envia um link seguro para o titular confirmar o vínculo.
    """
    verify_link = f"{FRONTEND_URL}/pedido/{order_id}?link_token={link_token}"
    subject = f"🔒 Confirme o vínculo do Pedido #{order_id} à sua conta - {STORE_NAME}"
    html = f"""
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background-color: #ffffff;">
        <div style="background-color: #2d5a27; color: white; padding: 24px; text-align: center;">
            <h1 style="margin: 0; font-size: 1.4rem;">🔒 Pedido #{order_id} Realizado como Visitante</h1>
        </div>
        <div style="padding: 24px; color: #1e293b; line-height: 1.6;">
            <p>Olá, <strong>{customer_name or 'Cliente'}</strong>!</p>
            <p>Um novo pedido <strong>#{order_id}</strong> (R$ {total:.2f}) foi registrado como visitante utilizando os seus dados de identificação.</p>
            <p>Por segurança, nenhuma informação da sua conta existente foi alterada. Para vincular este pedido ao seu histórico de compras, faça login na sua conta ou clique no botão abaixo:</p>
            <div style="text-align: center; margin: 24px 0;">
                <a href="{verify_link}" style="background-color: #2d5a27; color: #ffffff; padding: 13px 26px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
                    Confirmar e Vincular Pedido #{order_id}
                </a>
            </div>
        </div>
    </div>
    """
    return send_email(email, subject, html)


def _format_brl(value: Any) -> str:
    try:
        num = float(value or 0.0)
    except (TypeError, ValueError):
        num = 0.0
    return f"R$ {num:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def build_access_reminder_email(
    email: str,
    customer_name: Optional[str],
    reset_link: str,
    orders: List[Dict[str, Any]],
) -> tuple[str, str]:
    """Constrói assunto e HTML do e-mail de lembrete de acesso com link de redefinição e pedidos."""
    safe_store = html_lib.escape(STORE_NAME or "ECOSOPIS")
    clean_name = (customer_name or "").strip()
    greeting_html = (
        f"Olá, <strong>{html_lib.escape(clean_name)}</strong>!"
        if clean_name
        else "Olá!"
    )
    safe_email = html_lib.escape((email or "").strip())
    safe_link = html_lib.escape(reset_link, quote=True)

    subject = f"🌿 Seu acesso na {STORE_NAME}"

    orders_section = ""
    if orders:
        order_cards = []
        for order in orders:
            order_id = order.get("id", "")
            date_str = html_lib.escape(str(order.get("date_str") or ""))
            status_label = html_lib.escape(str(order.get("status_label") or "Comprado"))
            status_color = html_lib.escape(str(order.get("status_color") or "#2d5a27"), quote=True)
            tracking_code = (order.get("tracking_code") or "").strip()
            items = order.get("items") or []

            items_rows = ""
            for item in items:
                item_name = html_lib.escape(str(item.get("name") or "Produto ECOSOPIS"))
                try:
                    qty = int(item.get("quantity") or 1)
                except (TypeError, ValueError):
                    qty = 1
                try:
                    unit_price = float(item.get("price") or 0.0)
                except (TypeError, ValueError):
                    unit_price = 0.0
                subtotal = unit_price * qty
                items_rows += f"""
                <tr>
                    <td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9; color: #334155; font-size: 0.88rem;">
                        {qty}x {item_name}
                    </td>
                    <td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9; color: #64748b; text-align: right; font-size: 0.85rem; white-space: nowrap;">
                        {_format_brl(unit_price)}
                    </td>
                    <td style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9; color: #1e293b; text-align: right; font-weight: 600; font-size: 0.88rem; white-space: nowrap;">
                        {_format_brl(subtotal)}
                    </td>
                </tr>
                """

            if not items_rows:
                items_rows = """
                <tr>
                    <td colspan="3" style="padding: 8px 10px; color: #64748b; font-size: 0.85rem;">
                        Itens do pedido registrados na sua conta.
                    </td>
                </tr>
                """

            tracking_html = ""
            if tracking_code:
                safe_tracking = html_lib.escape(tracking_code)
                safe_tracking_url = html_lib.escape(
                    f"https://melhorrastreio.com.br/rastreio/{tracking_code}", quote=True
                )
                tracking_html = f"""
                <div style="margin-top: 10px; padding: 8px 12px; background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; font-size: 0.82rem; color: #1e3a8a;">
                    <strong>Rastreio:</strong> <span style="font-family: monospace; font-weight: 700;">{safe_tracking}</span>
                    &nbsp;•&nbsp;
                    <a href="{safe_tracking_url}" style="color: #2563eb; font-weight: 600; text-decoration: none;">Acompanhar entrega</a>
                </div>
                """

            date_part = f" &bull; {date_str}" if date_str else ""
            order_total = _format_brl(order.get("total", 0.0))

            order_cards.append(f"""
            <div style="border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; margin-bottom: 14px; background-color: #ffffff;">
                <div style="background-color: #f8fafc; padding: 10px 14px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-weight: 700; color: #1e293b; font-size: 0.92rem;">
                        Pedido #{html_lib.escape(str(order_id))}<span style="font-weight: 400; color: #64748b; font-size: 0.82rem;">{date_part}</span>
                    </span>
                    <span style="background-color: {status_color}; color: #ffffff; padding: 3px 10px; border-radius: 999px; font-size: 0.75rem; font-weight: 700;">
                        {status_label}
                    </span>
                </div>
                <div style="padding: 10px 14px 12px;">
                    <table style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="border-bottom: 1px solid #e2e8f0; text-align: left;">
                                <th style="padding: 6px 10px; font-size: 0.74rem; color: #64748b; text-transform: uppercase;">Produto</th>
                                <th style="padding: 6px 10px; font-size: 0.74rem; color: #64748b; text-transform: uppercase; text-align: right;">Unit.</th>
                                <th style="padding: 6px 10px; font-size: 0.74rem; color: #64748b; text-transform: uppercase; text-align: right;">Subtotal</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items_rows}
                        </tbody>
                    </table>
                    <div style="text-align: right; margin-top: 10px; font-size: 0.92rem; color: #1e293b;">
                        <strong>Total do Pedido: <span style="color: #2d5a27;">{order_total}</span></strong>
                    </div>
                    {tracking_html}
                </div>
            </div>
            """)

        orders_section = f"""
        <div style="margin-top: 26px; padding-top: 22px; border-top: 1px solid #e2e8f0;">
            <h2 style="color: #2d5a27; font-size: 1.08rem; margin: 0 0 6px;">📦 Seus pedidos na {safe_store}</h2>
            <p style="color: #475569; font-size: 0.88rem; margin: 0 0 14px; line-height: 1.5;">
                Confira abaixo os produtos comprados, enviados ou entregues na sua conta:
            </p>
            {''.join(order_cards)}
        </div>
        """

    html = f"""
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 620px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background-color: #ffffff; box-shadow: 0 4px 10px rgba(0,0,0,0.04);">
        <div style="background-color: #2d5a27; color: #ffffff; padding: 24px; text-align: center;">
            <h1 style="margin: 0; font-size: 1.45rem; letter-spacing: 0.5px;">🌿 {safe_store}</h1>
            <p style="margin: 6px 0 0; opacity: 0.9; font-size: 0.88rem;">Lembrete de Acesso à Sua Conta</p>
        </div>
        <div style="padding: 28px 24px; color: #1e293b; line-height: 1.65;">
            <p style="margin-top: 0; font-size: 1rem;">{greeting_html}</p>
            <p style="color: #334155; font-size: 0.96rem;">
                Apenas para lembrar que o seu acesso na <strong>{safe_store}</strong> é feito com o e-mail:
            </p>
            <div style="background-color: #f0fdf4; border: 1.5px solid #bbf7d0; border-radius: 10px; padding: 14px 16px; text-align: center; margin: 16px 0 20px;">
                <span style="display: block; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 1px; color: #15803d; font-weight: 700; margin-bottom: 4px;">E-mail de acesso</span>
                <strong style="font-size: 1.05rem; color: #14532d; word-break: break-all;">{safe_email}</strong>
            </div>
            <p style="color: #334155; font-size: 0.95rem;">
                Caso você tenha esquecido sua senha, clique no botão abaixo para redefini-la. Assim que você preencher sua nova senha, entrará automaticamente na sua conta:
            </p>
            <div style="text-align: center; margin: 24px 0 18px;">
                <a href="{safe_link}" style="background-color: #2d5a27; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 700; font-size: 0.98rem; display: inline-block;">
                    Redefinir minha senha e entrar
                </a>
            </div>
            <p style="color: #64748b; font-size: 0.82rem; line-height: 1.5; margin: 0 0 8px;">
                Se o botão não funcionar, copie e cole este link no seu navegador:<br />
                <a href="{safe_link}" style="color: #2d5a27; word-break: break-all;">{safe_link}</a>
            </p>
            <p style="color: #94a3b8; font-size: 0.78rem; margin: 0;">
                Este link é pessoal, de uso único e válido por 7 dias.
            </p>
            {orders_section}
        </div>
        <div style="background-color: #f8fafc; padding: 14px 20px; text-align: center; font-size: 0.76rem; color: #94a3b8; border-top: 1px solid #e2e8f0;">
            Equipe {safe_store} &bull; Cosméticos Naturais e Veganos &bull; contato@ecosopis.com.br
        </div>
    </div>
    """
    return subject, html


def send_access_reminder_email(
    email: str,
    customer_name: Optional[str],
    reset_link: str,
    orders: List[Dict[str, Any]],
) -> bool:
    """Envia o e-mail de lembrete de acesso com link de redefinição e lista de pedidos."""
    subject, html = build_access_reminder_email(email, customer_name, reset_link, orders)
    return send_email(email, subject, html)
