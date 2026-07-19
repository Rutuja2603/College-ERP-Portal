"""
Generic tabular Excel export utility (built on openpyxl). Used by every
module's "Export Excel" endpoint.
"""
import io

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter


def build_excel_report(sheet_title: str, headers: list[str], rows: list[list[str]]) -> bytes:
    """Render a titled table into XLSX bytes."""
    wb = Workbook()
    ws = wb.active
    ws.title = sheet_title[:31] or "Report"  # Excel sheet name limit is 31 chars

    header_fill = PatternFill(start_color="243C5C", end_color="243C5C", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=10)

    for col_idx, header in enumerate(headers, start=1):
        cell = ws.cell(row=1, column=col_idx, value=header)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(vertical="center")

    for row_idx, row in enumerate(rows, start=2):
        for col_idx, value in enumerate(row, start=1):
            ws.cell(row=row_idx, column=col_idx, value=value)

    # Auto-size columns roughly based on content width
    for col_idx, header in enumerate(headers, start=1):
        max_len = len(str(header))
        for row in rows:
            if col_idx - 1 < len(row):
                max_len = max(max_len, len(str(row[col_idx - 1])))
        ws.column_dimensions[get_column_letter(col_idx)].width = min(max_len + 4, 40)

    ws.freeze_panes = "A2"

    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()
