# Skriptning yangi versiyasini chiqarish
1. `bazis_core.js` o'zgarsa, versiyani oshiring va `sha256sum bazis_core.js` ni oling.
2. Supabase: `insert into n3d_releases(kind,sha,version) values ('core','<sha>',<versiya>)`, keyin `.../nurafshon-3d?sign=1` ni oching.
3. `select sig from n3d_releases where sha='<sha>'`, so'ng `python3 sign.py <versiya> <imzo>`. Natijani `3d/bazis_core.js` qilib chiqaring.
4. `bazis_script.js` o'zgarsa: `insert into n3d_releases(kind,sha,version) values ('loader','<sha>',<n>)`. Busiz bot uni hech kimga bermaydi.

Maxfiy kalit faqat `n3d_keys` jadvalida, uni GitHub'ga qo'ymang.
