"""
Generic tabular PDF export utility (built on reportlab). Used by every
module's "Export PDF" endpoint so reports look consistent across the app.
"""
import io
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

NAVY = colors.HexColor("#243c5c")
LIGHT_ROW = colors.HexColor("#f7f8fb")


def build_pdf_report(title: str, headers: list[str], rows: list[list[str]]) -> bytes:
    """Render a titled table into PDF bytes."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        leftMargin=1.5 * cm,
        rightMargin=1.5 * cm,
        topMargin=1.5 * cm,
        bottomMargin=1.5 * cm,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle", parent=styles["Heading1"], textColor=NAVY, fontSize=16, spaceAfter=4
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle", parent=styles["Normal"], textColor=colors.grey, fontSize=9
    )

    elements = [
        Paragraph(title, title_style),
        Paragraph(
            f"Generated on {datetime.now().strftime('%d %b %Y, %I:%M %p')} &middot; "
            f"{len(rows)} record{'s' if len(rows) != 1 else ''}",
            subtitle_style,
        ),
        Spacer(1, 14),
    ]

    table_data = [headers] + rows
    table = Table(table_data, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_ROW]),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d7e0ee")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(table)

    doc.build(elements)
    return buffer.getvalue()


def build_marksheet_pdf(
    student_name: str,
    roll_number: str,
    department: str,
    semester: int,
    rows: list[list[str]],
    total_credits: int,
    sgpa: float,
    overall_status: str,
) -> bytes:
    """Render a single-student semester marksheet (portrait, with a student
    info header and an SGPA/result summary footer) rather than a plain table."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=2 * cm,
        rightMargin=2 * cm,
        topMargin=2 * cm,
        bottomMargin=2 * cm,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "MarksheetTitle", parent=styles["Heading1"], textColor=NAVY, fontSize=18, spaceAfter=2
    )
    subtitle_style = ParagraphStyle(
        "MarksheetSubtitle", parent=styles["Normal"], textColor=colors.grey, fontSize=10, spaceAfter=4
    )
    info_style = ParagraphStyle("MarksheetInfo", parent=styles["Normal"], fontSize=10.5, leading=16)
    result_style = ParagraphStyle(
        "MarksheetResult",
        parent=styles["Heading2"],
        textColor=colors.HexColor("#166534") if overall_status == "pass" else colors.HexColor("#b91c1c"),
        fontSize=13,
        spaceBefore=14,
    )

    elements = [
        Paragraph("College ERP Portal", title_style),
        Paragraph(f"Semester {semester} Marksheet", subtitle_style),
        Spacer(1, 10),
        Paragraph(f"<b>Student Name:</b> {student_name}", info_style),
        Paragraph(f"<b>Roll Number:</b> {roll_number}", info_style),
        Paragraph(f"<b>Department:</b> {department}", info_style),
        Spacer(1, 14),
    ]

    headers = ["Course Code", "Course Name", "Credits", "Marks", "Grade", "Grade Point"]
    table_data = [headers] + rows
    table = Table(table_data, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9.5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_ROW]),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d7e0ee")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(table)

    elements.append(Spacer(1, 4))
    elements.append(Paragraph(f"<b>Total Credits:</b> {total_credits} &nbsp;&nbsp; <b>SGPA:</b> {sgpa}", info_style))
    elements.append(
        Paragraph(f"Result: {overall_status.upper()}", result_style)
    )
    elements.append(
        Paragraph(
            f"Generated on {datetime.now().strftime('%d %b %Y, %I:%M %p')} - "
            "this is a system-generated document.",
            subtitle_style,
        )
    )

    doc.build(elements)
    return buffer.getvalue()


def build_receipt_pdf(
    receipt_number: str,
    student_name: str,
    roll_number: str,
    fee_type: str,
    semester: int,
    amount_paid: float,
    payment_method: str,
    transaction_id: str | None,
    payment_date: str,
    balance_remaining: float,
) -> bytes:
    """Render a single-payment receipt (portrait, compact) rather than a
    tabular report - this is a document handed to/downloaded by the payer."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=2.5 * cm,
        rightMargin=2.5 * cm,
        topMargin=2.5 * cm,
        bottomMargin=2.5 * cm,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("ReceiptTitle", parent=styles["Heading1"], textColor=NAVY, fontSize=18, spaceAfter=2)
    subtitle_style = ParagraphStyle("ReceiptSubtitle", parent=styles["Normal"], textColor=colors.grey, fontSize=10)
    label_style = ParagraphStyle("ReceiptLabel", parent=styles["Normal"], fontSize=11, leading=20)
    amount_style = ParagraphStyle(
        "ReceiptAmount", parent=styles["Heading1"], textColor=colors.HexColor("#166534"), fontSize=24, spaceBefore=10, spaceAfter=10
    )

    elements = [
        Paragraph("College ERP Portal", title_style),
        Paragraph("Official Fee Payment Receipt", subtitle_style),
        Spacer(1, 16),
        Paragraph(f"<b>Receipt No:</b> {receipt_number}", label_style),
        Paragraph(f"<b>Date:</b> {payment_date}", label_style),
        Spacer(1, 8),
        Paragraph(f"<b>Student Name:</b> {student_name}", label_style),
        Paragraph(f"<b>Roll Number:</b> {roll_number}", label_style),
        Paragraph(f"<b>Fee Type:</b> {fee_type} (Semester {semester})", label_style),
        Paragraph(f"<b>Payment Method:</b> {payment_method.replace('_', ' ').title()}", label_style),
    ]
    if transaction_id:
        elements.append(Paragraph(f"<b>Transaction ID:</b> {transaction_id}", label_style))

    elements.append(Paragraph(f"Rs. {amount_paid:,.2f}", amount_style))
    elements.append(Paragraph(f"<b>Remaining Balance:</b> Rs. {balance_remaining:,.2f}", label_style))
    elements.append(Spacer(1, 20))
    elements.append(
        Paragraph(
            f"Generated on {datetime.now().strftime('%d %b %Y, %I:%M %p')} - this is a system-generated receipt.",
            subtitle_style,
        )
    )

    doc.build(elements)
    return buffer.getvalue()
