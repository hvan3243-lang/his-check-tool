function parse(files, kind) {
    const rows = new Map(), ack = new Set(), res = []; let first = '', last = '';
    for (const text of files) {
        let ts = '', pt = {}, so = '', type = '', cur = [];
        for (const raw of text.split('\n')) {
            const m = raw.match(/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d/);
            if (m) { ts = m[0].replace('T', ' '); if (!first || ts < first) first = ts; if (ts > last) last = ts; type = '' }
            if (!/(MSH|PID|PV1|ORC|OBR|MSA|TQ1|DG1|IN1|GT1|SPM|NTE|OBX)\|/.test(raw)) continue;
            for (let s of raw.replace(/\\+r|\\+n|\r/g, '\n').split('\n')) {
                const i = s.search(/(MSH|PID|PV1|ORC|OBR|MSA|TQ1|DG1|IN1|GT1|SPM|NTE|OBX)\|/); if (i < 0) continue; s = s.slice(i).split('","')[0]; const f = s.split('|'); if (f[0] == 'MSH') { cur = [s]; pt = {}; pt.ve = /HIS/i.test(f[4] || '') } else if (type) cur.push(s);
                if (f[0] == 'MSH') { type = (s.match(/(OMI|OML|ORM)\^O\d\d|ORU\^R01/) || [''])[0]; so = '' }
                else if (f[0] == 'MSA') { if (f[1] == 'AA') ack.add((f[2] || '').replace(/\D.*/, '')) }
                else if (!type) continue;
                else if (type.startsWith('ORU')) { if (f[0] == 'ORC' || f[0] == 'OBR') { let h = res.find(r => r.msg === cur); if (!h) res.push(h = { msg: cur, keys: new Set(), time: ts }); h.keys.add(f[0] == 'ORC' ? 'so:' + f[2] : 'id:' + f[2]) } }
                else if (f[0] == 'PID') { pt.ten = (f[5] || '').replace(/\^/g, ' ').trim(); pt.nb = (s.match(/\b[A-Z]{1,2}\d{8,}\b/) || [''])[0]; pt.hs = (s.match(/\b\d{11}\b/) || [''])[0] }
                else if (f[0] == 'PV1') { pt.hs = pt.hs || (s.match(/\b\d{11}(?=\^|\||$)/) || [''])[0] }
                else if (f[0] == 'ORC') { so = f[2]; pt.huy = /^(CA|OC|DC)/.test(f[1]) }
                else if (f[0] == 'OBR') {
                    if (kind == 'LIS' ? type.startsWith('OMI') : type.startsWith('OML')) continue;
                    const [ma, ten] = (f[4] || '').split('^'), k = so + '|' + ma + '|' + pt.ve, o = rows.get(k);
                    rows.set(k, { id: f[2], msg: cur, so, ma, dv: ten || '', ...pt, type, time: o ? o.time : ts, lan: o ? o.times.add(ts).size : 1, times: o ? o.times : new Set([ts]) })
                }
            }
        }
    }
    return { res, rows: [...rows.values()], ack, first, last }
}

const SEG = { MSH: 'Đầu bản tin', PID: 'Người bệnh', PV1: 'Đợt điều trị', ORC: 'Lệnh và số phiếu', OBR: 'Dịch vụ', TQ1: 'Thời gian, ưu tiên', DG1: 'Chẩn đoán', IN1: 'Bảo hiểm', GT1: 'Người bảo lãnh', OBX: 'Kết quả', SPM: 'Bệnh phẩm', NTE: 'Ghi chú', MSA: 'Phản hồi' };
function cell(v) {
    const q = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    v = v.replace(/"[}\]]*$/, ''); const u = v.replace(/\\T\\/g, '&').trim();
    if (!/^https?:\/\/[^\s^|]+$/i.test(u)) return q(v);
    return q(u) + '<div><a class="open" href="' + q(u) + '" target="_blank" rel="noopener noreferrer">Mở ảnh ↗</a> <button data-url="' + q(u) + '" onclick="navigator.clipboard.writeText(this.dataset.url).then(()=>this.textContent=\'Đã copy\')">Copy link</button></div>'
}
function view(x, kind) {
    const e = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])), raw = x.msg.join('\n').replace(/\\\\/g, '\\');
    const d = document.getElementById('dlg');
    d.innerHTML = '<div class="dh"><div><strong>Phiếu ' + e(x.so) + '</strong><small>' + (x.ve ? kind + ' gửi về HIS' : 'HIS gửi sang ' + kind) + ', ' + e(x.time) + '</small></div><button id="cp">Copy bản tin</button><button onclick="dlg.close()">Đóng</button></div>' +
        x.msg.map(m => { const f = m.split('|'), n = f[0], off = n == 'MSH' ? 1 : 0; return '<section><h3>' + n + ' <span>' + (SEG[n] || '') + '</span></h3><table>' + f.slice(1).map((v, i) => v ? '<tr><th>' + n + '-' + (i + 1 + off) + '</th><td>' + cell(v.replace(/\\\\/g, '\\')) + '</td></tr>' : '').join('') + '</table></section>' }).join('') + '<details><summary>Bản tin gốc</summary><pre>' + e(raw) + '</pre></details>';
    document.getElementById('cp').onclick = ev => navigator.clipboard.writeText(raw).then(() => ev.target.textContent = 'Đã copy'); d.showModal()
}
function ketQua(data, x) {
    return data.res.filter(h => {
        if (!/HIS/i.test(h.msg[0].split('|')[4] || '')) return false;
        const o = h.msg.filter(s => s.startsWith('OBR|')).map(s => s.split('|'));
        return h.keys.has('id:' + x.id) || (h.keys.has('so:' + x.so) && (!o.length || o.some(f => (f[4] || '').split('^')[0] == x.ma)))
    })
}