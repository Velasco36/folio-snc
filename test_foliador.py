import io
from pathlib import Path
from pypdf import PdfReader, PdfWriter
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

FONT_NAME = "Helvetica-Bold"
FONT_SIZE = 14
MARGIN_RIGHT = 20
MARGIN_TOP = 15
TEXT_COLOR = (0, 0, 0)

def create_test_pdf():
    writer = PdfWriter()
    for rot in [0, 90, 180, 270]:
        buffer = io.BytesIO()
        c = canvas.Canvas(buffer, pagesize=letter)
        c.setFont("Helvetica", 24)
        c.drawString(100, 100, f"Page Rot {rot}")
        c.save()
        buffer.seek(0)
        reader = PdfReader(buffer)
        page = reader.pages[0]
        # set rotation
        writer.add_page(page)
        writer.pages[-1].rotate(rot)
    
    with open("test_input.pdf", "wb") as f:
        writer.write(f)

def foliar_pdf(ruta_entrada, ruta_salida, folio):
    reader = PdfReader(str(ruta_entrada))
    writer = PdfWriter()

    for i, pagina in enumerate(reader.pages):
        mb = pagina.mediabox
        left = float(mb.left)
        bottom = float(mb.bottom)
        right = float(mb.right)
        top = float(mb.top)
        
        rot = pagina.get("/Rotate", 0)
        if hasattr(pagina, "rotation"):
            rot = pagina.rotation or rot
        rot = (int(rot) % 360 + 360) % 360

        if rot == 0:
            x = right - MARGIN_RIGHT
            y = top - MARGIN_TOP
            angle = 90
        elif rot == 90:
            x = left + MARGIN_TOP
            y = top - MARGIN_RIGHT
            angle = 180
        elif rot == 180:
            x = left + MARGIN_RIGHT
            y = bottom + MARGIN_TOP
            angle = 270
        elif rot == 270:
            x = right - MARGIN_TOP
            y = bottom + MARGIN_RIGHT
            angle = 0

        buffer = io.BytesIO()
        c = canvas.Canvas(buffer, pagesize=(right - left, top - bottom))
        c.setFont(FONT_NAME, FONT_SIZE)
        c.setFillColorRGB(*TEXT_COLOR)

        c.saveState()
        c.translate(x - left, y - bottom)
        c.rotate(angle)
        c.drawRightString(0, 0, folio)
        c.restoreState()
        c.save()
        buffer.seek(0)
        
        overlay_reader = PdfReader(buffer)
        overlay_page = overlay_reader.pages[0]
        overlay_page.mediabox = mb
        
        pagina.merge_page(overlay_page)
        writer.add_page(pagina)

    with open(ruta_salida, "wb") as f:
        writer.write(f)

create_test_pdf()
foliar_pdf("test_input.pdf", "test_output.pdf", "L-TEST")
print("Done")
