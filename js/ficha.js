// --- FICHA TÉCNICA ---
// O comando roda no terminal da máquina, coleta as informações e abre este site com os dados
// no próprio link (#ficha=...). Nada passa por servidor. Aqui os dados viram a ficha.
(function () {
    const STORE = 'ficha-v1', STORE_TEC = 'ficha-tecnico';

    // Layout da ficha (igual à folha em papel). Para mudar um campo, mexa só aqui.
    //   ['id', 'Rótulo', 'short' | 'date'] -> campo de texto (short = mais estreito)
    //   {cb: [['id', 'Rótulo', 'código'], ...]} -> grupo de checkboxes
    const LAYOUT = [
        'Identificação',
        [['tecnico', 'Técnico'], ['data', 'Data', 'date']],
        [['estetica', 'Estética']],
        [['marca', 'Marca'], ['modelo', 'Modelo']],
        [['serial', 'Serial'], ['asset', 'Asset tag']],
        [['so', 'Sistema']],
        'Especificação Técnica',
        [['proc', 'Proc'], ['ghz', 'Ghz', 'short'], ['geracao', 'G°', 'short']],
        [['memoria', 'Memória']],
        [['hd', 'HD'], { cb: [['msata', 'Msata'], ['ssd', 'SSD'], ['hdd', 'HD'], ['m2', 'M2']] }],
        [['teclado', 'Teclado']],
        [['video', 'Placa de Vídeo']],
        [['tela', 'Tela']],
        [['usb', 'USB'], ['typec', 'Type C'], ['webcam', 'Webcam']],
        [{ cb: [['biometria', 'Biometria']] }],
        [['leitor', 'Leitor']],
        [['rede', 'Rede/Wi-Fi']],
        [['audio', 'Áudio / Microfone']],
        [['bateria', 'Bateria'], ['fonte', 'Fonte']],
        [['touchpad', 'Touchpad'], { cb: [['trackpoint', 'Trackpoint']] }],
        [{ cb: [['bluetooth', 'Bluetooth']] }],
        [{ cb: [['vga', 'VGA'], ['hdmi', 'HDMI'], ['dp', 'DP'], ['nfc', 'NFC']] }],
        [['quebrado', 'Quebrado']],
        'Destino',
        [{ cb: [['triagem', 'Triagem Armazém', '10'], ['reparo', 'Reparo Armazém', '05'], ['desmonte', 'Desmonte Armazém', '15'], ['estoque', 'Estoque Armazém', '01']] }],
    ];
    const DEFAULTS = { quebrado: 'N/A' };
    const AUTO_X = ['usb', 'typec'];
    const NA_EXCLUDE = ['tecnico', 'data', 'asset'];

    const sheet = document.getElementById('fx-sheet');
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    // ---------- monta o formulário ----------
    let html = '';
    for (const row of LAYOUT) {
        if (typeof row === 'string') { html += `<div class="fx-section">${esc(row)}</div>`; continue; }
        html += '<div class="fx-row">';
        for (const f of row) {
            if (f.cb) {
                html += '<div class="fx-checks">' + f.cb.map(([id, label, code]) =>
                    `<label class="fx-cb"><input type="checkbox" id="fx-${id}" data-k="${id}"><span class="box"></span><span class="lbl">${esc(label)}</span>${code ? `<span class="code">(${code})</span>` : ''}</label>`
                ).join('') + '</div>';
            } else {
                const [id, label, kind] = f;
                html += `<div class="fx-field${kind === 'short' ? ' short' : ''}"><label for="fx-${id}">${esc(label)}:</label>` +
                        `<input id="fx-${id}" data-k="${id}" type="${kind === 'date' ? 'date' : 'text'}" spellcheck="false"></div>`;
            }
        }
        html += '</div>';
    }
    sheet.innerHTML = html;
    const inputs = Array.from(sheet.querySelectorAll('[data-k]'));
    const byId = (k) => document.getElementById('fx-' + k);

    AUTO_X.forEach((k) => {
        const el = byId(k);
        if (!el) return;
        el.addEventListener('blur', () => {
            const v = el.value.trim();
            if (/^\d+$/.test(v)) { el.value = v + 'x'; el.dispatchEvent(new Event('input', { bubbles: true })); }
        });
    });

    // Fonte: auto-append " W" ao sair do campo com valor numérico
    (function () {
        const el = byId('fonte');
        if (!el) return;
        el.addEventListener('blur', () => {
            const v = el.value.trim();
            if (/^\d+$/.test(v)) { el.value = v + ' W'; el.dispatchEvent(new Event('input', { bubbles: true })); }
        });
    })();

    // ---------- comando conforme o sistema ----------
    function detectOS() {
        const p = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent || '').toLowerCase();
        return /win/.test(p) ? 'win' : 'unix';
    }
    // Comando curto: o arquivo f.html do site (ycodex.xyz/f) serve para os dois terminais,
    // baixa o script certo do GitHub e abre a ficha em https://ycodex.xyz/
    const CMDS = { win: 'irm ycodex.xyz/f | iex', unix: 'curl -sL ycodex.xyz/f | sh' };
    window.fxSetOS = function (os) {
        document.getElementById('fx-cmd').textContent = CMDS[os];
        document.getElementById('fx-cmd-tag').textContent = os === 'win' ? 'WINDOWS' : 'MAC / LINUX';
        document.getElementById('fx-cmd-meta').innerHTML = '<span class="dot">●</span>' + (os === 'win' ? 'PowerShell' : 'Terminal');
        document.querySelectorAll('.fx-os button').forEach((b) => b.classList.toggle('on', b.dataset.os === os));
    };
    fxSetOS(detectOS());

    // ---------- dados da máquina -> textos da ficha ----------
    // O Windows PowerShell 5.1 às vezes manda listas como {} (vazia) ou {"value":[...],"Count":n}
    // em vez de [...]: normaliza tudo para array, senão {} vira "Sim" / "[object Object]" na ficha
    const arr = (x) => {
        if (x == null || x === '') return [];
        if (Array.isArray(x)) return x;
        if (typeof x === 'object') return 'value' in x ? arr(x.value) : Object.keys(x).length ? [x] : [];
        return [x];
    };
    const uniq = (a) => a.filter((v, i) => v && a.indexOf(v) === i);
    const BRANDS = [[/lenovo/i, 'Lenovo'], [/hewlett|^hp\b/i, 'HP'], [/dell/i, 'Dell'], [/apple/i, 'Apple'], [/asus/i, 'ASUS'],
                    [/acer/i, 'Acer'], [/samsung/i, 'Samsung'], [/microsoft/i, 'Microsoft'], [/positivo/i, 'Positivo'],
                    [/toshiba|dynabook/i, 'Toshiba'], [/fujitsu/i, 'Fujitsu'], [/micro-star|^msi\b/i, 'MSI'], [/^lg/i, 'LG'], [/vaio|sony/i, 'VAIO']];
    const brandName = (b) => { for (const [rx, n] of BRANDS) if (rx.test(b || '')) return n; return b || ''; };
    // valores "vazios" que os fabricantes gravam no lugar do serial / asset tag
    const PLACEHOLDER = /^(\s*|0+|none|n\/?a|default string|system serial number|to be filled.*|not (specified|available|applicable)|no asset.*|asset-?\d*|chassis serial number|\.+)$/i;
    const real = (v) => (v && !PLACEHOLDER.test(String(v).trim()) ? String(v).trim() : '');

    function cpuClean(n) {
        return (n || '').replace(/\((R|TM|C)\)/gi, '').replace(/\bCPU\b/gi, '').replace(/@.*$/, '').replace(/\b\d+(st|nd|rd|th) Gen\b/i, '')
            .replace(/\s+with\s+.*(Graphics|Gfx).*$/i, '').replace(/\s+\d+-Core Processor$/i, '').replace(/\s+/g, ' ').trim();
    }
    // geração do processador a partir do nome
    function cpuGen(n) {
        n = n || '';
        let m;
        if ((m = n.match(/Ultra\s*[579]\s*(\d)\d{2}/i))) return 'Ultra S' + m[1];          // Core Ultra 7 155H -> Série 1
        if ((m = n.match(/\bi[3579]-(\d{3,5})([A-Z]*)/i))) {
            const d = m[1], suf = m[2] || '';
            if (d.length === 5) return d.slice(0, 2) + 'ª';                                // i7-10510U, i5-12450H
            if (d.length === 3) return '1ª';                                               // i5-520M
            if (d[0] === '1' && (/^[GN]/i.test(suf) || /^1[0-4]/.test(d))) return d.slice(0, 2) + 'ª';  // i5-1135G7, i5-1235U
            return d[0] + 'ª';                                                             // i5-8350U
        }
        if (/\bi[3579]\s+(?:CPU\s+)?[MUQ]?\s*\d{3}\b/i.test(n)) return '1ª';              // i5 CPU M 520 (formato antigo)
        if ((m = n.match(/Ryzen\s+(?:AI\s+)?[3579]\s+(?:PRO\s+)?(\d)\d{3}/i))) return 'Série ' + m[1] + '000';
        if ((m = n.match(/Apple\s+(M\d+)/i))) return m[1];
        return '';
    }
    function ghzOf(cpu) {
        const m = (cpu.name || '').match(/@\s*([\d.]+)\s*GHz/i);
        if (m) return m[1];
        return cpu.mhz ? String(+(cpu.mhz / 1000).toFixed(2)) : '';
    }
    // 1024 GB -> "1 TB", 512 -> "512 GB"
    const gbLabel = (gb) => (!gb ? '' : gb >= 900 ? String(+(gb / 1000).toFixed(gb % 1000 < 60 || gb % 1024 < 60 ? 0 : 1)) + ' TB' : Math.round(gb) + ' GB');
    // tamanho medido (EDID) -> tamanho comercial mais próximo
    const SIZES = [10.1, 11.6, 12, 12.3, 12.5, 13, 13.3, 13.4, 13.5, 13.6, 14, 14.2, 14.5, 15, 15.3, 15.4, 15.6, 16, 16.2, 17, 17.3, 18];
    // Banco de Macs (identificador -> polegadas e nome comercial), lido do arquivo separado macs.json.
    // pol null = vendido em dois tamanhos (vale a medida do script); 0 = sem tela embutida.
    // Se não carregar (sem internet, arquivo aberto direto do disco), a ficha usa o que o script mediu.
    let MACS = {};
    // Instante real, tirado do cabeçalho HTTP "Date" da resposta do servidor (mesmo site, então o
    // cabeçalho é legível): não depende do relógio da máquina, que pode estar errado. Fica em ms (UTC).
    // O fuso usado para exibir é o do próprio navegador de quem abre (não um país fixo), que costuma
    // estar certo mesmo quando a hora do relógio está errada — assim serve para qualquer lugar.
    // Sem rede (arquivo aberto direto do disco) continua null e a ficha usa o relógio local.
    let SERVER_NOW = null;
    const macsReady = Promise.race([
        fetch('macs.json', { cache: 'no-cache' }).then((r) => {
            const h = r.headers.get('date'); const t = h ? Date.parse(h) : NaN;
            if (!isNaN(t)) SERVER_NOW = t;
            return r.ok ? r.json() : {};
        })
            .then((db) => { for (const k in db) if (k[0] !== '_') MACS[k] = [db[k].pol, db[k].nome]; })
            .catch(() => {}),
        new Promise((r) => setTimeout(r, 2500))
    ]);
    // "agora" em ms: a hora do servidor quando houver, senão o relógio da máquina
    const nowMs = () => (SERVER_NOW != null ? SERVER_NOW : Date.now());
    // data de hoje no formato ISO AAAA-MM-DD do campo Data, no fuso de quem abre o site (sem país fixo)
    const dateISO = (ms) => new Intl.DateTimeFormat('en-CA',
        { year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms == null ? nowMs() : ms);
    // Estado da bateria no estilo Dell, pela % da capacidade original que ainda resta.
    // Ajuste os limites aqui se quiser: [% mínima, nome]
    const BATT_STATES = [[80, 'Excellent'], [60, 'Good'], [40, 'Fair'], [0, 'Poor']];
    const batState = (h) => (BATT_STATES.find(([min]) => h >= min) || [0, 'Poor'])[1];
    // Condição da bateria da Apple (o macOS pode responder em inglês ou em português)
    const COND = [[/^normal$/i, 'Normal'], [/service recommended|manuten..o recomendada/i, 'Manutenção recomendada'],
                  [/replace soon|substituir em breve/i, 'Substituir em breve'], [/replace now|substituir agora/i, 'Substituir agora'],
                  [/service battery|fazer manuten..o/i, 'Manutenção da bateria'], [/check battery|verificar bateria/i, 'Verificar bateria']];
    const batCondition = (c) => { if (!c) return ''; for (const [rx, t] of COND) if (rx.test(c)) return t; return c; };
    function inchLabel(x) {
        if (!x) return '';
        let best = x, d = 0.31;
        for (const s of SIZES) if (Math.abs(s - x) < d) { d = Math.abs(s - x); best = s; }
        return String(+best.toFixed(1)).replace('.', ',') + '"';
    }
    const KBD = {
        '00000416': 'ABNT (PT-BR)', '00010416': 'ABNT2 (PT-BR)', '00000409': 'US', '00020409': 'US Internacional', '00010409': 'US Dvorak',
        '00000816': 'PT (Portugal)', '0000080a': 'Latino-americano', '0000040a': 'Espanhol', '00000809': 'UK',
        'br': 'ABNT2 (PT-BR)', 'br abnt2': 'ABNT2 (PT-BR)', 'us': 'US', 'us intl': 'US Internacional', 'us altgr-intl': 'US Internacional',
        'pt': 'PT (Portugal)', 'latam': 'Latino-americano',
        'brazilian': 'ABNT2 (PT-BR)', 'brazilian - pro': 'ABNT2 (PT-BR)', 'brazilian abnt2': 'ABNT2 (PT-BR)', 'u.s.': 'US', 'abc': 'US (ABC)',
        'u.s. international - pc': 'US Internacional', 'abc - extended': 'US Internacional'
    };
    const kbdName = (k) => (k ? KBD[String(k).toLowerCase().trim()] || k : '');

    function toSheet(d) {
        const v = {}, c = {};
        const cpu = d.cpu || {}, ram = d.ram || {}, mods = arr(ram.modules), disks = arr(d.disks), gpus = arr(d.gpus);
        const scr = d.screen || {}, bat = d.battery || {};
        // data real (hora do servidor, fuso do navegador de quem abre), não a data do relógio da máquina
        v.data = dateISO();
        v.marca = brandName(d.brand);
        let fam = real(d.family);
        const mod = real(d.model);
        if (d.platform === 'mac' && !/\s/.test(fam)) fam = '';   // Mac Intel: ali vinha só o identificador (MacBookPro16,1)
        const mac = d.platform === 'mac' && Object.hasOwn(MACS, d.sku || '') ? MACS[d.sku] : null;
        let nome = '';   // texto do "Dados coletados em ... — Apple ...": o nome completo, como sempre foi
        if (d.platform === 'mac') {
            const full = (mac && mac[1]) || fam || mod.replace(/\s*\(A\d{4}\)/, '');
            nome = full + (d.sku ? ` (${d.sku})` : '');
            // numero do modelo (A2141...): o script do Mac manda junto do nome, ex.: "MacBook Pro (A2141)".
            // Com ele, o campo Modelo fica "MacBook Pro A2141 (2019)": linha (MacBook Pro / MacBook Air...) + numero A
            // + ano tirado do nome comercial; sem ele, o nome completo.
            const anum = (mod.match(/\bA\d{4}\b/) || [])[0] || '';
            const ano = (full.match(/\b(19|20)\d{2}\b/) || [])[0] || '';
            const linha = mod.replace(/\s*\(A\d{4}\)/, '').trim();
            v.modelo = anum ? [linha, anum, ano ? `(${ano})` : ''].filter(Boolean).join(' ') : nome;
        }
        else if (fam && /lenovo/i.test(d.brand || '') && fam.toLowerCase() !== mod.toLowerCase()) v.modelo = `${fam} (${mod})`;
        else v.modelo = mod || fam;
        v.serial = real(d.serial);
        v.asset = real(d.asset);
        v.so = d.os || '';
        v.proc = cpuClean(cpu.name);
        v.ghz = ghzOf(cpu);
        v.geracao = cpuGen(cpu.name);
        // memória: soma os pentes (o total do sistema vem sem a parte reservada para vídeo)
        const sumMods = mods.reduce((a, m) => a + (+m.gb || 0), 0);
        const total = sumMods || Math.round(+ram.totalGB || 0);
        const mtype = (mods[0] && mods[0].type) || ram.type || '';
        const mspeed = (mods[0] && mods[0].speed) || ram.speed || '';
        let mem = total ? total + ' GB' : '';
        if (mtype) mem += ' ' + mtype;
        if (mspeed) mem += ' ' + mspeed + ' MHz';
        if (mods.length > 1) mem += ' (' + mods.map((m) => Math.round(m.gb) + ' GB').join(' + ') + ')';
        if (ram.slots) mem += ` · ${ram.slots} ${ram.slots > 1 ? 'slots' : 'slot'}`;
        v.memoria = mem;
        v.hd = disks.map((x) => [gbLabel(x.gb), x.type === 'Unspecified' ? '' : x.type, x.bus, x.model ? '– ' + x.model : ''].filter(Boolean).join(' ')).join('  +  ');
        // NVMe marca M2 (Windows e Mac iguais); SSD fica para o SSD SATA
        c.m2 = disks.some((x) => /nvme/i.test(x.bus || ''));
        c.ssd = disks.some((x) => x.type === 'SSD' && !/nvme/i.test(x.bus || ''));
        c.hdd = disks.some((x) => x.type === 'HDD');
        v.teclado = kbdName(d.keyboard);
        if (v.teclado && window._numpadTested) v.teclado += ' + Numérico';
        v.video = gpus.map((g) => g.name + (g.vram ? ` (${g.vram < 1 ? Math.round(g.vram * 1024) + ' MB' : g.vram + ' GB'})` : '')).join('  +  ');
        // Mac conhecido: o tamanho do banco prevalece sobre o medido; desktop (0) usa o monitor medido
        v.tela = [inchLabel((mac && mac[0]) || +scr.inches), scr.res, scr.touch ? 'Touch' : ''].filter(Boolean).join(' · ');
        const cams = arr(d.webcam);
        const camName = cams.length ? (cams.filter((n) => !/\bIR\b/i.test(n)).join(' + ') || 'Sim') : 'Não detectada';
        v.webcam = cams.length && camName !== 'Não detectada' ? camName + ' · 720P 16:9 30FPS' : camName;
        c.biometria = arr(d.bio).length > 0;
        v.leitor = uniq(arr(d.reader)).join(' + ');
        const nets = arr(d.net);
        const wifi = uniq(nets.filter((n) => n.kind === 'wifi').map((n) => n.name));
        const eth = uniq(nets.filter((n) => n.kind !== 'wifi').map((n) => n.name.replace(/\s*#\d+$/, '')));
        v.rede = [wifi.length ? 'Wi-Fi: ' + wifi.join(' + ') : 'Wi-Fi: não detectado', eth.length ? 'Ethernet: ' + eth.join(' + ') : ''].filter(Boolean).join(' · ');
        const aud = arr(d.audio);
        const main = aud.find((n) => /realtek|conexant|idt|cirrus|sound ?blaster|apple|speaker|alto-falante/i.test(n)) || aud[0] || '';
        v.audio = [main, 'Mic: ' + (arr(d.mic).length ? 'OK' : 'não detectado')].filter(Boolean).join(' · ');
        if (!bat.present) v.bateria = 'Não detectada';
        else if (d.platform === 'mac') {
            // Apple: condição informada pelo macOS + ciclos (% só quando o próprio macOS mostra)
            v.bateria = [batCondition(bat.condition), bat.cycles ? `${bat.cycles} ciclos` : '', bat.health != null ? `${bat.health}%` : ''].filter(Boolean).join(' · ');
        } else {
            // Windows / Linux: estado no estilo Dell (Excellent / Good / Fair / Poor) pela % de saúde
            v.bateria = [bat.health != null ? `${batState(bat.health)} (${bat.health}%)` : 'Presente', bat.cycles ? `${bat.cycles} ciclos` : ''].filter(Boolean).join(' · ');
        }
        v.touchpad = arr(d.touchpad).length ? 'OK' : '';
        c.trackpoint = !!d.trackpoint;
        c.bluetooth = !!d.bt;
        c.nfc = !!d.nfc;
        return { v, c, nome: nome || v.modelo };
    }

    // ---------- estado (salvo no navegador para não perder ao recarregar) ----------
    const empty = () => ({ values: {}, checks: {}, auto: [], ts: '', label: '' });
    let state = empty();
    const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || null; } catch (e) { return null; } };
    const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} };

    function render() {
        for (const el of inputs) {
            const k = el.dataset.k;
            if (k === 'tecnico') continue;
            if (el.type === 'checkbox') el.checked = !!state.checks[k];
            else el.value = state.values[k] != null ? state.values[k] : (DEFAULTS[k] || '');
            el.classList.toggle('auto', state.auto.includes(k));
        }
        try { byId('tecnico').value = localStorage.getItem(STORE_TEC) || ''; } catch (e) {}
        const st = document.getElementById('fx-status');
        if (state.ts) {
            // data/hora da coleta: hora do servidor (independe do relógio da máquina), no fuso do
            // navegador de quem abre; sem rede, cai no horário que o script gravou
            const base = SERVER_NOW != null ? SERVER_NOW : Date.parse(state.ts);
            const when = isNaN(base) ? state.ts : new Intl.DateTimeFormat('pt-BR',
                { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                .format(base).replace(', ', ' às ');
            st.innerHTML = `<span class="fx-dot"></span>Dados coletados em ${esc(when)}${state.label ? ' — ' + esc(state.label) : ''}`;
            st.classList.add('ok');
        } else {
            st.innerHTML = '<span class="fx-dot"></span>Aguardando o comando…';
            st.classList.remove('ok');
        }
        renderBat();
        if (window.updateFichaGate) window.updateFichaGate();
        if (window.updateHighlights) window.updateHighlights();
        if (window.syncNumpadFicha) window.syncNumpadFicha();
    }

    // ---------- verificação de carga da bateria (só Windows, feita pela janela do comando) ----------
    const batEl = document.getElementById('fx-bat');
    function renderBat() {
        const b = state.bat;
        batEl.hidden = !b;
        if (!b) return;
        const trail = b.from != null && b.to != null ? ` (${b.from}% → ${b.to}%)` : '';
        let txt, kind = '';
        if (b.status === 'running') {
            // mesmo início e mesmo cálculo da janela do comando: os dois contadores andam juntos
            const left = b.started == null ? 0 : Math.ceil((b.started + b.seconds * 1000 - Date.now()) / 1000);
            const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
            if (b.started == null) txt = 'Conecte o carregador: a verificação da bateria começa quando ele for conectado.';
            else if (left > 0) txt = `Verificando se a bateria sobe carga… ${mm}:${ss} — Imprimir e Enviar liberam no fim. Deixe o carregador conectado e a janela do comando aberta.`;
            else if (left > -15) txt = 'Finalizando a verificação da bateria…';
            else txt = 'Aguardando o resultado da bateria: confira se o carregador está conectado e a janela do comando aberta. Se ela foi fechada, rode o comando de novo.';
        } else if (b.status === 'ok') { txt = `✓ A bateria subiu carga${trail}.`; kind = 'ok'; }
        else if (b.status === 'full') { txt = `A carga já estava cheia${trail}: não deu para testar se ela sobe.`; }
        else if (b.status === 'fail') { txt = `⚠ A bateria não subiu carga${trail}. Verifique bateria, carregador, conector e limite de carga configurado no notebook.`; kind = 'err'; }
        else { txt = '⚠ Não foi possível ler a carga da bateria.'; kind = 'err'; }
        if (batEl.textContent !== txt) batEl.textContent = txt;
        batEl.className = 'fx-bat' + (kind ? ' ' + kind : '');
    }
    setInterval(() => { if (state.bat && state.bat.status === 'running') renderBat(); }, 200);

    // grava o resultado na ficha certa; resultado de um comando antigo é ignorado
    function batApply(r) {
        const b = state.bat;
        if (!b || !r || b.id !== r.id || b.status !== 'running') return false;
        const from = Number.isFinite(r.from) ? r.from : null, to = Number.isFinite(r.to) ? r.to : null;
        const trail = from != null && to != null ? ` (${from}% → ${to}%)` : '';
        if (!['ok', 'fail', 'full', 'unknown'].includes(r.result)) return false;
        Object.assign(b, { status: r.result, from, to });
        // subiu: o campo fica só com o estado da bateria | não subiu: o resultado substitui o campo
        if (r.result === 'fail') state.values.bateria = 'Não sobe carga.';
        else if (r.result !== 'ok') {
            const note = r.result === 'full' ? `Carga cheia, não testada${trail}` : 'Carga não verificada';
            state.values.bateria = [state.values.bateria, note].filter(Boolean).join(' · ');
        }
        save();
        return true;
    }

    // o carregador foi conectado depois do início: a contagem recomeça junto com a janela do comando
    function batSync(s) {
        const b = state.bat;
        if (!b || !s || b.id !== s.id || b.status !== 'running') return;
        b.started = Number(s.started) || null;
        save();
    }

    // usado pela trava (gate.js)
    window.fxBattery = {
        pending: () => !!(state.bat && state.bat.status === 'running'),
        needsConfirm: () => !!(state.bat && (state.bat.status === 'fail' || state.bat.status === 'unknown') && !state.bat.confirmed),
        confirm: () => { state.bat.confirmed = true; save(); }
    };
    // modo AirPrint (opção 2 do comando no Windows): a máquina já foi testada; a ficha salva fica travada
    // e só o Imprimir é liberado. Vale até chegar uma ficha nova (comando ou "Nova ficha").
    window.fxPrintOnly = () => !!state.airprint;

    function applyData(d) {
        const { v, c, nome } = toSheet(d);
        state = empty();
        state.checks = c;
        state.ts = d.ts || '';
        // "Dados coletados em ... — Apple MacBook Pro (...)": continua como antes, sem o numero A do Mac
        state.label = [v.marca, nome].filter(Boolean).join(' ');
        // Windows: o comando está verificando se a bateria sobe carga; o resultado chega depois (#bateria=)
        const bt = (d.battery || {}).test;
        if (bt && bt.id) state.bat = { id: String(bt.id), started: Number(bt.started) || null, seconds: Number(bt.seconds) || 300, status: 'running' };
        for (const k in v) if (v[k]) { state.values[k] = v[k]; if (k !== 'data') state.auto.push(k); }
        for (const k in c) if (c[k]) state.auto.push(k);
        save();
        render();
    }

    function decode(code) {
        code = String(code).trim().replace(/^.*#ficha=/, '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
        while (code.length % 4) code += '=';
        const bin = atob(code);
        const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
        return JSON.parse(new TextDecoder().decode(bytes));
    }

    // edições manuais (campos de texto e checkboxes)
    function onEdit(e) {
        const el = e.target, k = el.dataset && el.dataset.k;
        if (!k) return;
        if (k === 'tecnico') { try { localStorage.setItem(STORE_TEC, el.value); } catch (er) {} return; }
        if (el.type === 'checkbox') state.checks[k] = el.checked; else state.values[k] = el.value;
        state.auto = state.auto.filter((x) => x !== k);
        el.classList.remove('auto');
        save();
    }
    sheet.addEventListener('input', onEdit);
    sheet.addEventListener('change', (e) => { if (e.target.type === 'checkbox') onEdit(e); });

    window.fxClear = function () {
        if (!confirm('Começar uma ficha nova? Os dados atuais serão apagados (o nome do técnico continua).')) return;
        state = empty();
        save();
        render();
    };
    window.fxImportManual = function () {
        const ta = document.getElementById('fx-import-code');
        let d;
        try { d = decode(ta.value); } catch (e) { alert('Código inválido. Copie o código inteiro que o script mostrou no terminal.'); return; }
        if (d && d.batResult) {
            if (!batApply(d.batResult)) { alert('Este código de resultado não é da ficha que está aberta.'); return; }
            render(); ta.value = ''; ta.closest('details').open = false;
            return;
        }
        macsReady.then(() => { applyData(d); ta.value = ''; ta.closest('details').open = false; });
    };

    // ---------- impressão: abre a ficha numa página limpa, pronta para Ctrl+P ----------
    window.fxPrint = function () {
        const val = (k) => { const el = byId(k); if (!el) return ''; const v = el.value.trim(); return !v && !NA_EXCLUDE.includes(k) ? 'N/A' : el.value; };
        const chk = (k) => { const el = byId(k); return !!(el && el.checked); };
        // cada seção (título + linhas) vira um bloco; em paisagem a maior vai para a coluna da direita
        const secs = [];
        for (const row of LAYOUT) {
            if (typeof row === 'string') { secs.push({ html: `<h2>${esc(row)}</h2>`, rows: 0 }); continue; }
            const sec = secs[secs.length - 1];
            let h = '<div class="row">';
            for (const f of row) {
                if (f.cb) {
                    h += '<div class="checks">' + f.cb.map(([id, label, code]) =>
                        `<span class="cb"><span class="box">${chk(id) ? '✓' : ''}</span>${esc(label)}${code ? ` <small>(${code})</small>` : ''}</span>`
                    ).join('') + '</div>';
                } else {
                    const [id, label, kind] = f;
                    let v = val(id);
                    if (kind === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(v)) v = v.split('-').reverse().join('/');
                    h += `<div class="f${kind === 'short' ? ' short' : ''}"><b>${esc(label)}:</b><span class="v">${esc(v)}</span></div>`;
                }
            }
            sec.html += h + '</div>';
            sec.rows++;
        }
        const wrap = (x) => `<section>${x.html}</section>`;
        const big = secs.reduce((a, b) => (b.rows > a.rows ? b : a), secs[0]);
        const portrait = secs.map(wrap).join('');
        const landscape = `<div class="cols"><div>${secs.filter((x) => x !== big).map(wrap).join('')}</div><div>${wrap(big)}</div></div>`;
        const title = 'Ficha Técnica' + (state.label ? ' — ' + state.label : '');
        const doc = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style id="pg">@page { size: A4 portrait; margin: 12mm; }</style><style>
* { box-sizing: border-box; }
html, body { margin: 0; }
body { background: #6b6b6b; color: #000; font: 11pt/1.25 Arial, Helvetica, sans-serif; padding: 64px 16px 32px; }
.bar { position: fixed; top: 0; left: 0; right: 0; display: flex; gap: 8px; align-items: center; justify-content: center; padding: 10px; background: #111; color: #fff; font: 13px Arial, sans-serif; z-index: 2; }
.bar button { font: inherit; background: none; color: #fff; border: 1px solid #555; border-radius: 6px; padding: 6px 14px; cursor: pointer; }
.bar button.on { background: #fff; color: #000; border-color: #fff; font-weight: bold; }
.bar .tip { margin-left: 12px; opacity: .75; }
.bar .warn { color: #ffb347; font-weight: bold; margin-left: 12px; }
.bar #net { margin-left: 12px; background: #2f81f7; border-color: #2f81f7; font-weight: bold; }
.sheet { background: #fff; margin: 0 auto; padding: 12mm; width: 210mm; height: 297mm; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,.45); }
body.land .sheet { width: 297mm; height: 210mm; }
header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #000; padding-bottom: 2mm; margin-bottom: 1mm; }
header h1 { font-size: 16pt; margin: 0; letter-spacing: .5px; }
header span { font-size: 9pt; color: #444; }
h2 { font-size: 10pt; text-transform: uppercase; letter-spacing: 1px; background: #e6e6e6; border: 1px solid #000; padding: 1mm 2mm; margin: 4mm 0 1mm; }
.row { display: flex; gap: 5mm; align-items: flex-end; min-height: 8.5mm; padding-top: 1.5mm; }
body.land .row { min-height: 8mm; padding-top: 1.2mm; }
.cols { display: grid; grid-template-columns: 1fr 1.55fr; gap: 9mm; align-items: start; }
.cols > div:first-child .row, body.land .cols > div:first-child .row { flex-wrap: wrap; row-gap: 3mm; min-height: 0; padding-top: 3mm; }
.cols > div:first-child .f { flex-basis: 100%; }
.f { flex: 1; display: flex; align-items: flex-end; gap: 1.5mm; min-width: 0; }
.f.short { flex: 0 0 34mm; }
.f.short .v { white-space: nowrap; }
.f b { white-space: nowrap; }
.v { flex: 1; min-width: 0; border-bottom: 1px solid #000; min-height: 5mm; padding: 0 1mm; font-size: 10pt; overflow-wrap: anywhere; }
.checks { flex: 1; display: flex; flex-wrap: wrap; gap: 2mm 6mm; align-items: center; }
.cb { display: inline-flex; align-items: center; gap: 1.5mm; white-space: nowrap; }
.box { width: 4.2mm; height: 4.2mm; border: 1.3px solid #000; display: inline-flex; align-items: center; justify-content: center; font-size: 9pt; font-weight: bold; line-height: 1; }
small { color: #444; }
@media print {
  body { background: #fff; padding: 0; }
  .bar { display: none; }
  .sheet, body.land .sheet { width: auto; height: auto; padding: 0; box-shadow: none; overflow: visible; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
</style></head><body>
<div class="bar"><span>Folha:</span><button data-o="portrait">Retrato</button><button data-o="landscape">Paisagem</button><span class="warn" id="warn" hidden>Não cabe numa folha só</span><span class="tip">Ctrl+P para imprimir</span><button id="net" hidden title="Imprime direto na impressora da rede, sem instalar nada (a janela do comando precisa estar aberta)">Imprimir na rede</button></div>
<div class="sheet"><header><h1>Ficha Técnica</h1><span>yCODEX</span></header><div id="content"></div></div>
<script>
var L = ${JSON.stringify({ portrait, landscape }).replace(/</g, '\u003c')};
function setO(o) {
  document.getElementById('content').innerHTML = L[o];
  document.body.classList.toggle('land', o === 'landscape');
  document.getElementById('pg').textContent = '@page { size: A4 ' + o + '; margin: 12mm; }';
  document.querySelectorAll('.bar button[data-o]').forEach(function (b) { b.classList.toggle('on', b.dataset.o === o); });
  var sh = document.querySelector('.sheet');
  document.getElementById('warn').hidden = sh.scrollHeight <= sh.clientHeight + 1;
  try { localStorage.setItem('ficha-print-orient', o); } catch (e) {}
}
document.querySelectorAll('.bar button[data-o]').forEach(function (b) { b.onclick = function () { setO(b.dataset.o); }; });
// Windows sem impressora instalada: o comando da ficha (janela do PowerShell aberta) entrega a folha
// direto na impressora da rede. A folha vai no link (depois do #) para http://127.0.0.1, só esta máquina.
var net = document.getElementById('net');
net.hidden = !/Windows/.test(navigator.userAgent);
net.onclick = function () {
  var c = document.documentElement.cloneNode(true);
  c.querySelectorAll('script, .bar').forEach(function (e) { e.remove(); });
  var bin = unescape(encodeURIComponent('<!doctype html>' + c.outerHTML));
  var b64 = btoa(bin).split('+').join('-').split('/').join('_').replace(/=+$/, '');
  var land = document.body.classList.contains('land') ? 'L' : 'P';
  window.open('http://127.0.0.1:8631/imprimir#' + land + b64, '_blank');
};
var saved = 'portrait'; try { saved = localStorage.getItem('ficha-print-orient') || 'portrait'; } catch (e) {}
setO(saved === 'landscape' ? 'landscape' : 'portrait');
<\/script>
</body></html>`;
        const w = window.open('', '_blank');
        if (!w) { alert('O navegador bloqueou a nova página. Permita pop-ups para este site e tente de novo.'); return; }
        w.document.open();
        w.document.write(doc);
        w.document.close();
        w.focus();
    };

    // ---------- envio para o sistema do cliente (webhook) ----------
    // O cliente cola o endereço do sistema dele; o navegador manda a ficha inteira em JSON (POST)
    // e do lado dele ele usa os campos que quiser. O endereço fica só neste navegador.
    try { localStorage.removeItem('ficha-envio'); } catch (e) {}
    // [campo, rótulo] na ordem da ficha; o Destino vira também um campo só
    const FIELDS = [], DESTINO = [];
    {
        let sec = '';
        for (const row of LAYOUT) {
            if (typeof row === 'string') { sec = row; continue; }
            for (const f of row) for (const [id, label] of (f.cb || [f])) {
                FIELDS.push([id, label]);
                if (sec === 'Destino') DESTINO.push([id, label]);
            }
        }
        FIELDS.push(['destino', 'Destino marcado']);
    }
    function sendData() {
        const out = {};
        for (const [id] of FIELDS) {
            const el = byId(id);
            out[id] = !el ? '' : el.type === 'checkbox' ? (el.checked ? 'Sim' : 'Não') : (el.value.trim() || (NA_EXCLUDE.includes(id) ? '' : 'N/A'));
        }
        out.destino = DESTINO.filter(([id]) => byId(id).checked).map(([, label]) => label).join(', ');
        return out;
    }

    const panel = document.getElementById('fx-send');
    const urlEl = document.getElementById('fx-send-url');
    const msgEl = document.getElementById('fx-send-msg');
    const goBtn = document.getElementById('fx-send-go');
    const mkMsg = document.getElementById('mk-msg');
    const sendMsg = (t, kind) => {
        msgEl.textContent = t; msgEl.className = 'fx-send-msg' + (kind ? ' ' + kind : '');
        if (mkMsg) { mkMsg.textContent = t; mkMsg.className = 'mk-msg' + (kind ? ' ' + kind : ''); }
    };
    // tela do celular: copia o campo simples para o campo da ficha e usa o mesmo fluxo de salvar
    // olho: aberto = View (desenha), fechando = View em loop e depois EyeOff (desenha)
    window.mkToggle = function () {
        const el = document.getElementById('mk-url');
        const btn = document.getElementById('mk-eye');
        const abrir = el.type === 'password';
        el.type = abrir ? 'text' : 'password';
        clearTimeout(window.mkEyeTimer);
        btn.classList.remove('draw', 'loop');
        void btn.offsetWidth;
        if (abrir) { btn.classList.add('is-open', 'draw'); return; }
        btn.classList.add('is-open', 'loop');
        window.mkEyeTimer = setTimeout(() => { btn.classList.remove('is-open', 'loop'); void btn.offsetWidth; btn.classList.add('draw'); }, 900);
    };
    // chave: desenha ao tocar e uma vez ao abrir a tela
    (function () {
        const b = document.getElementById('mk-save');
        if (!b) return;
        const play = () => { b.classList.remove('draw'); void b.offsetWidth; b.classList.add('draw'); };
        b.addEventListener('pointerdown', play);
        setTimeout(play, 300);
    })();
    // o coelho pisca como no pré-loader
    (function () {
        const top = document.getElementById('mk-eye-top'), bot = document.getElementById('mk-eye-bot');
        if (!top || !bot || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const OPEN = '      ', SHUT = '######';
        const eye = (t, b) => { top.textContent = t; bot.textContent = b; };
        const blink = () => {
            eye(SHUT, OPEN);
            setTimeout(() => eye(SHUT, SHUT), 50);
            setTimeout(() => eye(SHUT, OPEN), 140);
            setTimeout(() => eye(OPEN, OPEN), 190);
        };
        setInterval(() => { if (!document.hidden) { blink(); if (Math.random() < .3) setTimeout(blink, 300); } }, 3500);
    })();
    window.mkSave = async function () {
        const btn = document.getElementById('mk-save');
        urlEl.value = document.getElementById('mk-url').value;
        btn.disabled = true;
        try { await window.fxSaveKey(); } finally { btn.disabled = false; }
    };

    // --- toggle mostrar/ocultar chave ---
    window.fxToggleKey = function () {
        const isPassword = urlEl.type === 'password';
        urlEl.type = isPassword ? 'text' : 'password';
        const btn = document.getElementById('fx-eye-btn');
        btn.classList.toggle('active', isPassword);
        btn.title = isPassword ? 'Ocultar' : 'Mostrar';
    };

    // --- Passkey: salvar a URL no celular e preencher em qualquer computador pelo QR ---
    // A passkey só guarda 64 bytes (user.id / "userHandle"), pouco para uma URL. Então:
    //   salvar: sorteia um código (16 bytes) e uma senha (32 bytes), criptografa a URL (AES-GCM)
    //           aqui no aparelho e guarda só o texto criptografado no cofre (Cloudflare Worker,
    //           ycodex.xyz/api/chave/<código>). A passkey leva código + senha.
    //   ler:    a passkey devolve código + senha -> busca no cofre -> descriptografa -> URL.
    // O cofre nunca vê a URL nem a senha. Sem limite de tamanho de URL.
    // Formato do userHandle: [3] + código(16) + senha(32). Versões 1 e 2 = URL curta direto no
    // userHandle (passkeys salvas antes do cofre), ainda aceitas na leitura.
    const COFRE = '/api/chave/';
    const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const isUrl = (s) => { try { new URL(s); return true; } catch (e) { return false; } };
    const aesKey = (raw, uso) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, [uso]);

    async function guardarNoCofre(url) {
        const id = crypto.getRandomValues(new Uint8Array(16));
        const senha = crypto.getRandomValues(new Uint8Array(32));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(senha, 'encrypt'), new TextEncoder().encode(url)));
        const pacote = new Uint8Array(iv.length + ct.length);
        pacote.set(iv); pacote.set(ct, iv.length);
        const res = await fetch(COFRE + b64u(id), { method: 'PUT', body: b64u(pacote), cache: 'no-store' });
        if (!res.ok) throw new Error('O cofre recusou a chave (HTTP ' + res.status + ').');
        const handle = new Uint8Array(49);
        handle[0] = 3; handle.set(id, 1); handle.set(senha, 17);
        return handle;
    }
    async function lerDoCofre(b) {
        const res = await fetch(COFRE + b64u(b.slice(1, 17)), { cache: 'no-store' });
        if (res.status === 404) throw new Error('Essa chave não existe mais no cofre. Salve de novo pelo botão de chave.');
        if (!res.ok) throw new Error('O cofre não respondeu (HTTP ' + res.status + ').');
        const pacote = unb64u((await res.text()).trim());
        const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: pacote.slice(0, 12) }, await aesKey(b.slice(17, 49), 'decrypt'), pacote.slice(12));
        return new TextDecoder().decode(pt);
    }
    async function handleToUrl(buf) {
        const b = new Uint8Array(buf || []);
        if (b[0] === 3 && b.length === 49) return lerDoCofre(b);
        if (b.length < 2 || (b[0] !== 1 && b[0] !== 2)) return '';
        let s;
        try { s = new TextDecoder('utf-8', { fatal: true }).decode(b.slice(1)); } catch (e) { return ''; }
        if (b[0] === 1) s = 'https://' + s;
        return isUrl(s) ? s : '';
    }

    window.fxSaveKey = async function () {
        if (!window.PublicKeyCredential) { sendMsg('Navegador sem suporte a chave de acesso.', 'err'); return; }
        const raw = urlEl.value.trim();
        if (!raw) { sendMsg('Cole a chave do webhook no campo primeiro.', 'err'); return; }
        if (!isUrl(raw)) { sendMsg('Endereço inválido. Cole o endereço completo, começando com https://', 'err'); return; }
        const host = new URL(raw).host;
        try {
            sendMsg('Guardando a chave criptografada…');
            const handle = await guardarNoCofre(raw);
            sendMsg('Confirme a criação da chave de acesso…');
            await navigator.credentials.create({
                publicKey: {
                    challenge: crypto.getRandomValues(new Uint8Array(32)),
                    rp: { id: location.hostname, name: 'yCODEX' },
                    user: { id: handle, name: 'webhook ' + host, displayName: 'Webhook ' + host },
                    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
                    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
                    timeout: 120000
                }
            });
            sendMsg('✓ Passkey salva com a URL completa!', 'ok');
            showSuccess('Chave salva', 'Agora é só ler o QR no computador');
        } catch (e) {
            sendMsg(e.name === 'NotAllowedError' ? 'Cancelado.' : 'Erro: ' + e.message, e.name === 'NotAllowedError' ? '' : 'err');
        }
    };
    let viaKey = false;
    // tela escurecida e desfocada com o selo animado (BadgeCheck do lucide) + "Enviado com sucesso"
    function showSuccess(titulo, sub) {
        const old = document.getElementById('fx-ok-overlay');
        if (old) old.remove();
        const ov = document.createElement('div');
        ov.id = 'fx-ok-overlay';
        ov.className = 'fx-ok-overlay';
        ov.setAttribute('role', 'alertdialog');
        ov.setAttribute('aria-live', 'polite');
        ov.innerHTML =
            '<div class="fx-ok-box">' +
            '<svg class="fx-ok-icon" viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path class="fx-ok-badge" pathLength="1" d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/>' +
            '<path class="fx-ok-tick" pathLength="1" d="m9 12 2 2 4-4"/></svg>' +
            '<div class="fx-ok-title">' + (titulo || 'Enviado com sucesso') + '</div>' +
            '<div class="fx-ok-sub">' + (sub || 'Toque em qualquer lugar para fechar') + '</div></div>';
        const close = () => { document.removeEventListener('keydown', onKey); ov.classList.add('out'); setTimeout(() => ov.remove(), 250); clearTimeout(t); };
        const onKey = () => close();
        const t = setTimeout(close, 4000);
        ov.addEventListener('click', close);
        document.addEventListener('keydown', onKey);
        document.body.appendChild(ov);
    }
    window.fxPasskey = async function () {
        if (!window.PublicKeyCredential) { sendMsg('Navegador sem suporte a chave de acesso.', 'err'); return; }
        try {
            sendMsg('Abrindo diálogo de chave de acesso…');
            const cred = await navigator.credentials.get({
                publicKey: {
                    challenge: crypto.getRandomValues(new Uint8Array(32)),
                    rpId: location.hostname,
                    userVerification: 'preferred',
                    timeout: 120000
                }
            });
            sendMsg('Buscando a chave…');
            const url = await handleToUrl(cred.response.userHandle);
            if (url) {
                urlEl.value = url;
                urlEl.type = 'text';
                urlEl.dispatchEvent(new Event('input', { bubbles: true }));
                // chave lida pelo QR: envia direto, sem esperar o clique em Enviar.
                // O botão Enviar continua ali para tentar de novo se der erro.
                const travada = document.getElementById('fx-send-toggle').classList.contains('locked');
                if (travada) {
                    sendMsg('✓ Chave preenchida! Conclua os testes e o técnico para a ficha ser enviada.', 'ok');
                } else if (!goBtn.disabled) {
                    sendMsg('✓ Chave preenchida! Enviando…', 'ok');
                    viaKey = true; // só o envio feito pela chave mostra a tela de sucesso
                    window.fxSend(); // versão com a trava do gate.js
                }
            } else {
                sendMsg('Passkey encontrada, mas sem URL salva (foi criada numa versão antiga). Apague essa passkey do yCODEX no celular e salve de novo pelo botão de chave.', 'err');
            }
        } catch (e) {
            sendMsg(e.name === 'NotAllowedError' ? 'Cancelado.' : 'Erro: ' + e.message, e.name === 'NotAllowedError' ? '' : 'err');
        }
    };

    // endereço colado -> URL pronta (ou erro explicando o que está errado)
    function sendUrl() {
        const raw = urlEl.value.trim();
        if (!raw) throw new Error('Cole o endereço do seu sistema no campo acima.');
        let u;
        try { u = new URL(raw); } catch (e) { throw new Error('Endereço inválido: ' + raw + '\nCole o endereço completo, começando com https://'); }
        const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname);
        if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) throw new Error('O endereço precisa começar com https://');
        return u.href;
    }

    function renderDocs() {
        const v = sendData();
        document.getElementById('fx-send-sample').textContent = JSON.stringify(v, null, 2);
        document.getElementById('fx-vars').innerHTML = FIELDS.map(([id, label]) =>
            `<tr><td><code>${esc(id)}</code></td><td>${esc(label)}</td><td>${esc(v[id])}</td></tr>`
        ).join('');
    }

    window.fxSendToggle = function () {
        panel.hidden = !panel.hidden;
        document.getElementById('fx-send-toggle').setAttribute('aria-expanded', String(!panel.hidden));
        if (panel.hidden) return;
        renderDocs();
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        urlEl.focus();
    };
    // a documentação mostra o valor de agora
    panel.querySelector('.fx-doc').addEventListener('toggle', (e) => { if (e.target.open) renderDocs(); });
    window.fxSendPreview = function () {
        let url;
        try { url = sendUrl(); } catch (e) { sendMsg(e.message, 'err'); return; }
        sendMsg(`Pré-visualização (nada foi enviado):\n\nPOST ${url}\nContent-Type: application/json\n\n${JSON.stringify(sendData(), null, 2)}`);
    };
    window.fxSend = async function () {
        let url;
        try { url = sendUrl(); } catch (e) { sendMsg(e.message, 'err'); return; }
        goBtn.disabled = true;
        sendMsg('Enviando…');
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 20000);
        try {
            const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sendData()), signal: ctl.signal });
            const txt = (await res.text().catch(() => '')).trim().slice(0, 500);
            if (res.ok) {
                sendMsg(`✓ Ficha enviada (HTTP ${res.status})` + (txt ? `\nResposta: ${txt}` : ''), 'ok');
                if (viaKey) showSuccess();
            }
            else sendMsg(`O seu servidor recusou o envio (HTTP ${res.status}).` + (txt ? `\nResposta: ${txt}` : ''), 'err');
        } catch (e) {
            sendMsg(e.name === 'AbortError'
                ? 'O servidor não respondeu em 20 segundos.'
                : 'Não foi possível enviar. O mais provável é que o servidor não tenha liberado o ycodex.xyz (CORS) ou que o endereço esteja errado. Veja "Liberar o site no seu servidor" na documentação abaixo.', 'err');
        } finally {
            clearTimeout(timer);
            viaKey = false;
            goBtn.disabled = false;
        }
    };

    // outra aba do site recebeu dados novos -> atualiza esta também
    window.addEventListener('storage', (e) => { if (e.key === STORE || e.key === STORE_TEC) { state = load() || empty(); render(); } });

    // Aba única: quando o comando abre uma aba nova com #ficha=..., ela avisa as abas do site que já
    // estavam abertas; se alguma responder, os dados já foram para ela (localStorage) e a aba nova se fecha.
    const chan = 'BroadcastChannel' in window ? new BroadcastChannel('ycodex-ficha') : null;
    if (chan) chan.onmessage = (e) => {
        // resultado da bateria: atualiza sem mudar de aba, para não atrapalhar quem está fazendo os testes
        if (e.data && e.data.t === 'bat') {
            state = load() || empty();
            render();
            chan.postMessage({ t: 'ok', id: e.data.id });
            return;
        }
        if (!e.data || e.data.t !== 'nova') return;
        state = load() || empty();
        render();
        switchTab('ficha');
        chan.postMessage({ t: 'ok', id: e.data.id });
        try { window.focus(); } catch (er) {}
    };

    // chegou pelo comando? (#ficha=...)
    state = load() || empty();
    // espera o banco de Macs (no máximo 2,5 s) para a ficha já sair com o modelo e a tela certos
    if (location.hash.indexOf('#ficha=') === 0) macsReady.then(() => {
        let ok = false;
        try {
            applyData(decode(location.hash));
            switchTab('ficha');
            ok = true;
        } catch (e) { console.warn('Ficha: dados inválidos no link', e); }
        history.replaceState(null, '', location.pathname + location.search);
        if (ok && chan) {
            const id = Math.random().toString(36).slice(2);
            chan.addEventListener('message', (e) => { if (e.data && e.data.t === 'ok' && e.data.id === id) window.close(); });
            chan.postMessage({ t: 'nova', id });
        }
    });
    // modo AirPrint (#airprint): libera só a impressão da ficha salva; se a ficha já está em outra aba, avisa ela e fecha esta
    else if (location.hash === '#airprint') {
        history.replaceState(null, '', location.pathname + location.search);
        switchTab('ficha');
        if (state.ts) {
            state.airprint = true;
            save();
            if (chan) {
                const id = Math.random().toString(36).slice(2);
                chan.addEventListener('message', (e) => { if (e.data && e.data.t === 'ok' && e.data.id === id) window.close(); });
                chan.postMessage({ t: 'nova', id });
            }
        } else {
            setTimeout(() => alert('Modo AirPrint: não há ficha salva neste navegador para imprimir.\n\nRode o comando de novo e escolha a opção 1 (Gerar ficha).'), 300);
        }
    }
    // verificação da bateria (#bateria=...): grava o resultado ou o novo início e, se a ficha está em outra aba, fecha esta
    else if (location.hash.indexOf('#bateria=') === 0) {
        let m = {};
        try { m = decode(location.hash.slice('#bateria='.length)) || {}; } catch (e) { console.warn('Ficha: resultado inválido no link', e); }
        batApply(m.batResult);
        batSync(m.batSync);
        history.replaceState(null, '', location.pathname + location.search);
        switchTab('ficha');
        if (chan) {
            const id = Math.random().toString(36).slice(2);
            chan.addEventListener('message', (e) => { if (e.data && e.data.t === 'ok' && e.data.id === id) window.close(); });
            chan.postMessage({ t: 'bat', id });
        }
    }
    render();
})();
