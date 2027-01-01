// Nurafshon 3D - Bazis-Mebelshchik modelini botga yuborish skripti.
// Bu faylda sizning shaxsiy kalitingiz bor: uni boshqalarga bermang, har kim o'zinikini botdan oladi.
// Skript yangi versiyasini GitHub'dan oladi va faqat raqamli imzosi to'g'ri bo'lsa ishga tushiradi.
var N3D_URL = '__URL__';
var N3D_KEY = '__KEY__';
var N3D_PUB = 'MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEApkIFSHKoCfdLKKhXoaoTld+swdQvdsOkJD+e2L6zGIXdLgiTXdf8u1znP+/865qSeDVcOOi3PC/3yQY4HUoELbx1kLsVkzYk1frFh1mbqrJRHw4OJUkguIIfx+LKJyMw+ZNMD933r7cTzRNAaifY+/F7iZLo+m2RVoy86bvg9rk7Z4CnB9IY+YmS1ZeWbjLYGL+oBFZHE8ZtDocWe2pGXPcbVWi0gnzy2pKxEsZxBWT+5eRKGCEkI+PBHmd27h7tQy0QNShGmyzXhihARGVMCa/6mgmGfsDNpoum8u14hFQJbEMcyIG9M/lyoK+L9hrn+Sxb3zA81Wz88079w0jVd9pTPTdlzXEnpVDL1L1fiCs0zJeIa8yzioOqqjIp2+znEMt1pYlTuC3CkCYLWnKSkt8A7XiaCrD4UMKtpGImS/2BE60cgMTgUaXA3tbE1buL/+9lowRd/sO0W0mx19gZW6kLsWOY/VL7c4LPJEADXzIkZmbRQ4x5U5iw3MBc6STdAgMBAAE=';
(function () {
    var fs = require('fs'), crypto = require('crypto');
    var keep = require('path').join(require('os').tmpdir(), 'nurafshon_3d_core.js');

    // Imzo oxirgi qatorda: // N3D_SIGN <versiya> <imzo>
    function check(code) {
        try {
            code = String(code).replace(/\r\n/g, '\n');
            var m = /^([\s\S]*\n)\/\/ N3D_SIGN (\d{1,6}) ([A-Za-z0-9+\/=]{300,800})\n?$/.exec(code);
            if (!m) return null;
            var hash = crypto.createHash('sha256').update(m[1], 'utf8').digest('hex');
            var v = crypto.createVerify('RSA-SHA256');
            v.update('N3DSIGN1\ncore\n' + m[2] + '\n' + hash);
            var pem = '-----BEGIN PUBLIC KEY-----\n' + N3D_PUB.match(/.{1,64}/g).join('\n') + '\n-----END PUBLIC KEY-----\n';
            return v.verify(pem, m[3], 'base64') ? { v: +m[2], code: m[1], full: code } : null;
        } catch (e) { return null; }
    }

    var got = '', old = null, fresh;
    try { old = check(fs.readFileSync(keep)); } catch (e) { }
    try {
        got = String(require('child_process').execFileSync('curl.exe', ['-sSfL', '-m', '30',
            'https://raw.githubusercontent.com/abdulazizabdiganiev-lang/naqsh-cam/main/3d/bazis_core.js'], { windowsHide: true }));
    } catch (e) { got = ''; }
    fresh = got ? check(got) : null;
    if (got && !fresh) alert('DIQQAT: yangilanishning imzosi to\'g\'ri kelmadi, u ishga tushirilmadi.' + (old ? '\nOldingi tekshirilgan versiya ishlaydi.' : ''));
    if (fresh && (!old || fresh.v >= old.v)) { old = fresh; try { fs.writeFileSync(keep, fresh.full); } catch (e) { } }
    if (!old) { if (!got) alert('Internet yo\'q yoki GitHub ochilmadi. Keyinroq qayta ishga tushiring.'); return; }
    eval(old.code);
})();
