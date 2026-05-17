"""
foliador_pdf.py
===============
Agrega el folio "L-1" (vertical, esquina superior derecha) a todos los PDFs
de una carpeta de entrada y guarda los resultados en una carpeta de salida.

Uso:
    python foliador_pdf.py --input ./pdfs_originales --output ./pdfs_foliados
    python foliador_pdf.py --input ./pdfs_originales --output ./pdfs_foliados --solo-primera-pagina
    python foliador_pdf.py --input ./pdfs_originales --output ./pdfs_foliados --folio "L-2"

Dependencias:
    pip install pypdf reportlab
"""

import argparse
import io
import sys
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from num2words import num2words


# ── Configuración visual del folio ────────────────────────────────────────────
FONT_NAME      = "Helvetica-Bold"
FONT_SIZE      = 14          # Tamaño de fuente (pts)
MARGIN_RIGHT   = 20          # Distancia al borde derecho (pts)
MARGIN_TOP     = 15          # Distancia al borde superior (pts)
TEXT_COLOR     = (0, 0, 0)   # RGB 0-1 → negro
# ──────────────────────────────────────────────────────────────────────────────


def foliar_pdf(ruta_entrada: Path, ruta_salida: Path,
               prefijo: str, solo_primera: bool, contador: int) -> int:
    """
    Lee el PDF de entrada, superpone el folio en las páginas indicadas
    tomando en cuenta la rotación de cada página, y escribe el resultado.
    Retorna el nuevo valor del contador.
    """
    reader = PdfReader(str(ruta_entrada))
    writer = PdfWriter()

    for i, pagina in enumerate(reader.pages):
        # Determinar si esta página lleva folio
        if solo_primera and i > 0:
            writer.add_page(pagina)
            continue

        # Generar texto del folio actual, ej: "L- (UNO) L-1"
        texto_num = num2words(contador, lang='es').upper()
        folio_actual = f"{prefijo}- ({texto_num}) {prefijo}-{contador}"

        # Dimensiones y coordenadas reales de la página
        mb = pagina.mediabox
        left = float(mb.left)
        bottom = float(mb.bottom)
        right = float(mb.right)
        top = float(mb.top)
        
        # Rotación de la página (0, 90, 180, 270)
        rot = pagina.get("/Rotate", 0)
        if hasattr(pagina, "rotation"):
            rot = pagina.rotation or rot
        rot = (int(rot) % 360 + 360) % 360

        # Dependiendo de la rotación visual, determinamos la esquina superior derecha
        # y la dirección del texto (para que sea vertical de abajo a arriba).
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
        else:
            x = right - MARGIN_RIGHT
            y = top - MARGIN_TOP
            angle = 90

        # Crear overlay con el mismo tamaño desrotado de la página original
        buffer = io.BytesIO()
        c = canvas.Canvas(buffer, pagesize=(right - left, top - bottom))
        c.setFont(FONT_NAME, FONT_SIZE)
        c.setFillColorRGB(*TEXT_COLOR)

        # Ajustamos el origen (reportlab empieza en 0,0, pdf original en left,bottom)
        c.saveState()
        c.translate(x - left, y - bottom)
        c.rotate(angle)
        # drawRightString dibuja hacia atrás (en la dirección negativa de las X locales), 
        # para asegurar que termine justo en el margen establecido sin salirse del borde.
        c.drawRightString(0, 0, folio_actual)
        c.restoreState()

        c.save()
        buffer.seek(0)
        
        overlay_reader = PdfReader(buffer)
        overlay_page = overlay_reader.pages[0]
        
        # Alinear el MediaBox del overlay con el de la página original
        overlay_page.mediabox = mb

        # Fusionar overlay sobre la página original
        pagina.merge_page(overlay_page)
        writer.add_page(pagina)
        
        # Incrementar el contador si se ha foliado
        contador += 1

    ruta_salida.parent.mkdir(parents=True, exist_ok=True)
    with open(ruta_salida, "wb") as f:
        writer.write(f)
        
    return contador


def procesar_carpeta(carpeta_entrada: Path, carpeta_salida: Path,
                     prefijo: str, solo_primera: bool) -> None:
    """
    Itera sobre todos los PDFs de carpeta_entrada y los folia en secuencia.
    """
    pdfs = sorted(carpeta_entrada.glob("*.pdf"))

    if not pdfs:
        print(f"⚠  No se encontraron archivos PDF en: {carpeta_entrada}")
        sys.exit(0)

    print(f"📄 PDFs encontrados: {len(pdfs)}")
    print(f"🏷  Prefijo: {prefijo}  |  Solo primera página: {solo_primera}\n")

    errores = []
    contador_folio = 1
    
    for pdf in pdfs:
        destino = carpeta_salida / pdf.name
        try:
            contador_folio = foliar_pdf(pdf, destino, prefijo, solo_primera, contador_folio)
            print(f"  ✅  {pdf.name}  →  {destino}")
        except Exception as e:
            print(f"  ❌  {pdf.name}  →  ERROR: {e}")
            errores.append((pdf.name, str(e)))

    print(f"\n{'─'*50}")
    print(f"✔ Completados: {len(pdfs) - len(errores)}/{len(pdfs)}")
    if errores:
        print(f"✖ Con errores: {len(errores)}")
        for nombre, msg in errores:
            print(f"   • {nombre}: {msg}")


def main():
    parser = argparse.ArgumentParser(
        description="Agrega un folio secuencial vertical (ej. L-1 L-(UNO)) a PDFs en una carpeta."
    )
    parser.add_argument(
        "--input", "-i", required=True,
        help="Carpeta con los PDFs originales"
    )
    parser.add_argument(
        "--output", "-o", required=True,
        help="Carpeta donde se guardarán los PDFs foliados"
    )
    parser.add_argument(
        "--prefijo", "-p", default="L",
        help="Prefijo del folio (default: L)"
    )
    parser.add_argument(
        "--solo-primera-pagina", action="store_true",
        help="Estampar el folio solo en la primera página de cada PDF"
    )

    args = parser.parse_args()

    carpeta_entrada = Path(args.input).resolve()
    carpeta_salida  = Path(args.output).resolve()

    if not carpeta_entrada.exists():
        print(f"❌ La carpeta de entrada no existe: {carpeta_entrada}")
        sys.exit(1)

    procesar_carpeta(
        carpeta_entrada,
        carpeta_salida,
        prefijo=args.prefijo,
        solo_primera=args.solo_primera_pagina,
    )


if __name__ == "__main__":
    main()
