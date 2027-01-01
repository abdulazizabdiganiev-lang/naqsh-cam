# sign.py <versiya> <imzo>: imzolangan nusxa yasaydi (imzo n3d_releases jadvalidan)
import sys
s=open('bazis_core.js').read(); assert s.isascii() and s.endswith('\n')
open('bazis_core.signed.js','w').write(s+f"// N3D_SIGN {sys.argv[1]} {sys.argv[2]}\n")
