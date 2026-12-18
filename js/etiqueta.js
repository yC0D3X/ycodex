// --- QR DO SERIAL: aparece na ficha (tela) e, se ligado, na etiqueta da Brother P900W (fita TZe) ---
// Entra entre a ficha e a trava: carregar DEPOIS do ficha.js (que cria o fxPrint) e ANTES do gate.js
// (que trava o fxPrint). Com a etiqueta ligada, o botão de imprimir pergunta: ficha completa ou etiqueta.
(function () {
    var ETIQUETA_ATIVA = false;     // true = volta a opção de imprimir a etiqueta QR
    var FITAS = [12, 18, 24, 36];   // larguras de fita oferecidas, em mm
    var FITA_PADRAO = 12;
    // comprimento fixo por fita (mm), igual ao Length do driver da Brother; sem valor = acompanha o serial
    var COMP_FIXO = { 12: 40 };
    var FEED = 1;                   // margem (Feed) do driver, em mm
    var STORE_FITA = 'etiqueta-fita-v2';

    var printFicha = window.fxPrint;
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    function serial() {
        var v = document.getElementById('fx-serial').value.trim();
        return /^n\/?a$/i.test(v) ? '' : v;
    }

    // QR em SVG (nítido em qualquer resolução), já com a margem branca de 4 módulos que o leitor precisa
    function qrSvg(texto) {
        qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
        var qr = qrcode(0, 'M');
        qr.addData(texto);
        qr.make();
        var n = qr.getModuleCount(), d = '';
        for (var r = 0; r < n; r++)
            for (var c = 0; c < n; c++)
                if (qr.isDark(r, c)) d += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z';
        return '<svg viewBox="0 0 ' + (n + 8) + ' ' + (n + 8) + '" shape-rendering="crispEdges"><path d="' + d + '"/></svg>';
    }

    // a altura da etiqueta é a largura da fita. Comprimento fixo: a letra cresce ou encolhe para caber;
    // sem comprimento fixo: a etiqueta acompanha o tamanho do serial
    function medidas(texto, fita) {
        var ctx = document.createElement('canvas').getContext('2d');
        ctx.font = 'bold 100px Arial, Helvetica, sans-serif';
        var larg = ctx.measureText(texto).width / 100; // largura do texto para letra de 1 mm
        var comp = COMP_FIXO[fita];
        if (comp) return { fonte: Math.min(fita * 0.36, (comp - fita - FEED - 1) / larg), comp: comp };
        var fonte = fita * 0.2;
        return { fonte: fonte, comp: Math.ceil(fita + larg * fonte + fita * 0.15 + 1) };
    }

    function printEtiqueta() {
        var s = serial();
        var svg = qrSvg(s), tam = {};
        FITAS.forEach(function (f) { tam[f] = medidas(s, f); });
        var salva = FITA_PADRAO;
        try { salva = +localStorage.getItem(STORE_FITA) || FITA_PADRAO; } catch (e) {}
        if (FITAS.indexOf(salva) < 0) salva = FITA_PADRAO;

        var doc = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Etiqueta — ' + esc(s) + '</title>' +
'<style id="pg"></style><style>' +
'* { box-sizing: border-box; } html, body { margin: 0; }' +
'body { background: #6b6b6b; color: #000; font-family: Arial, Helvetica, sans-serif; padding: 96px 16px 32px; }' +
'.bar { position: fixed; top: 0; left: 0; right: 0; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: center; padding: 10px; background: #111; color: #fff; font-size: 13px; }' +
'.bar button { font: inherit; background: none; color: #fff; border: 1px solid #555; border-radius: 6px; padding: 6px 14px; cursor: pointer; }' +
'.bar button.on { background: #fff; color: #000; border-color: #fff; font-weight: bold; }' +
'.bar #go { margin-left: 12px; background: #2f81f7; border-color: #2f81f7; font-weight: bold; }' +
'.tip { text-align: center; color: #fff; font-size: 13px; margin: 18px 0 0; }' +
'.et { background: #fff; margin: 0 auto; width: var(--comp); height: var(--fita); display: flex; align-items: center; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,.45); }' +
'.et svg { flex: none; width: var(--fita); height: var(--fita); display: block; }' +
'.et div { white-space: nowrap; font-weight: bold; font-size: var(--fonte); line-height: 1.2; }' +
'.et small { display: block; font-size: .6em; }' +
'@media print { body { background: #fff; padding: 0; } .bar, .tip { display: none; } .et { margin: 0; box-shadow: none; height: calc(var(--fita) - .1mm); } * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }' +
'</style></head><body>' +
'<div class="bar"><span>Fita:</span>' + FITAS.map(function (f) { return '<button data-f="' + f + '">' + f + ' mm</button>'; }).join('') + '<button id="go">Imprimir etiqueta</button></div>' +
'<div class="et">' + svg + '<div><small>S/N</small>' + esc(s) + '</div></div>' +
'<p class="tip">Na janela de impressão, escolha a Brother PT-P900W e o papel <b id="papel"></b>. Escala 100%, sem margens.</p>' +
'<script>' +
'var T = ' + JSON.stringify(tam) + ';' +
'function setF(f) {' +
'  var t = T[f], st = document.documentElement.style;' +
'  st.setProperty("--fita", f + "mm"); st.setProperty("--comp", t.comp + "mm"); st.setProperty("--fonte", t.fonte + "mm");' +
'  document.getElementById("pg").textContent = "@page { size: " + t.comp + "mm " + f + "mm; margin: 0; }";' +
'  document.getElementById("papel").textContent = f + " mm, Length " + t.comp + " mm, Feed 1 mm";' +
'  document.querySelectorAll("[data-f]").forEach(function (b) { b.classList.toggle("on", +b.dataset.f === +f); });' +
'  try { localStorage.setItem("' + STORE_FITA + '", f); } catch (e) {}' +
'}' +
'document.querySelectorAll("[data-f]").forEach(function (b) { b.onclick = function () { setF(b.dataset.f); }; });' +
'document.getElementById("go").onclick = function () { window.print(); };' +
'setF(' + salva + ');' +
'<\/script></body></html>';

        var w = window.open('', '_blank');
        if (!w) { alert('O navegador bloqueou a nova página. Permita pop-ups para este site e tente de novo.'); return; }
        w.document.open();
        w.document.write(doc);
        w.document.close();
        w.focus();
    }

    // ---------- QR na tela: ao lado dos campos de Identificação, para ler sem imprimir ----------
    (function () {
        var titulo = document.querySelector('#fx-sheet .fx-section');
        var bloco = document.createElement('div'), campos = document.createElement('div'), lado = document.createElement('div');
        bloco.className = 'fx-ident';
        campos.className = 'fx-ident-campos';
        lado.className = 'fx-ident-qr';
        lado.hidden = true;
        lado.setAttribute('role', 'img');
        while (titulo.nextElementSibling && titulo.nextElementSibling.classList.contains('fx-row')) campos.appendChild(titulo.nextElementSibling);
        bloco.appendChild(campos);
        bloco.appendChild(lado);
        titulo.after(bloco);

        var atual = '';
        function sync() {
            var s = serial();
            if (s === atual) return;
            atual = s;
            try { lado.innerHTML = s ? qrSvg(s) : ''; } catch (e) { lado.innerHTML = ''; } // texto grande demais para um QR
            lado.hidden = !lado.innerHTML;
            lado.setAttribute('aria-label', 'QR code do número de série ' + s);
        }
        document.getElementById('fx-serial').addEventListener('input', sync);
        // comando do terminal, nova ficha e outra aba redesenham a ficha sem evento de digitação
        new MutationObserver(sync).observe(document.getElementById('fx-status'), { childList: true });
        sync();
    })();

    // ---------- escolha: ficha completa ou só a etiqueta ----------
    var dlg = null;
    function criarDialogo() {
        var d = document.createElement('dialog');
        d.className = 'fx-pass fx-escolha';
        d.setAttribute('aria-labelledby', 'fx-esc-t');
        d.innerHTML = '<p class="fx-esc-t" id="fx-esc-t">O que você quer imprimir?</p>' +
            '<button type="button" class="fx-esc-op" data-op="ficha"><b>Ficha completa</b><span>Folha A4</span></button>' +
            '<button type="button" class="fx-esc-op" data-op="qr"><b>Etiqueta QR</b><span></span></button>' +
            '<div class="fx-pass-btns"><button type="button" class="fx-btn ghost" data-op="">Cancelar</button></div>';
        document.body.appendChild(d);
        // teclas e cliques daqui não podem contar no teste de teclado e mouse
        ['keydown', 'keyup', 'mousedown', 'mouseup'].forEach(function (ev) { d.addEventListener(ev, function (e) { e.stopPropagation(); }); });
        d.addEventListener('click', function (e) {
            var b = e.target.closest('[data-op]');
            if (!b) return;
            d.close();
            if (b.dataset.op === 'ficha') printFicha();
            else if (b.dataset.op === 'qr') printEtiqueta();
        });
        return d;
    }
    if (ETIQUETA_ATIVA) window.fxPrint = function () {
        if (!dlg) dlg = criarDialogo();
        var s = serial(), op = dlg.querySelector('[data-op="qr"]');
        op.disabled = !s;
        op.querySelector('span').textContent = s ? 'Brother P900W · S/N ' + s : 'Preencha o campo Serial da ficha para usar';
        if (!dlg.open) dlg.showModal();
    };
})();
