// ==UserScript==
// @name         Importar Habilidades TU - Educarecuador
// @namespace    http://tampermonkey.net/
// @version      2.2
// @description  Importar 9 habilidades por estudiante - Panel ZEN + diagnóstico completo
// @author       Tú
// @match        https://academico.educarecuador.gob.ec/*
// @match        *://*.educarecuador.gob.ec/*
// @grant        none
// @run-at       document-end
// ==/UserScript==

(function() {
    'use strict';

    console.log('🌿 Script TU v2.2 - Diagnóstico completo');

    // ==========================================
    // VARIABLES GLOBALES
    // ==========================================
    let estudiantes = [];
    let estudianteActual = 0;
    let procesoActivo = false;
    let procesoPausado = false;
    let cleanupRealizado = false;
    let trimestreSeleccionado = '';
    let contadorHabilidadesLlenadas = 0;
    let contadorHabilidadesTotal = 0;
    let mapaNiveles = {
        'S': 'Siempre',
        'F': 'Frecuentemente',
        'O': 'Ocasionalmente',
        'N': 'Nada'
    };

    // ==========================================
    // 🔹 OBSERVER MODAL
    // ==========================================
    function iniciarObserverModal() {
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === 1) confirmarSiEsModalEstasSeguro(node);
                });
            });
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    function confirmarSiEsModalEstasSeguro(elemento) {
        if (!procesoActivo) return;
        if (!elemento || !elemento.querySelector) return;
        const contenedor = elemento.classList && elemento.classList.contains('swal2-container')
            ? elemento : elemento.querySelector('.swal2-container');
        if (!contenedor) return;
        const titulo = (contenedor.querySelector('.swal2-title')?.textContent || '').toLowerCase();
        const texto  = (contenedor.querySelector('.swal2-html-container, .swal2-text')?.textContent || '').toLowerCase();
        if (titulo.includes('estás seguro') || titulo.includes('estas seguro') || texto.includes('quieres guardar')) {
            const btnConfirmar = contenedor.querySelector('.swal2-confirm') ||
                Array.from(contenedor.querySelectorAll('button')).find(b =>
                    b.textContent.trim().toLowerCase().includes('guardar') &&
                    !b.textContent.toLowerCase().includes('cancelar'));
            if (btnConfirmar) { console.log('✅ SweetAlert confirmado'); btnConfirmar.click(); }
        }
    }

    // ==========================================
    // 🔹 ARRASTRAR PANEL
    // ==========================================
    function hacerArrastrable() {
        const panel = document.getElementById('panel-tu-importador');
        const header = document.getElementById('panelHeaderTU');
        if (!panel || !header) return;
        let isDragging = false, startX, startY, initialLeft, initialTop;
        header.addEventListener('mousedown', function(e) {
            isDragging = true; startX = e.clientX; startY = e.clientY;
            const rect = panel.getBoundingClientRect();
            initialLeft = rect.left; initialTop = rect.top;
            panel.style.cursor = 'grabbing'; panel.style.right = 'auto';
            panel.style.top = initialTop + 'px'; panel.style.left = initialLeft + 'px';
            e.preventDefault(); e.stopPropagation();
        });
        document.addEventListener('mousemove', function(e) {
            if (!isDragging) return;
            panel.style.left = (initialLeft + (e.clientX - startX)) + 'px';
            panel.style.top = (initialTop + (e.clientY - startY)) + 'px';
            panel.style.right = 'auto'; e.preventDefault();
        });
        document.addEventListener('mouseup', function() { if (isDragging) { isDragging = false; panel.style.cursor = 'move'; } });
        header.style.cursor = 'move';
    }

    // ==========================================
    // 🔹 CREAR PANEL - PALETA ZEN
    // ==========================================
    function crearPanel() {
        if (document.getElementById('panel-tu-importador')) return;
        const container = document.createElement('div');
        container.id = 'panel-tu-importador';
        container.style.cssText = 'position: fixed; top: 100px; right: 20px; z-index: 99999; cursor: move;';
        container.innerHTML = `
            <div style="background: #f0f7f4; border: 1px solid #b8d8c8; border-radius: 10px; box-shadow: 0 4px 16px rgba(134,184,166,0.25); color: #2d4a3e; font-family: 'Segoe UI', sans-serif; min-width: 420px;">
                <div id="panelHeaderTU" style="display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; background: linear-gradient(135deg, #86b8a6 0%, #6fa88a 100%); color: white; border-radius: 10px 10px 0 0; cursor: move; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                    <h3 style="margin: 0; font-size: 16px; font-weight: 500;">🌿 Importador de Habilidades TU</h3>
                    <button id="btnCerrarPanelTU" style="background: rgba(255,255,255,0.25); border:none; color:white; width:28px; height:28px; border-radius:50%; cursor:pointer; font-size:16px; line-height:1;">×</button>
                </div>
                <div style="padding: 20px;">
                    <div style="background: #e8f5f0; border: 1px solid #b8d8c8; border-left: 4px solid #86b8a6; padding: 12px; border-radius: 6px; margin-bottom: 16px; font-size: 13px; color: #2d4a3e;">
                        <strong>🌱 Acciones:</strong><br>
                        1. Copie las habilidades desde www.webprosistem.com<br>
                        2. Abra la asignatura y <strong>seleccione el trimestre</strong> en la página<br>
                        3. Haga clic en INICIAR (el trimestre se toma de la página)
                    </div>
                    <button id="btnIniciarTU" style="width: 100%; padding: 12px; background: linear-gradient(135deg, #6fa88a 0%, #86b8a6 100%); color: white; border: none; border-radius: 6px; font-weight: 600; font-size: 15px; cursor: pointer; margin-bottom: 10px; box-shadow: 0 2px 6px rgba(111,168,138,0.3);">▶ INICIAR COPIADO</button>
                    <button id="btnContinuarTU" style="width: 100%; padding: 12px; background: linear-gradient(135deg, #7aa2d4 0%, #9bb8e0 100%); color: white; border: none; border-radius: 6px; font-weight: 600; font-size: 15px; cursor: pointer; margin-bottom: 10px; display: none; box-shadow: 0 2px 6px rgba(122,162,212,0.3);">⏭ CONTINUAR</button>
                    <button id="btnFinalizarTU" style="width: 100%; padding: 12px; background: linear-gradient(135deg, #c97b84 0%, #d89aa3 100%); color: white; border: none; border-radius: 6px; font-weight: 600; font-size: 15px; cursor: pointer; margin-bottom: 10px; display: none; box-shadow: 0 2px 6px rgba(201,123,132,0.3);">PROCESO FINALIZADO</button>
                    <div id="progresoContainerTU" style="display: none; margin-top: 16px;">
                        <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:13px; color: #2d4a3e;">
                            <span id="progresoTextoTU">Progreso...</span>
                            <span id="progresoPorcentajeTU" style="color:#6fa88a; font-weight:600;">0%</span>
                        </div>
                        <div style="width:100%;height:20px;background:#e0ede7;border-radius:10px;overflow:hidden;">
                            <div id="barraProgresoTU" style="width:0%;height:100%;background:linear-gradient(90deg, #86b8a6 0%, #6fa88a 100%);transition:width 0.3s ease;"></div>
                        </div>
                    </div>
                    <div id="estadoContainerTU" style="margin-top: 16px; padding: 12px; border-radius: 6px; font-size: 14px; font-weight: 500; text-align: center; display: none; border: 1px solid;">
                        <span id="estadoTextoTU">Esperando...</span>
                    </div>
                </div>
            </div>`;
        document.body.appendChild(container);
        document.getElementById('btnCerrarPanelTU').onclick = function() {
            procesoPausado = true; procesoActivo = false; cleanupRealizado = true; container.remove();
        };
        document.getElementById('btnIniciarTU').onclick = iniciarImportacionTU;
        document.getElementById('btnContinuarTU').onclick = continuarProcesoTU;
        document.getElementById('btnFinalizarTU').onclick = function() { forzarLimpieza(true); };
        setTimeout(hacerArrastrable, 100);
    }

    // ==========================================
    // 🔹 ESTADOS / PROGRESO
    // ==========================================
    function actualizarEstado(mensaje, tipo) {
        const c = document.getElementById('estadoContainerTU');
        const t = document.getElementById('estadoTextoTU');
        if (!c || !t) return;
        c.style.display = 'block'; t.textContent = mensaje;
        const styles = {
            'escribiendo': {bg:'#fdf6e3', bc:'#e8d5a3', co:'#7a6220'},
            'guardando':   {bg:'#e8f0fe', bc:'#a8c7fa', co:'#1a4fa0'},
            'success':     {bg:'#e8f5f0', bc:'#86b8a6', co:'#2d4a3e'},
            'error':       {bg:'#fde8eb', bc:'#d89aa3', co:'#6b2d34'}
        };
        const s = styles[tipo] || {bg:'#f0f7f4', bc:'#b8d8c8', co:'#2d4a3e'};
        c.style.background = s.bg; c.style.borderColor = s.bc; c.style.color = s.co;
    }

    function actualizarBarraProgreso(actual, total) {
        const cont = document.getElementById('progresoContainerTU');
        const barra = document.getElementById('barraProgresoTU');
        const texto = document.getElementById('progresoTextoTU');
        const pct = document.getElementById('progresoPorcentajeTU');
        if (!cont || !barra) return;
        cont.style.display = 'block';
        const p = Math.round((actual / total) * 100);
        barra.style.width = p + '%';
        texto.textContent = `Estudiante ${actual} de ${total} · Habilidades ${contadorHabilidadesLlenadas}/${contadorHabilidadesTotal}`;
        pct.textContent = p + '%';
    }

    // ==========================================
    // 🔹 LEER TRIMESTRE DE LA PÁGINA
    // ==========================================
    function leerTrimestreInterno() {
        const selects = Array.from(document.querySelectorAll('select'));
        for (const sel of selects) {
            const txt = (sel.value || '') + ' ' + (sel.options[sel.selectedIndex]?.textContent || '');
            const m = txt.toUpperCase().match(/TRIMESTRE\s*\d+/);
            if (m) return m[0];
        }
        const todo = document.body.innerText.toUpperCase();
        const m2 = todo.match(/TRIMESTRE\s*\d+/);
        return m2 ? m2[0] : '';
    }

