/**
 * PDF Folio Stamper - Client-side PDF stamping application
 * Uses pdf-lib for PDF manipulation and pdf.js for previews
 */

(function() {
  'use strict';

  // ═══════════════════════════════════════════════════════════════════════════
  // State
  // ═══════════════════════════════════════════════════════════════════════════
  const state = {
    files: [],
    theme: localStorage.getItem('pdfFolioTheme') || 'light',
    processing: false
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // DOM Elements
  // ═══════════════════════════════════════════════════════════════════════════
  const $ = id => document.getElementById(id);
  const elements = {
    prefix: $('prefix'),
    startNum: $('startNum'),
    fontSize: $('fontSize'),
    fontSizeVal: $('fontSizeVal'),
    marginRight: $('marginRight'),
    marginTop: $('marginTop'),
    toggleAllPages: $('toggleAllPages'),
    toggleAutoIncrement: $('toggleAutoIncrement'),
    uploadArea: $('uploadArea'),
    fileInput: $('fileInput'),
    fileList: $('fileList'),
    emptyState: $('emptyState'),
    previewGrid: $('previewGrid'),
    previewEmpty: $('previewEmpty'),
    stampBtn: $('stampBtn'),
    progressContainer: $('progressContainer'),
    progressFill: $('progressFill'),
    progressText: $('progressText'),
    resultsGrid: $('resultsGrid'),
    toastContainer: $('toastContainer'),
    themeToggle: $('themeToggle'),
    themeIcon: document.querySelector('.theme-icon'),
    themeText: document.querySelector('.theme-text')
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // PDF.js Setup
  // ═══════════════════════════════════════════════════════════════════════════
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  // ═══════════════════════════════════════════════════════════════════════════
  // Utility Functions
  // ═══════════════════════════════════════════════════════════════════════════
  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  function generateId() {
    return Date.now() + '_' + Math.random().toString(36).substring(2, 10);
  }

  function debounce(fn, delay) {
    let timer;
    return function(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  function num2wordsEs(num) {
    if (num === 0) return 'CERO';
    const units = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
    const teens = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'];
    const tens = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
    const hundreds = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];
    
    if (num < 10) return units[num];
    if (num < 20) return teens[num - 10];
    if (num === 20) return 'VEINTE';
    if (num < 30) return 'VEINTI' + units[num - 20];
    if (num < 100) return tens[Math.floor(num / 10)] + (num % 10 !== 0 ? ' Y ' + units[num % 10] : '');
    if (num === 100) return 'CIEN';
    if (num < 1000) return hundreds[Math.floor(num / 100)] + (num % 100 !== 0 ? ' ' + num2wordsEs(num % 100) : '');
    if (num === 1000) return 'MIL';
    if (num < 2000) return 'MIL ' + num2wordsEs(num % 1000);
    if (num < 10000) return units[Math.floor(num / 1000)] + ' MIL' + (num % 1000 !== 0 ? ' ' + num2wordsEs(num % 1000) : '');
    return num.toString();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Toast Notifications
  // ═══════════════════════════════════════════════════════════════════════════
  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span class="toast-message">${message}</span>`;
    elements.toastContainer.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('show');
    });

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Theme Management
  // ═══════════════════════════════════════════════════════════════════════════
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('pdfFolioTheme', theme);
    elements.themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
    elements.themeText.textContent = theme === 'dark' ? 'Light' : 'Dark';
  }

  function initTheme() {
    applyTheme(state.theme);
    elements.themeToggle.addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme(state.theme);
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Configuration
  // ═══════════════════════════════════════════════════════════════════════════
  let config = {
    prefix: 'L',
    startNum: 1,
    fontSize: 14,
    marginRight: 20,
    marginTop: 40,
    allPages: true,
    autoIncrement: true
  };

  function getConfig() {
    return {
      prefix: elements.prefix.value.trim() || 'L',
      startNum: parseInt(elements.startNum.value) || 1,
      fontSize: parseInt(elements.fontSize.value) || 14,
      marginRight: parseInt(elements.marginRight.value) || 20,
      marginTop: parseInt(elements.marginTop.value) || 15,
      allPages: elements.toggleAllPages.classList.contains('active'),
      autoIncrement: elements.toggleAutoIncrement.classList.contains('active')
    };
  }

  function updateConfig() {
    config = getConfig();
    elements.fontSizeVal.textContent = config.fontSize + 'pt';
    updateFolioAssignments();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Toggle Buttons
  // ═══════════════════════════════════════════════════════════════════════════
  function initToggle(element, callback) {
    element.addEventListener('click', () => {
      element.classList.toggle('active');
      const isActive = element.classList.contains('active');
      element.setAttribute('aria-checked', isActive);
      callback(isActive);
    });

    element.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        element.click();
      }
    });

    element.setAttribute('role', 'switch');
    element.setAttribute('tabindex', '0');
  }

  function initToggles() {
    initToggle(elements.toggleAllPages, () => { updateConfig(); });
    initToggle(elements.toggleAutoIncrement, () => { updateConfig(); });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // File Management
  // ═══════════════════════════════════════════════════════════════════════════
  function updateFolioAssignments() {
    config = getConfig();
    state.files.forEach((f, i) => {
      const num = config.autoIncrement ? config.startNum + i : config.startNum;
      f.folio = `${config.prefix}-${num} ${config.prefix}- (${num2wordsEs(num)})`;
    });
    renderFileList();
    schedulePreview();
  }

  const schedulePreview = debounce(renderPreview, 180);

  async function handleFiles(fileList) {
    const pdfFiles = Array.from(fileList).filter(f => 
      f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );

    if (!pdfFiles.length) {
      showToast('No se encontraron archivos PDF', 'error');
      return;
    }

    const existingNames = new Set(state.files.map(f => f.file.name));
    const newFiles = pdfFiles.filter(f => !existingNames.has(f.name));

    if (!newFiles.length) {
      showToast('Los archivos seleccionados ya están en la lista', 'success');
      return;
    }

    for (const file of newFiles) {
      try {
        const arrayBuffer = await file.arrayBuffer();
        const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;

        state.files.push({
          file,
          id: generateId(),
          pages: pdfDoc.numPages,
          size: file.size,
          folio: '',
          arrayBuffer: arrayBuffer.slice(0),
          pdfDoc,
          previewRendered: false
        });
      } catch (err) {
        showToast(`Error al leer ${file.name}: ${err.message}`, 'error');
      }
    }

    updateFolioAssignments();
    elements.stampBtn.disabled = state.files.length === 0;
  }

  function removeFile(id) {
    state.files = state.files.filter(f => f.id !== id);
    updateFolioAssignments();
    elements.stampBtn.disabled = state.files.length === 0;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // File List Rendering
  // ═══════════════════════════════════════════════════════════════════════════
  function renderFileList() {
    const empty = elements.fileList.querySelector('.empty-state');
    elements.fileList.querySelectorAll('.file-card').forEach(el => el.remove());

    if (!state.files.length) {
      empty.style.display = '';
      elements.fileCount.textContent = '0 archivos';
      return;
    }

    empty.style.display = 'none';

    state.files.forEach((f, idx) => {
      const card = createFileCard(f, idx);
      elements.fileList.insertBefore(card, empty);
    });
  }

  function createFileCard(f, idx) {
    const card = document.createElement('div');
    card.className = 'file-card';
    card.draggable = true;
    card.dataset.id = f.id;
    card.dataset.index = idx;

    card.innerHTML = `
      <span class="folio-badge">${f.folio}</span>
      <div class="file-info">
        <div class="file-name">${escapeHtml(f.file.name)}</div>
        <div class="file-meta">
          <span>${f.pages} pág.</span>
          <span>${formatSize(f.size)}</span>
        </div>
      </div>
      <div class="file-actions">
        <button class="action-btn preview-btn" title="Previsualizar" data-id="${f.id}">👁</button>
        <button class="action-btn remove" title="Eliminar" data-id="${f.id}">✕</button>
      </div>
    `;

    // Drag handlers
    card.addEventListener('dragstart', handleDragStart);
    card.addEventListener('dragend', handleDragEnd);
    card.addEventListener('dragover', handleDragOver);
    card.addEventListener('dragleave', handleDragLeave);
    card.addEventListener('drop', handleDrop);

    // Button handlers
    card.querySelector('.remove').addEventListener('click', e => {
      e.stopPropagation();
      removeFile(e.target.dataset.id);
    });

    card.querySelector('.preview-btn').addEventListener('click', e => {
      e.stopPropagation();
      const preview = elements.previewGrid.querySelector(`[data-id="${e.target.dataset.id}"]`);
      if (preview) preview.classList.toggle('expanded');
    });

    return card;
  }

  // Drag & Drop for reordering
  let draggedId = null;

  function handleDragStart(e) {
    draggedId = e.currentTarget.dataset.id;
    e.currentTarget.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
  }

  function handleDragEnd(e) {
    e.currentTarget.classList.remove('dragging');
    elements.fileList.querySelectorAll('.file-card').forEach(c => c.classList.remove('drag-over'));
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    e.currentTarget.classList.add('drag-over');
  }

  function handleDragLeave(e) {
    e.currentTarget.classList.remove('drag-over');
  }

  function handleDrop(e) {
    e.preventDefault();
    e.currentTarget.classList.remove('drag-over');

    const targetId = e.currentTarget.dataset.id;
    if (draggedId === targetId) return;

    const fromIdx = state.files.findIndex(f => f.id === draggedId);
    const toIdx = state.files.findIndex(f => f.id === targetId);

    if (fromIdx !== -1 && toIdx !== -1) {
      const [moved] = state.files.splice(fromIdx, 1);
      state.files.splice(toIdx, 0, moved);
      updateFolioAssignments();
    }

    draggedId = null;
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Preview Rendering
  // ═══════════════════════════════════════════════════════════════════════════
  async function renderPreview() {
    console.log('👁️ Renderizando vista previa...');
    config = getConfig();
    
    const previewMain = $('previewMain');
    const previewEmpty = $('previewEmpty');
    const previewGrid = $('previewGrid');

    if (!state.files.length) {
      console.log('  ⚠️ No hay archivos para mostrar');
      previewEmpty.style.display = '';
      previewGrid.hidden = true;
      return;
    }

    console.log('  📄 Archivos:', state.files.length);
    previewEmpty.style.display = 'none';
    previewGrid.hidden = false;

    // Clear previous preview
    previewMain.querySelectorAll('canvas, .folio-indicator, .folio-preview-label').forEach(el => el.remove());

    // Show the first file's preview prominently
    const firstFile = state.files[0];
    console.log('  📄 Renderizando:', firstFile.file.name);
    await renderMainPreview(firstFile, previewMain);

    // Call legacy preview to render the mini thumbnails below
    await renderLegacyPreview();
  }

  async function renderMainPreview(f, container) {
    try {
      // Add label showing which file
      const label = document.createElement('div');
      label.className = 'folio-preview-label';
      label.textContent = f.folio;
      container.appendChild(label);

      // Create wrapper for exact positioning
      const wrapper = document.createElement('div');
      wrapper.style.position = 'relative';
      wrapper.style.display = 'inline-block';
      wrapper.style.boxShadow = 'var(--shadow-lg)';
      wrapper.style.maxWidth = '100%';
      wrapper.style.maxHeight = '100%';
      container.appendChild(wrapper);

      // Create and render canvas
      const canvas = document.createElement('canvas');
      canvas.style.display = 'block';
      canvas.style.boxShadow = 'none';
      wrapper.appendChild(canvas);

      const page = await f.pdfDoc.getPage(1);
      const viewport = page.getViewport({ scale: 1 });
      
      // Use larger scale for main preview
      const containerWidth = container.clientWidth - 40;
      const desiredWidth = Math.min(500, containerWidth);
      const scale = desiredWidth / viewport.width;
      const scaledViewport = page.getViewport({ scale });

      canvas.width = scaledViewport.width;
      canvas.height = scaledViewport.height;
      canvas.dataset.scale = scale; // Store scale for later updates

      const ctx = canvas.getContext('2d');
      await page.render({ canvasContext: ctx, viewport: scaledViewport }).promise;
      console.log('  ✓ Canvas renderizado:', canvas.width, 'x', canvas.height, 'escala:', scale);

      // Create folio indicator overlay
      const overlay = document.createElement('div');
      overlay.className = 'folio-indicator';
      overlay.textContent = f.folio;
      wrapper.appendChild(overlay);

      // Position the overlay based on current margins
      positionFolioOverlay(overlay, canvas, scale);

    } catch (err) {
      console.error('  ✕ Main preview render error:', err);
    }
  }

  function positionFolioOverlay(overlay, canvas, scale) {
    if (!canvas || !overlay) return;
    
    const fontSizeScaled = config.fontSize * scale;
    const marginRightScaled = config.marginRight * scale;
    const marginTopScaled = config.marginTop * scale;
    
    // The folio is drawn at: x = pageWidth - marginRight, y = pageHeight - marginTop
    // After 90° rotation, the text extends upward from that point
    // For the visual indicator, we position it at the same spot
    
    overlay.style.right = `${marginRightScaled}px`;
    overlay.style.top = `${marginTopScaled}px`;
    overlay.style.left = 'auto';
    overlay.style.bottom = 'auto';
    overlay.style.writingMode = 'horizontal-tb';
    overlay.style.transform = 'rotate(-90deg)';
    overlay.style.transformOrigin = 'top right';
    overlay.style.fontSize = `${fontSizeScaled}px`;
    overlay.style.color = 'var(--accent-primary)';
    overlay.style.fontWeight = '700';
    overlay.style.fontFamily = 'Inter, sans-serif';
    overlay.style.whiteSpace = 'nowrap';
    overlay.style.pointerEvents = 'none';
  }

  // Update preview when config changes (called immediately, not debounced)
  function updatePreviewImmediately() {
    config = getConfig();

    // Update overlay position if exists
    const overlay = document.querySelector('.preview-main .folio-indicator');
    const canvas = document.querySelector('.preview-main canvas');
    if (overlay && canvas) {
      const scale = parseFloat(canvas.dataset.scale) || 1;
      positionFolioOverlay(overlay, canvas, scale);
    }
  }

  // Legacy functions for mini preview grid
  async function renderLegacyPreview() {
    const grid = elements.previewGrid;
    const empty = elements.previewEmpty;

    grid.querySelectorAll('.preview-card').forEach(el => el.remove());

    if (!state.files.length) {
      empty.style.display = '';
      return;
    }

    empty.style.display = 'none';

    for (const f of state.files) {
      const card = createPreviewCard(f);
      grid.appendChild(card);
      renderPreviewPage(f, card.querySelector('canvas'), card.querySelector('.folio-indicator'));
    }
  }

  function createPreviewCard(f) {
    const card = document.createElement('div');
    card.className = 'preview-card';
    card.dataset.id = f.id;

    card.innerHTML = `
      <div class="preview-card-header">${escapeHtml(f.file.name)} (p.1)</div>
      <div class="preview-canvas-wrapper">
        <canvas></canvas>
        <div class="folio-indicator">${f.folio}</div>
      </div>
    `;

    card.addEventListener('click', () => card.classList.toggle('expanded'));

    return card;
  }

  async function renderPreviewPage(f, canvas, overlay) {
    try {
      const page = await f.pdfDoc.getPage(1);
      const viewport = page.getViewport({ scale: 1 });
      const desiredWidth = 280;
      const scale = desiredWidth / viewport.width;
      const scaledViewport = page.getViewport({ scale });

      canvas.width = scaledViewport.width;
      canvas.height = scaledViewport.height;

      const ctx = canvas.getContext('2d');
      await page.render({ canvasContext: ctx, viewport: scaledViewport }).promise;

      // Position overlay
      const marginR = config.marginRight * scale;
      const marginT = config.marginTop * scale;
      const fontSizeScaled = config.fontSize * scale;

      // Position: top-right corner with margins, rotated 90°
      const x = canvas.width - marginR - fontSizeScaled * 0.2;
      const y = marginT + fontSizeScaled * 0.7;

      overlay.style.left = `${x}px`;
      overlay.style.top = `${y}px`;
      overlay.style.fontSize = `${fontSizeScaled}px`;
      overlay.style.transform = 'rotate(90deg)';
      overlay.style.transformOrigin = `${fontSizeScaled * 0.15}px ${-fontSizeScaled * 0.5}px`;

    } catch (err) {
      console.warn('Preview render error:', err);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PDF Stamping
  // ═══════════════════════════════════════════════════════════════════════════
  async function stampAllPdfs() {
    console.log('🚀 Iniciando proceso de foliado...');
    if (state.processing || !state.files.length) {
      console.warn('⚠️ Proceso ya en ejecución o sin archivos');
      return;
    }

    const config = getConfig();
    console.log('📋 Config:', config);

    // Calculate total pages to know folio numbering
    let currentPageNum = config.startNum;
    const filePageCounts = state.files.map(f => f.pages);

    state.processing = true;
    elements.stampBtn.disabled = true;
    elements.stampBtn.innerHTML = '<span>⏳ Procesando...</span>';
    elements.progressContainer.hidden = false;
    elements.resultsGrid.innerHTML = '';
    elements.progressFill.style.width = '0%';
    elements.progressText.textContent = '0 / ' + state.files.length + ' archivos';

    const results = [];
    let completed = 0;

    for (let i = 0; i < state.files.length; i++) {
      const fileData = state.files[i];
      const startFolioNum = currentPageNum;
      console.log(`\n📄 [${i+1}/${state.files.length}]`, fileData.file.name, '→ Páginas:', fileData.pages, '→ Folio inicial:', startFolioNum);
      const result = await stampPdf(fileData, config, startFolioNum);
      results.push(result);
      
      // Increment page counter for next file
      currentPageNum += fileData.pages;

      completed++;
      const percent = Math.round((completed / state.files.length) * 100);
      elements.progressFill.style.width = `${percent}%`;
      elements.progressText.textContent = `${completed} / ${state.files.length} archivos`;
    }

    console.log('\n✅ Estampado completado, resultados:', results.length);

    // Merge all PDFs into one
    const mergedResult = await mergePdfs(results, config);
    
    // Display summary result
    elements.resultsGrid.innerHTML = '';

    // Mostrar el PDF unificado primero
    if (!mergedResult.error) {
      const item = document.createElement('div');
      item.className = 'result-item success';
      item.style.gridColumn = '1 / -1';
      item.style.border = '2px solid var(--accent-primary)';
      item.innerHTML = `
        <span class="result-icon">📦</span>
        <span class="result-name"><strong>PDF UNIFICADO (${escapeHtml(mergedResult.outputName)})</strong></span>
        <span class="result-meta">${state.files.length} archivos • ${formatSize(mergedResult.size)}</span>
        <a class="result-link" href="${mergedResult.url}" download="${mergedResult.outputName}">⬇ Descargar</a>
      `;
      elements.resultsGrid.appendChild(item);

      // Descarga automática del PDF unificado
      setTimeout(() => {
        try {
          fetch(mergedResult.url)
            .then(res => res.blob())
            .then(blob => {
              const url = window.URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.style.display = 'none';
              a.href = url;
              a.download = mergedResult.outputName;
              document.body.appendChild(a);
              a.click();
              setTimeout(() => {
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);
              }, 100);
              console.log('⬇ Descarga iniciada:', mergedResult.outputName);
            })
            .catch(e => console.error('Error en descarga:', e));
        } catch (e) {
          console.error('Error en descarga automática:', e);
        }
      }, 500);
    }

    results.forEach(r => {
      const item = document.createElement('div');
      if (r.error) {
        item.className = 'result-item error';
        item.innerHTML = `
          <span class="result-icon">✕</span>
          <span class="result-name">${escapeHtml(r.name || 'Error')}</span>
          <span class="result-error-msg">${escapeHtml(r.error)}</span>
        `;
      } else {
        item.className = 'result-item success';
        item.innerHTML = `
          <span class="result-icon">✓</span>
          <span class="result-name">${escapeHtml(r.outputName)}</span>
          <a class="result-link" href="${r.url}" download="${r.outputName}">Descargar</a>
        `;
      }
      elements.resultsGrid.appendChild(item);
    });

    elements.progressText.textContent = `✓ ${completed} / ${state.files.length} archivos`;
    elements.stampBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg><span>Comenzar Folio</span>';
    elements.stampBtn.disabled = false;
    state.processing = false;

    const successCount = results.filter(r => !r.error).length;
    showToast(`Se procesaron ${successCount} PDF${successCount !== 1 ? 's' : ''} correctamente`, 'success');
  }

  async function mergePdfs(results, config) {
    console.log('🔀 Fusionando PDFs, resultados:', results.length);
    try {
      const { PDFDocument } = PDFLib;
      const mergedPdf = await PDFDocument.create();
      const errors = [];
      let successCount = 0;

      for (const r of results) {
        console.log('  -', r.name, r.error ? '✕' : '✓');
        
        if (r.error || !r.arrayBuffer) {
          errors.push(r.name || 'desconocido');
          continue;
        }

        try {
          const pdf = await PDFDocument.load(r.arrayBuffer);
          const indices = pdf.getPageIndices();
          const pages = await mergedPdf.copyPages(pdf, indices);
          pages.forEach(page => mergedPdf.addPage(page));
          successCount++;
        } catch (err) {
          console.error('    Error al cargar:', r.name, err.message);
          errors.push(r.name);
        }
      }

      console.log('  ✓ PDFs procesados correctamente:', successCount, '/', results.length);

      if (successCount === 0) {
        return { error: 'No se pudo procesar ningún PDF', arrayBuffer: null, outputName: null, url: null, size: 0 };
      }

      const mergedBytes = await mergedPdf.save();
      console.log('  ✓ PDF fusionado, tamaño:', mergedBytes.length);

      const blob = new Blob([mergedBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      const outputName = `folios_unidos_${config.prefix}${config.startNum}.pdf`;

      return {
        arrayBuffer: mergedBytes,
        outputName: outputName,
        url: url,
        size: blob.size,
        error: null
      };
    } catch (err) {
      console.error('🔴 Error al fusionar:', err.message);
      return { error: err.message, arrayBuffer: null, outputName: null, url: null, size: 0 };
    }
  }

  async function stampPdf(fileData, config, startFolioNum) {
    console.log('📄 Procesando:', fileData.file.name, '→ Folio inicial:', startFolioNum);

    try {
      const { PDFDocument, rgb, StandardFonts } = PDFLib;
      const pdfDoc = await PDFDocument.load(fileData.arrayBuffer.slice(0));
      const pages = pdfDoc.getPages();
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      console.log('  ✓ PDF cargado, páginas:', pages.length);

      for (let p = 0; p < pages.length; p++) {
        if (!config.allPages && p > 0) break;

        const page = pages[p];
        const { width, height } = page.getSize();
        
        const folioNum = startFolioNum + p;
        const folio = `${config.prefix}-${folioNum} ${config.prefix}- (${num2wordsEs(folioNum)})`;
        console.log(`  📝 Página ${p+1} → Folio: ${folio}`);

        // Draw text rotated -90° reading top-to-bottom at top-right corner
        page.drawText(folio, {
          x: width - config.marginRight - (config.fontSize * 0.75), // Ajuste por la altura de la fuente
          y: height - config.marginTop,
          size: config.fontSize,
          font: font,
          color: rgb(0, 0, 0),
          rotate: PDFLib.degrees(-90)
        });
      }

      const pdfBytes = await pdfDoc.save();
      console.log('  ✓ Folio aplicado, tamaño:', pdfBytes.length);

      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      return {
        name: fileData.file.name,
        outputName: fileData.file.name.replace(/\.pdf$/i, '_foliado.pdf'),
        arrayBuffer: pdfBytes,
        url,
        error: null
      };

    } catch (err) {
      console.error('  ✕ Error:', err.message);
      return {
        name: fileData.file.name,
        outputName: null,
        arrayBuffer: null,
        url: null,
        error: err.message || 'Error desconocido'
      };
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Upload Zone Handlers
  // ═══════════════════════════════════════════════════════════════════════════
  function initUploadZone() {
    const zone = elements.uploadArea;
    const input = elements.fileInput;

    zone.addEventListener('click', () => input.click());

    zone.addEventListener('dragover', e => {
      e.preventDefault();
      zone.classList.add('dragover');
    });

    zone.addEventListener('dragleave', () => {
      zone.classList.remove('dragover');
    });

    zone.addEventListener('drop', e => {
      e.preventDefault();
      zone.classList.remove('dragover');
      handleFiles(e.dataTransfer.files);
    });

    input.addEventListener('change', () => {
      handleFiles(input.files);
      input.value = '';
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Input Event Handlers
  // ═══════════════════════════════════════════════════════════════════════════
  function initInputHandlers() {
    const inputs = [elements.prefix, elements.startNum, elements.marginRight, elements.marginTop];
    inputs.forEach(input => {
      input.addEventListener('input', () => {
        updateConfig();
        updatePreviewImmediately();
      });
    });

    elements.fontSize.addEventListener('input', () => {
      updateConfig();
      updatePreviewImmediately();
    });

    // Margin button handlers - instant preview update
    document.querySelectorAll('.margin-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.target;
        const action = btn.dataset.action;
        const input = document.getElementById(targetId);
        let value = parseInt(input.value) || 0;
        
        if (action === 'increase') {
          value += 5;
        } else {
          value = Math.max(0, value - 5);
        }
        
        input.value = value;
        updateConfig();
        updatePreviewImmediately();
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Keyboard Accessibility
  // ═══════════════════════════════════════════════════════════════════════════
  function initKeyboard() {
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        elements.previewGrid.querySelectorAll('.preview-card.expanded')
          .forEach(el => el.classList.remove('expanded'));
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Initialize Application
  // ═══════════════════════════════════════════════════════════════════════════
  function init() {
    initTheme();
    initToggles();
    initUploadZone();
    initInputHandlers();
    initKeyboard();

    elements.stampBtn.addEventListener('click', stampAllPdfs);

    renderFileList();
    renderPreview();
  }

  // Start
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();