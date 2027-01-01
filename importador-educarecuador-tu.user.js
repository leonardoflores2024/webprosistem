// ==UserScript==
// @name         Importar Habilidades TU - Educarecuador
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Importar 9 habilidades por estudiante - Tutoría/Cívica
// @author       Tú
// @match        https://academico.educarecuador.gob.ec/*
// @match        *://*.educarecuador.gob.ec/*
// @grant        none
// @run-at       document-end
// ==/UserScript==

(function() {
    'use strict';

    console.log('🚀 Script TU v1.0 - Importar 9 habilidades por estudiante');

    // ==========================================
    // VARIABLES GLOBALES
    // ==========================================
    let estudiantes = [];
    let estudianteActual = 0;
    let procesoActivo = false;
    let trimestreSeleccionado = '';
    let mapaNiveles = {
        'S': 'Siempre',
        'F': 'Frecuentemente',
        'O': 'Ocasionalmente',
        'N': 'Nada'
    };

    // ==========================================
    // 🔹 CREAR PANEL FLOTANTE
    // ==========================================
    function crearPanel() {
        if (document.getElementById('panel-tu-importador')) return;

        const panel = document.createElement('div');
        panel.id = 'panel-tu-importador';
        panel.style.cssText = 'position: fixed; top: 100px; right: 20px; z-index: 99999; background: #f8f9fa; border: 2px solid #0d6efd; border-radius: 8px; padding: 20px; min-width: 350px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);';

        panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                <h3 style="margin: 0; font-size: 16px; color: #0d6efd;">📋 Importador TU (9 habilidades)</h3>
                <button id="btnCerrarPanelTU" style="background: #dc3545; border: none; color: white; width: 28px; height: 28px; border-radius: 4px; cursor: pointer;">×</button>
            </div>
            <div style="background: #e7f3ff; border-left: 4px solid #0d6efd; padding: 12px; border-radius: 4px; margin-bottom: 15px; font-size: 13px;">
                <strong>📝 Instrucciones:</strong><br>
                1. Copie el JSON desde webprosistem.com<br>
                2. Seleccione el trimestre a migrar<br>
                3. Haga clic en "Iniciar Importación"
            </div>
            <div style="margin-bottom: 15px;">
                <label style="display: block; margin-bottom: 5px; font-weight: 600;">Trimestre:</label>
                <select id="selectTrimestreTU" style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                    <option value="TRIMESTRE 1">TRIMESTRE 1</option>
                    <option value="TRIMESTRE 2">TRIMESTRE 2</option>
                    <option value="TRIMESTRE 3">TRIMESTRE 3</option>
                </select>
            </div>
            <button id="btnIniciarTU" style="width: 100%; padding: 12px; background: #28a745; color: white; border: none; border-radius: 6px; font-weight: 600; font-size: 15px; cursor: pointer; margin-bottom: 10px;">
                ▶ INICIAR IMPORTACIÓN
            </button>
            <button id="btnDetenerTU" style="width: 100%; padding: 12px; background: #dc3545; color: white; border: none; border-radius: 6px; font-weight: 600; font-size: 15px; cursor: pointer; display: none;">
                ⏹ DETENER
            </button>
            <div id="progresoTU" style="margin-top: 15px; display: none;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 5px; font-size: 13px;">
                    <span id="textoProgresoTU">Progreso...</span>
                    <span id="porcentajeTU" style="color: #0d6efd; font-weight: 600;">0%</span>
                </div>
                <div style="width: 100%; height: 20px; background: #e9ecef; border-radius: 10px; overflow: hidden;">
                    <div id="barraProgresoTU" style="width: 0%; height: 100%; background: linear-gradient(90deg, #28a745 0%, #20c997 100%); transition: width 0.3s;"></div>
                </div>
            </div>
            <div id="estadoTU" style="margin-top: 15px; padding: 10px; border-radius: 4px; font-size: 13px; text-align: center; display: none;"></div>
        `;

        document.body.appendChild(panel);

        document.getElementById('btnCerrarPanelTU').onclick = () => panel.remove();
        document.getElementById('btnIniciarTU').onclick = iniciarImportacionTU;
        document.getElementById('btnDetenerTU').onclick = () => {
            procesoActivo = false;
            actualizarEstadoTU('⏹ Proceso detenido', 'warning');
        };
    }

    // ==========================================
    // 🔹 ACTUALIZAR ESTADO
    // ==========================================
    function actualizarEstadoTU(mensaje, tipo = 'info') {
        const estado = document.getElementById('estadoTU');
        if (!estado) return;
        estado.style.display = 'block';
        estado.textContent = mensaje;
        const colores = {
            'info': { bg: '#e7f3ff', border: '#0d6efd', color: '#084298' },
            'success': { bg: '#d1e7dd', border: '#28a745', color: '#0f5132' },
            'error': { bg: '#f8d7da', border: '#dc3545', color: '#842029' },
            'warning': { bg: '#fff3cd', border: '#ffc107', color: '#664d03' }
        };
        const c = colores[tipo] || colores['info'];
        estado.style.background = c.bg;
        estado.style.border = `1px solid ${c.border}`;
        estado.style.color = c.color;
    }

    function actualizarBarraProgresoTU(actual, total) {
        const progreso = document.getElementById('progresoTU');
        const barra = document.getElementById('barraProgresoTU');
        const texto = document.getElementById('textoProgresoTU');
        const porcentaje = document.getElementById('porcentajeTU');
        if (!progreso || !barra) return;
        progreso.style.display = 'block';
        const pct = Math.round((actual / total) * 100);
        barra.style.width = pct + '%';
        texto.textContent = `Estudiante ${actual} de ${total}`;
        porcentaje.textContent = pct + '%';
    }

    // ==========================================
    // 🔹 LEER JSON DEL PORTAPAPELES
    // ==========================================
    async function leerJSON() {
        let texto = '';
        try {
            if (navigator.clipboard?.readText) {
                texto = await navigator.clipboard.readText();
            }
        } catch (e) {
            console.log('⚠️ No se pudo leer portapapeles');
        }

        if (!texto || texto.trim() === '') {
            texto = window.prompt('Pega aquí el JSON copiado (Ctrl+V) y pulsa Aceptar:');
        }

        if (!texto || texto.trim() === '') {
            alert('❌ No se encontró JSON en el portapapeles');
            return null;
        }

        try {
            let datos = JSON.parse(texto);
            // Si es objeto suelto, convertir a array
            if (!Array.isArray(datos)) {
                datos = [datos];
            }
            return datos;
        } catch (e) {
            alert('❌ Error al parsear JSON: ' + e.message);
            return null;
        }
    }

    // ==========================================
    // 🔹 INICIAR IMPORTACIÓN
    // ==========================================
    async function iniciarImportacionTU() {
        if (procesoActivo) return;

        const datos = await leerJSON();
        if (!datos || datos.length === 0) return;

        // Validar estructura
        if (!datos[0].cedula) {
            alert('❌ El JSON no tiene campo "cedula"');
            return;
        }
        if (!datos[0].habilidades || !Array.isArray(datos[0].habilidades)) {
            alert('❌ El JSON no tiene campo "habilidades" (array)');
            return;
        }

        estudiantes = datos;
        estudianteActual = 0;
        procesoActivo = true;
        trimestreSeleccionado = document.getElementById('selectTrimestreTU').value;

        document.getElementById('btnIniciarTU').style.display = 'none';
        document.getElementById('btnDetenerTU').style.display = 'block';
        actualizarBarraProgresoTU(0, estudiantes.length);
        actualizarEstadoTU('🔄 Iniciando importación...', 'info');

        await procesarSiguienteEstudiante();
    }

    // ==========================================
    // 🔹 PROCESAR SIGUIENTE ESTUDIANTE
    // ==========================================
    async function procesarSiguienteEstudiante() {
        if (!procesoActivo) return;

        if (estudianteActual >= estudiantes.length) {
            actualizarEstadoTU(`✅ Completado: ${estudiantes.length} estudiantes`, 'success');
            document.getElementById('btnIniciarTU').style.display = 'block';
            document.getElementById('btnDetenerTU').style.display = 'none';
            procesoActivo = false;
            return;
        }

        const estudiante = estudiantes[estudianteActual];
        actualizarEstadoTU(`📝 Procesando: ${estudiante.nombre}`, 'info');

        // Paso 1: Buscar y hacer clic en "Seleccionar" para este estudiante
        const btnSeleccionar = await buscarBotonSeleccionar(estudiante.cedula);
        if (!btnSeleccionar) {
            console.error('❌ No se encontró botón Seleccionar para:', estudiante.cedula);
            actualizarEstadoTU(`❌ No encontrado: ${estudiante.cedula}`, 'error');
            estudianteActual++;
            actualizarBarraProgresoTU(estudianteActual, estudiantes.length);
            await esperar(500);
            await procesarSiguienteEstudiante();
            return;
        }

        btnSeleccionar.click();
        actualizarEstadoTU(`⏳ Esperando carga de pantalla...`, 'info');
        await esperar(3000);

        // Paso 2: Seleccionar trimestre
        await seleccionarTrimestre(trimestreSeleccionado);
        await esperar(1000);

        // Paso 3: Llenar 9 habilidades
        const exito = await llenarHabilidades(estudiante);

        if (exito) {
            // Paso 4: Guardar
            await guardarCalificacion();
            await esperar(2000);

            // Paso 5: Volver a la lista
            await volverALista();
            await esperar(2000);

            estudianteActual++;
            actualizarBarraProgresoTU(estudianteActual, estudiantes.length);
            actualizarEstadoTU(`✅ ${estudiante.nombre} completado`, 'success');
        } else {
            actualizarEstadoTU(`❌ Error al llenar habilidades de ${estudiante.nombre}`, 'error');
        }

        await esperar(1000);
        await procesarSiguienteEstudiante();
    }

    // ==========================================
    // 🔹 BUSCAR BOTÓN SELECCIONAR POR CÉDULA
    // ==========================================
    async function buscarBotonSeleccionar(cedula) {
        // Buscar en la tabla de estudiantes
        const filas = document.querySelectorAll('table tbody tr');
        for (const fila of filas) {
            const celdas = fila.querySelectorAll('td');
            for (const celda of celdas) {
                if (celda.textContent.trim().includes(cedula)) {
                    // Encontrar botón "Seleccionar" en esta fila
                    const btn = fila.querySelector('button');
                    if (btn && btn.textContent.includes('Seleccionar')) {
                        return btn;
                    }
                }
            }
        }
        return null;
    }

    // ==========================================
    // 🔹 SELECCIONAR TRIMESTRE
    // ==========================================
    async function seleccionarTrimestre(trimestre) {
        const select = document.querySelector('select');
        if (!select) {
            console.warn('⚠️ No se encontró select de trimestre');
            return;
        }

        const opcion = Array.from(select.options).find(op =>
            op.textContent.toUpperCase().includes(trimestre.replace('TRIMESTRE ', 'TRIMESTRE '))
        );

        if (opcion) {
            select.value = opcion.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
            console.log('✅ Trimestre seleccionado:', trimestre);
        } else {
            console.warn('⚠️ Opción de trimestre no encontrada:', trimestre);
        }
    }

    // ==========================================
    // 🔹 LLENAR 9 HABILIDADES
    // ==========================================
    async function llenarHabilidades(estudiante) {
        const selects = document.querySelectorAll('select');
        if (selects.length < 9) {
            console.error('❌ No se encontraron 9 selects (encontrados:', selects.length, ')');
            return false;
        }

        let llenadas = 0;

        for (let i = 0; i < estudiante.habilidades.length && i < selects.length; i++) {
            const hab = estudiante.habilidades[i];
            const select = selects[i];
            const nivelTexto = mapaNiveles[hab.nivel_codigo] || hab.nivel_etiqueta;

            if (!nivelTexto) {
                console.log('⚪', hab.nombre, '- nivel vacío');
                continue;
            }

            const opcion = Array.from(select.options).find(op =>
                op.value.toUpperCase().trim() === nivelTexto.toUpperCase() ||
                op.textContent.toUpperCase().trim() === nivelTexto.toUpperCase()
            );

            if (opcion) {
                select.value = opcion.value;
                select.dispatchEvent(new Event('change', { bubbles: true }));
                llenadas++;
                await esperar(100);
            } else {
                console.warn('⚠️ Opción no encontrada:', nivelTexto, 'para', hab.nombre);
            }
        }

        console.log('✅ Habilidades llenadas:', llenadas, '/', estudiante.habilidades.length);
        return llenadas > 0;
    }

    // ==========================================
    // 🔹 GUARDAR CALIFICACIÓN
    // ==========================================
    async function guardarCalificacion() {
        const btnGuardar = Array.from(document.querySelectorAll('button')).find(btn =>
            btn.textContent.includes('Guardar')
        );

        if (btnGuardar) {
            btnGuardar.click();
            console.log('✅ Clic en Guardar');
            await esperar(2000);

            // Confirmar SweetAlert si aparece
            const btnConfirmar = document.querySelector('.swal2-confirm');
            if (btnConfirmar) {
                btnConfirmar.click();
                console.log('✅ SweetAlert confirmado');
                await esperar(1000);
            }
        } else {
            console.warn('⚠️ Botón Guardar no encontrado');
        }
    }

    // ==========================================
    // 🔹 VOLVER A LA LISTA
    // ==========================================
    async function volverALista() {
        // Buscar botón "Anterior" o similar para volver
        const btnAnterior = Array.from(document.querySelectorAll('button')).find(btn =>
            btn.textContent.includes('Anterior') || btn.textContent.includes('Volver')
        );

        if (btnAnterior) {
            btnAnterior.click();
            console.log('✅ Volviendo a la lista');
        } else {
            // Intentar con history.back()
            window.history.back();
            console.log('✅ Usando history.back()');
        }
    }

    // ==========================================
    // 🔹 ESPERAR
    // ==========================================
    function esperar(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // ==========================================
    // 🔹 INICIALIZAR
    // ==========================================
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(crearPanel, 2000);
        });
    } else {
        setTimeout(crearPanel, 2000);
    }

})();