// ==========================================
// 🔹 SELECCIONAR TRIMESTRE EN LA PÁGINA
// ==========================================
async function seleccionarTrimestreEnPagina(trimestreObjetivo) {
    if (!trimestreObjetivo) { console.warn('⚠️ Sin trimestre objetivo'); return false; }

    // Normalizar: "TRIMESTRE 1"
    const objetivo = trimestreObjetivo.toUpperCase().trim();

    // Buscar el select cuyas OPCIONES contengan "TRIMESTRE"
    const selects = Array.from(document.querySelectorAll('select'));
    const selTrim = selects.find(s =>
        Array.from(s.options).some(o => /TRIMESTRE\s*\d/.test(o.textContent.toUpperCase()))
    );

    if (!selTrim) {
        console.error('❌ No se encontró el select de trimestre. Selects en página:', selects.length);
        return false;
    }

    console.log('   Select de trimestre encontrado. Opciones:',
        Array.from(selTrim.options).map(o => o.textContent.trim()));

    // Buscar la opción cuyo texto contenga el número del trimestre
    const numero = (objetivo.match(/\d+/) || [])[0];
    const opcion = Array.from(selTrim.options).find(op => {
        const t = op.textContent.toUpperCase();
        return numero && t.includes('TRIMESTRE') && t.includes(numero);
    });

    if (!opcion) {
        console.error('❌ Opción de trimestre no encontrada para:', objetivo);
        return false;
    }

    selTrim.value = opcion.value;
    selTrim.dispatchEvent(new Event('input',  { bubbles: true }));
    selTrim.dispatchEvent(new Event('change', { bubbles: true }));
    selTrim.dispatchEvent(new Event('blur',   { bubbles: true }));
    console.log('✅ Trimestre seleccionado en página:', opcion.textContent.trim());
    return true;
}
    
    // ==========================================
    // 🔹 LEER JSON DEL PORTAPAPELES
    // ==========================================
    async function leerJSON() {
        let texto = '';
        try { if (navigator.clipboard?.readText) texto = await navigator.clipboard.readText(); }
        catch (e) { console.log('⚠️ readText falló'); }
        if (!texto || texto.trim() === '') {
            texto = window.prompt('Pega aquí el JSON copiado (Ctrl+V) y pulsa Aceptar:');
        }
        if (!texto || texto.trim() === '') { alert('❌ Copie calificaciones primero'); return null; }
        try {
            let datos = JSON.parse(texto);
            if (!Array.isArray(datos)) datos = [datos];
            return datos;
        } catch (e) { alert('❌ Error: ' + e.message); return null; }
    }

    // ==========================================
    // 🔹 INICIAR IMPORTACIÓN
    // ==========================================
    async function iniciarImportacionTU() {
        if (procesoActivo) return;
        const datos = await leerJSON();
        if (!datos || datos.length === 0) return;
        if (!datos[0].cedula) { alert('❌ El JSON no tiene campo "cedula"'); return; }
        if (!datos[0].habilidades || !Array.isArray(datos[0].habilidades)) {
            alert('❌ El JSON no tiene campo "habilidades" (array)'); return;
        }

        trimestreSeleccionado = leerTrimestreInterno();
        if (!trimestreSeleccionado) {
            trimestreSeleccionado = datos[0].periodo || '';
            console.log('⚠️ No se detectó trimestre en la página, usando JSON:', trimestreSeleccionado);
        } else {
            console.log('✅ Trimestre detectado en la página:', trimestreSeleccionado);
        }

        estudiantes = datos;
        estudianteActual = 0;
        procesoActivo = true;
        procesoPausado = false;
        cleanupRealizado = false;
        contadorHabilidadesLlenadas = 0;
        contadorHabilidadesTotal = estudiantes.length * (estudiantes[0].habilidades?.length || 9);

        document.getElementById('btnIniciarTU').style.display = 'none';
        document.getElementById('progresoContainerTU').style.display = 'block';
        actualizarBarraProgreso(0, estudiantes.length);
        actualizarEstado('🌱 Iniciando... Trimestre: ' + trimestreSeleccionado, 'escribiendo');

        await procesarSiguienteEstudiante();
    }

    // ==========================================
    // 🔹 PROCESAR SIGUIENTE ESTUDIANTE (CON TRAZAS)
    // ==========================================
    async function procesarSiguienteEstudiante() {
        if (procesoPausado) { console.log('⏸ Pausado, salgo'); return; }

        if (estudianteActual >= estudiantes.length) {
            actualizarEstado(`🌿 Completado: ${estudianteActual} estudiantes`, 'success');
            finalizarImportacionTU();
            return;
        }

        const estudiante = estudiantes[estudianteActual];
        console.log('════════ ESTUDIANTE', estudianteActual + 1, '════════', estudiante.cedula, estudiante.nombre);
        actualizarEstado(`📝 Procesando: ${estudiante.nombre}`, 'escribiendo');

        // PASO 1: buscar botón
        const btnSeleccionar = await buscarBotonSeleccionar(estudiante.cedula);
        console.log('Paso1 buscarSeleccionar →', btnSeleccionar ? 'ENCONTRADO' : 'NO ENCONTRADO');
        if (!btnSeleccionar) {
            actualizarEstado(`❌ No encontrado: ${estudiante.cedula}`, 'error');
            estudianteActual++;
            actualizarBarraProgreso(estudianteActual, estudiantes.length);
            await esperar(500);
            await procesarSiguienteEstudiante();
            return;
        }

        // PASO 2: click
        btnSeleccionar.click();
        console.log('Paso2 click Seleccionar → OK, esperando carga...');
        await esperar(3000);

        // PASO 3: llenar
        const exito = await llenarHabilidades(estudiante);
        console.log('Paso3 llenarHabilidades →', exito ? 'OK' : 'FALLO');

        if (exito) {
            // PASO 4: guardar
            await guardarCalificacion();
            await esperar(2000);
            // PASO 5: volver
            await volverALista();
            await esperar(2000);
            estudianteActual++;
            actualizarBarraProgreso(estudianteActual, estudiantes.length);
            actualizarEstado(`✅ ${estudiante.nombre} completado`, 'success');
        } else {
            actualizarEstado(`❌ Error al llenar de ${estudiante.nombre}`, 'error');
            estudianteActual++;
            await volverALista();
            await esperar(1500);
        }

        await esperar(1000);
        await procesarSiguienteEstudiante();
    }

    // ==========================================
    // 🔹 BUSCAR BOTÓN SELECCIONAR (CON TRAZAS)
    // ==========================================
    async function buscarBotonSeleccionar(cedula) {
        const filas = document.querySelectorAll('table tbody tr');
        console.log('   filas en tabla:', filas.length);
        for (const fila of filas) {
            const celdas = fila.querySelectorAll('td');
            for (const celda of celdas) {
                if (celda.textContent.trim().includes(cedula)) {
                    const btn = fila.querySelector('button');
                    console.log('   cédula encontrada, botón:', btn ? btn.textContent.trim() : 'NINGUNO');
                    if (btn && btn.textContent.includes('Seleccionar')) return btn;
                }
            }
        }
        return null;
    }

    // ==========================================
    // 🔹 LLENAR 9 HABILIDADES (CON TRAZAS)
    // ==========================================
    async function llenarHabilidades(estudiante) {
        const todos = Array.from(document.querySelectorAll('select'));
        const selects = todos.filter(s =>
            Array.from(s.options).some(o =>
                ['Siempre','Frecuentemente','Ocasionalmente','Nada'].some(t =>
                    o.textContent.trim().toLowerCase().includes(t.toLowerCase()))));

        console.log('   selects totales:', todos.length, '| de habilidad:', selects.length);
        if (selects.length < 9) {
            console.error('❌ Faltan selects de habilidad. Opciones del 1er select:',
                selects[0] ? Array.from(selects[0].options).map(o=>o.textContent.trim()) : 'n/a');
            return false;
        }

        let llenadas = 0;
        for (let i = 0; i < estudiante.habilidades.length && i < selects.length; i++) {
            const hab = estudiante.habilidades[i];
            const sel = selects[i];
            const nivelTexto = mapaNiveles[hab.nivel_codigo] || hab.nivel_etiqueta;
            if (!nivelTexto) continue;
            const opcion = Array.from(sel.options).find(op =>
                op.value.toUpperCase().trim() === nivelTexto.toUpperCase() ||
                op.textContent.toUpperCase().trim() === nivelTexto.toUpperCase());
            if (opcion) {
                sel.value = opcion.value;
                sel.dispatchEvent(new Event('input',  { bubbles: true }));
                sel.dispatchEvent(new Event('change', { bubbles: true }));
                sel.dispatchEvent(new Event('blur',   { bubbles: true }));
                llenadas++;
                await esperar(120);
            } else {
                console.warn('⚠️ No hay opción para', nivelTexto, 'en', hab.nombre);
            }
        }
        contadorHabilidadesLlenadas += llenadas;
        console.log('   habilidades llenadas:', llenadas, '/', estudiante.habilidades.length);
        return llenadas > 0;
    }

    // ==========================================
    // 🔹 GUARDAR CALIFICACIÓN
    // ==========================================
    async function guardarCalificacion() {
        const btnGuardar = Array.from(document.querySelectorAll('button')).find(btn =>
            btn.textContent.includes('Guardar'));
        if (btnGuardar) {
            btnGuardar.click();
            console.log('✅ Clic en Guardar');
            await esperar(1500);
            await cerrarModalConfirmacion();
        } else {
            console.warn('⚠️ Botón Guardar no encontrado');
        }
    }

    async function cerrarModalConfirmacion() {
        await esperar(400);
        const btnSi = document.querySelector('.swal2-confirm') ||
            Array.from(document.querySelectorAll('button')).find(btn => {
                const txt = btn.textContent.trim().toLowerCase();
                return btn.offsetParent !== null && (txt === 'sí, guardar' || txt === 'si, guardar');
            });
        if (btnSi) { btnSi.click(); await esperar(600); }
    }

    // ==========================================
    // 🔹 VOLVER A LA LISTA (CON TRAZAS)
    // ==========================================
    async function volverALista() {
        const btn = Array.from(document.querySelectorAll('button')).find(b =>
            b.textContent.includes('Anterior') || b.textContent.includes('Volver'));
        if (btn) { btn.click(); console.log('   volver → clic en', btn.textContent.trim()); }
        else {
            console.log('   volver → no hay botón Anterior, uso history.back()');
            window.history.back();
        }
    }

    // ==========================================
    // 🔹 CONTINUAR / FINALIZAR / LIMPIEZA
    // ==========================================
    async function continuarProcesoTU() {
        procesoPausado = false; procesoActivo = true;
        document.getElementById('btnContinuarTU').style.display = 'none';
        await procesarSiguienteEstudiante();
    }

    async function finalizarImportacionTU() {
        procesoActivo = false; procesoPausado = true;
        document.getElementById('btnFinalizarTU').style.display = 'block';
        document.getElementById('btnContinuarTU').style.display = 'none';
        await esperar(500);
        document.querySelectorAll('.modal-backdrop, .backdrop').forEach(b => b.remove());
    }

    function forzarLimpieza(conRefresh = false) {
        if (cleanupRealizado) return;
        cleanupRealizado = true;
        procesoActivo = false; procesoPausado = true;
        estudiantes = []; estudianteActual = 0;
        document.getElementById('progresoContainerTU').style.display = 'none';
        document.getElementById('estadoContainerTU').style.display = 'none';
        document.getElementById('btnContinuarTU').style.display = 'none';
        document.getElementById('btnFinalizarTU').style.display = 'none';
        const btn = document.getElementById('btnIniciarTU');
        if (btn) { btn.style.display = 'block'; btn.textContent = '🌱 NUEVA IMPORTACIÓN'; }
        if (conRefresh) setTimeout(() => location.reload(), 1000);
    }

    function esperar(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

    // ==========================================
    // 🔹 INICIALIZAR
    // ==========================================
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(() => { iniciarObserverModal(); crearPanel(); }, 2000));
    } else {
        setTimeout(() => { iniciarObserverModal(); crearPanel(); }, 2000);
    }

})();
