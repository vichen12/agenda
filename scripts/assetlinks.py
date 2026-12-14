"""Suma la huella de la firma de la app de Android a public/.well-known/assetlinks.json.

Guarda las últimas 6 huellas, para que las versiones instaladas sigan abriendo a pantalla completa.
"""
import json
import pathlib
import re
import sys

huella = sys.argv[1].strip().upper()
if not re.fullmatch(r"([0-9A-F]{2}:){31}[0-9A-F]{2}", huella):
    sys.exit(f"Huella inválida: {huella!r}")

ruta = pathlib.Path("public/.well-known/assetlinks.json")
huellas = []
if ruta.exists():
    try:
        huellas = json.loads(ruta.read_text())[0]["target"]["sha256_cert_fingerprints"]
    except Exception:
        huellas = []
huellas = [h for h in huellas if h != huella] + [huella]
huellas = huellas[-6:]

ruta.parent.mkdir(parents=True, exist_ok=True)
ruta.write_text(json.dumps([{
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
        "namespace": "android_app",
        "package_name": "com.vichen.agenda",
        "sha256_cert_fingerprints": huellas,
    },
}], indent=2) + "\n")
print("assetlinks.json:", len(huellas), "huellas")
