// Nurafshon 3D - Bazis-Mebelshchik modelini botga yuborish skripti.
// Bu faylda sizning shaxsiy kalitingiz bor: uni boshqalarga bermang.
// Skript har safar o'zining eng yangi versiyasini GitHub'dan oladi, qayta yuklab olish shart emas.
var N3D_URL = '__URL__';
var N3D_KEY = '__KEY__';
(function () {
    var fs = require('fs'), keep = require('path').join(require('os').tmpdir(), 'nurafshon_3d_core.js'), code = '';
    try {
        code = String(require('child_process').execFileSync('curl.exe', ['-sSfL', '-m', '30',
            'https://raw.githubusercontent.com/abdulazizabdiganiev-lang/naqsh-cam/main/3d/bazis_core.js'], { windowsHide: true }));
    } catch (e) { code = ''; }
    if (code.indexOf('N3D_CORE') >= 0) { try { fs.writeFileSync(keep, code); } catch (e) { } }
    else { try { code = String(fs.readFileSync(keep)); } catch (e) { code = ''; } }
    if (!code) { alert('Internet yo\'q yoki GitHub ochilmadi. Keyinroq qayta ishga tushiring.'); return; }
    eval(code);
})();
