# CLAUDE.md — Agente Foliador de PDFs

## Descripción del proyecto
Este proyecto automatiza el proceso de **foliado de archivos PDF**.
El folio (ej. `L-1`) se estampa en la **esquina superior derecha** de forma
**vertical** (rotado 90°) usando Python.

---

## Estructura del proyecto

```
foliador/
├── CLAUDE.md               ← este archivo
├── foliador_pdf.py         ← script principal
├── pdfs_originales/        ← PDFs sin foliar (input)
└── pdfs_foliados/          ← PDFs foliados (output, se crea solo)
```

---

## Dependencias

```bash
pip install pypdf reportlab
```

---

## Cómo ejecutar

```bash
# Caso básico: foliar todos los PDFs con "L-1" en todas las páginas
python foliador_pdf.py --input ./pdfs_originales --output ./pdfs_foliados

# Solo primera página
python foliador_pdf.py --input ./pdfs_originales --output ./pdfs_foliados --solo-primera-pagina

# Folio personalizado
python foliador_pdf.py --input ./pdfs_originales --output ./pdfs_foliados --folio "L-2"
```

---

## Instrucciones para el Agente Claude Code

Cuando el usuario pida tareas relacionadas con el foliado de PDFs, el agente debe:

### 1. Verificar dependencias
```bash
pip show pypdf reportlab || pip install pypdf reportlab
```

### 2. Verificar que existan PDFs en la carpeta de entrada
```bash
ls ./pdfs_originales/*.pdf
```

### 3. Ejecutar el foliador
```bash
python foliador_pdf.py \
  --input ./pdfs_originales \
  --output ./pdfs_foliados \
  --folio "L-1"
```

### 4. Confirmar resultados
```bash
ls -lh ./pdfs_foliados/
```

---

## Parámetros configurables en foliador_pdf.py

| Variable        | Valor default | Descripción                              |
|-----------------|---------------|------------------------------------------|
| `FONT_NAME`     | Helvetica-Bold| Fuente del folio                         |
| `FONT_SIZE`     | 14            | Tamaño en puntos                         |
| `MARGIN_RIGHT`  | 20            | Margen desde el borde derecho (pts)      |
| `MARGIN_TOP`    | 15            | Margen desde el borde superior (pts)     |
| `TEXT_COLOR`    | (0,0,0)       | Color RGB (negro)                        |

Para cambiarlos, editar directamente el bloque de configuración en `foliador_pdf.py`.

---

## Casos de uso comunes

- **"Folia todos los PDFs de esta carpeta con L-1"**
  → Ejecutar con parámetros default.

- **"Solo la primera página de cada PDF"**
  → Agregar `--solo-primera-pagina`.

- **"Cambia el folio a L-2"**
  → Usar `--folio "L-2"`.

- **"Los PDFs están en /Documentos/expedientes"**
  → Usar `--input /Documentos/expedientes`.

- **"El folio debe ser más grande / de otro color"**
  → Editar `FONT_SIZE` o `TEXT_COLOR` en `foliador_pdf.py`.

---

## Notas técnicas

- El overlay se genera con **ReportLab** y se fusiona con **pypdf**.
- El texto se rota **90°** (sentido antihorario) para quedar vertical.
- Funciona con PDFs de cualquier tamaño (carta, oficio, A4, etc.) porque
  el overlay se adapta dinámicamente a las dimensiones de cada página.
- Los archivos originales **no se modifican**; los foliados van a `--output`.
