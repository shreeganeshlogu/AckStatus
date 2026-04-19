import io
import qrcode

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, Image
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from app.services.timezone import format_local


def _generate_qr_image(data: str) -> io.BytesIO:
    qr = qrcode.make(data, box_size=4, border=2)
    buf = io.BytesIO()
    qr.save(buf, format="PNG")
    buf.seek(0)
    return buf


def generate_receipt_pdf(order, shop, customer_name: str, customer_phone: str, telegram_link: str | None = None) -> bytes:
    """Generate a PDF receipt for an order."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, topMargin=15 * mm, bottomMargin=15 * mm, leftMargin=15 * mm, rightMargin=15 * mm)

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("Title2", parent=styles["Title"], fontSize=18, spaceAfter=4)
    subtitle_style = ParagraphStyle("Subtitle", parent=styles["Normal"], fontSize=10, textColor=colors.grey)
    normal = styles["Normal"]

    elements = []

    # Shop header
    elements.append(Paragraph(shop.name, title_style))
    if shop.address:
        elements.append(Paragraph(shop.address, subtitle_style))
    if shop.phone:
        elements.append(Paragraph(f"Phone: {shop.phone}", subtitle_style))
    elements.append(Spacer(1, 8 * mm))

    # Order info
    info_data = [
        ["Order Code", order.order_code],
        ["Customer", customer_name],
        ["Phone", customer_phone],
        ["Date", format_local(order.created_at) or ""],
        ["Status", order.status.upper()],
    ]
    if order.estimated_at:
        info_data.append(["Estimated", format_local(order.estimated_at) or ""])
    if order.completed_at:
        info_data.append(["Completed", format_local(order.completed_at) or ""])

    info_table = Table(info_data, colWidths=[100, 350])
    info_table.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    elements.append(info_table)
    elements.append(Spacer(1, 6 * mm))

    # Items table
    if order.items:
        currency = getattr(shop, "currency", "INR")
        item_header = ["#", "Item", "Qty", f"Price ({currency})", f"Total ({currency})"]
        item_rows = [item_header]
        for i, item in enumerate(order.items):
            price = item.get("price", 0)
            qty = item.get("qty", 0)
            discount = item.get("discount", 0)
            line_total = (price * qty) - discount
            item_rows.append([str(i + 1), item.get("type", ""), str(qty), f"{price:.2f}", f"{line_total:.2f}"])

        items_table = Table(item_rows, colWidths=[30, 200, 40, 90, 90])
        items_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.Color(0.086, 0.129, 0.243)),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
        ]))
        elements.append(items_table)
        elements.append(Spacer(1, 3 * mm))

    # Totals
    currency = getattr(shop, "currency", "INR")
    totals_data = [
        ["Subtotal", f"{currency} {float(order.subtotal):.2f}"],
    ]
    if order.discount_type and order.discount_value:
        label = f"Discount ({order.discount_type})"
        totals_data.append([label, f"- {currency} {float(order.discount_value):.2f}"])
    totals_data.append(["Total", f"{currency} {float(order.total):.2f}"])

    if order.payment_status != "unpaid":
        totals_data.append(["Payment", f"{order.payment_status.upper()} ({order.payment_method or 'N/A'})"])
        if order.payment_amount:
            totals_data.append(["Paid", f"{currency} {float(order.payment_amount):.2f}"])

    totals_table = Table(totals_data, colWidths=[350, 100])
    totals_table.setStyle(TableStyle([
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold") if len(totals_data) > 1 else ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LINEABOVE", (0, -1), (-1, -1), 1, colors.black) if len(totals_data) > 2 else ("LINEABOVE", (0, 0), (-1, 0), 0, colors.white),
    ]))
    elements.append(totals_table)
    elements.append(Spacer(1, 6 * mm))

    # Special instructions
    if order.items_note:
        elements.append(Paragraph(f"<b>Note:</b> {order.items_note}", normal))
        elements.append(Spacer(1, 4 * mm))

    # QR Code
    if telegram_link:
        elements.append(Paragraph("Scan to track your order on Telegram:", subtitle_style))
        qr_buf = _generate_qr_image(telegram_link)
        qr_img = Image(qr_buf, width=30 * mm, height=30 * mm)
        elements.append(qr_img)
        elements.append(Spacer(1, 4 * mm))

    # Footer
    elements.append(Paragraph("Thank you for your business!", ParagraphStyle("Footer", parent=normal, fontSize=10, textColor=colors.grey, alignment=1)))

    doc.build(elements)
    return buf.getvalue()
