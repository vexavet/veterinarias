#!/usr/bin/env python3
"""
project_state.py - Genera un resumen del estado de tu proyecto para pegarlo en Claude.

Uso:
    python project_state.py                      # analiza la carpeta actual
    python project_state.py /ruta/al/proyecto    # analiza otra carpeta
    python project_state.py --diff               # incluye el diff de git (recortado)
    python project_state.py --cmd "npm test"     # ejecuta un comando y adjunta el resultado
    python project_state.py --copy               # copia el resultado al portapapeles

Salida: PROJECT_STATE.md (pegalo o adjuntalo en tu chat de Claude).
Opcional: crea un archivo STATE_NOTES.md con tus objetivos / decisiones / pendientes
y se incluirá automáticamente.
"""
import argparse
import json
import os
import subprocess
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

IGNORE_DIRS = {
    ".git", "node_modules", "__pycache__", ".venv", "venv", "env", "dist", "build",
    ".next", ".nuxt", "target", ".idea", ".vscode", ".pytest_cache", ".mypy_cache",
    "coverage", ".cache", ".gradle", "vendor", ".dart_tool", ".terraform",
}
IGNORE_FILES = {".DS_Store", "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "poetry.lock"}
SECRET_FILES = {".env", ".env.local", ".env.production", ".env.development"}
TEXT_EXT = {
    ".py", ".js", ".jsx", ".ts", ".tsx", ".java", ".kt", ".go", ".rs", ".rb", ".php",
    ".c", ".cpp", ".h", ".cs", ".swift", ".dart", ".vue", ".svelte", ".html", ".css",
    ".scss", ".sql", ".sh", ".md", ".yml", ".yaml", ".toml", ".json",
}
KEY_FILES = [
    "package.json", "requirements.txt", "pyproject.toml", "Pipfile", "Cargo.toml",
    "go.mod", "composer.json", "pom.xml", "build.gradle", "pubspec.yaml", "Gemfile",
    "Dockerfile", "docker-compose.yml", "docker-compose.yaml", "Makefile",
]
MARKERS = ("TODO", "FIXME", "HACK", "XXX")


def run(cmd, cwd, timeout=60):
    try:
        r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True,
                           timeout=timeout, shell=isinstance(cmd, str))
        return (r.stdout + r.stderr).strip(), r.returncode
    except Exception as e:  # noqa: BLE001
        return f"(error: {e})", -1


def walk_files(root: Path):
    for dp, dns, fns in os.walk(root):
        dns[:] = sorted(d for d in dns if d not in IGNORE_DIRS)
        for f in sorted(fns):
            if f not in IGNORE_FILES:
                yield Path(dp) / f


def tree(root: Path, max_depth=3, max_entries=150):
    lines, count = [], 0

    def rec(path: Path, prefix: str, depth: int):
        nonlocal count
        if depth > max_depth or count >= max_entries:
            return
        try:
            items = sorted(path.iterdir(), key=lambda p: (p.is_file(), p.name.lower()))
        except PermissionError:
            return
        items = [i for i in items if i.name not in IGNORE_DIRS and i.name not in IGNORE_FILES]
        for it in items:
            if count >= max_entries:
                lines.append(f"{prefix}... (recortado)")
                return
            count += 1
            lines.append(f"{prefix}{it.name}{'/' if it.is_dir() else ''}")
            if it.is_dir():
                rec(it, prefix + "  ", depth + 1)

    rec(root, "", 1)
    return "\n".join(lines)


def git_section(root: Path, with_diff: bool):
    out, code = run(["git", "rev-parse", "--is-inside-work-tree"], root)
    if code != 0:
        return "_No es un repositorio git._"
    parts = []
    branch, _ = run(["git", "branch", "--show-current"], root)
    parts.append(f"**Rama actual:** `{branch or '(detached HEAD)'}`")
    remote, _ = run(["git", "remote", "-v"], root)
    if remote:
        parts.append(f"**Remoto:**\n```\n{remote.splitlines()[0]}\n```")
    status, _ = run(["git", "status", "--short"], root)
    parts.append("**Cambios sin commitear:**\n```\n" + (status or "(limpio)") + "\n```")
    log, _ = run(["git", "log", "-10", "--pretty=format:%h %ad %an: %s", "--date=short"], root)
    parts.append("**Últimos 10 commits:**\n```\n" + (log or "(sin commits)") + "\n```")
    stat, _ = run(["git", "diff", "--stat", "HEAD"], root)
    if stat:
        parts.append("**Resumen de diff:**\n```\n" + stat + "\n```")
    if with_diff:
        diff, _ = run(["git", "diff", "HEAD"], root)
        if diff:
            parts.append("**Diff (recortado a 200 líneas):**\n```diff\n"
                         + "\n".join(diff.splitlines()[:200]) + "\n```")
    return "\n\n".join(parts)


def stack_section(root: Path):
    parts = []
    for name in KEY_FILES:
        p = root / name
        if not p.exists():
            continue
        try:
            if name == "package.json":
                d = json.loads(p.read_text(encoding="utf-8"))
                info = {k: d.get(k) for k in ("name", "version", "scripts") if d.get(k)}
                info["dependencies"] = list((d.get("dependencies") or {}).keys())
                info["devDependencies"] = list((d.get("devDependencies") or {}).keys())
                parts.append(f"**{name}**\n```json\n{json.dumps(info, indent=2, ensure_ascii=False)}\n```")
            else:
                text = p.read_text(encoding="utf-8", errors="replace")
                parts.append(f"**{name}**\n```\n" + "\n".join(text.splitlines()[:40]) + "\n```")
        except Exception as e:  # noqa: BLE001
            parts.append(f"**{name}**: (no se pudo leer: {e})")
    env_ex = root / ".env.example"
    if env_ex.exists():
        keys = [l.split("=")[0].strip() for l in env_ex.read_text(errors="replace").splitlines()
                if "=" in l and not l.strip().startswith("#")]
        parts.append("**Variables de entorno esperadas (.env.example):** " + ", ".join(f"`{k}`" for k in keys))
    if any((root / s).exists() for s in SECRET_FILES):
        parts.append("_Se detectó un archivo .env (su contenido NO se incluye por seguridad)._")
    return "\n\n".join(parts) or "_No se detectaron archivos de configuración conocidos._"


def stats_section(root: Path):
    ext_count, sizes = Counter(), []
    for f in walk_files(root):
        ext_count[f.suffix.lower() or "(sin ext)"] += 1
        try:
            sizes.append((f.stat().st_size, f.relative_to(root)))
        except OSError:
            pass
    top_ext = ", ".join(f"{e}: {n}" for e, n in ext_count.most_common(8))
    big = "\n".join(f"- {p} ({s/1024:.1f} KB)" for s, p in sorted(sizes, reverse=True)[:5])
    return f"**Archivos por extensión:** {top_ext}\n\n**Archivos más grandes:**\n{big}"


def todo_section(root: Path, limit=40):
    found = []
    for f in walk_files(root):
        if f.suffix.lower() not in TEXT_EXT or f.name in SECRET_FILES:
            continue
        try:
            if f.stat().st_size > 500_000:
                continue
            for i, line in enumerate(f.read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
                if any(m in line for m in MARKERS):
                    found.append(f"- `{f.relative_to(root)}:{i}` {line.strip()[:120]}")
        except OSError:
            continue
    if not found:
        return "_Ninguno encontrado._"
    extra = f"\n- ... y {len(found) - limit} más" if len(found) > limit else ""
    return "\n".join(found[:limit]) + extra


def read_optional(root: Path, name: str, max_lines: int):
    p = root / name
    if p.exists():
        lines = p.read_text(encoding="utf-8", errors="replace").splitlines()
        return "\n".join(lines[:max_lines])
    return None


def main():
    ap = argparse.ArgumentParser(description="Genera un resumen del estado del proyecto para Claude.")
    ap.add_argument("path", nargs="?", default=".")
    ap.add_argument("--out", default="PROJECT_STATE.md")
    ap.add_argument("--depth", type=int, default=3, help="profundidad del árbol")
    ap.add_argument("--diff", action="store_true", help="incluir diff de git")
    ap.add_argument("--cmd", help='comando a ejecutar, ej: "npm test" o "pytest -q"')
    ap.add_argument("--copy", action="store_true", help="copiar al portapapeles")
    a = ap.parse_args()

    root = Path(a.path).resolve()
    if not root.is_dir():
        sys.exit(f"No existe la carpeta: {root}")

    sec = []
    sec.append(
        "# Estado actual del proyecto\n\n"
        "> **Instrucciones para Claude:** Este es un snapshot automático de mi proyecto. "
        "Úsalo como contexto base: asume que refleja el estado real del código. "
        "Si necesitas ver el contenido de algún archivo específico, pídemelo antes de suponer. "
        "Luego realiza la tarea que te indique abajo respetando el stack y las convenciones existentes.\n\n"
        f"- **Proyecto:** `{root.name}`\n"
        f"- **Generado:** {datetime.now():%Y-%m-%d %H:%M}\n"
        f"- **Sistema:** {sys.platform}"
    )

    notes = read_optional(root, "STATE_NOTES.md", 80)
    if notes:
        sec.append("## Notas del desarrollador (objetivos, decisiones, pendientes)\n\n" + notes)

    readme = read_optional(root, "README.md", 40)
    if readme:
        sec.append("## README (primeras líneas)\n\n" + readme)

    sec.append("## Stack y configuración\n\n" + stack_section(root))
    sec.append("## Estructura de archivos\n\n```\n" + tree(root, a.depth) + "\n```")
    sec.append("## Estadísticas\n\n" + stats_section(root))
    sec.append("## Estado de git\n\n" + git_section(root, a.diff))
    sec.append("## TODO / FIXME en el código\n\n" + todo_section(root))

    if a.cmd:
        out, code = run(a.cmd, root, timeout=300)
        tail = "\n".join(out.splitlines()[-40:])
        sec.append(f"## Resultado de `{a.cmd}` (exit code {code})\n\n```\n{tail}\n```")

    sec.append("## Lo que necesito ahora\n\n<!-- Escribe aquí tu solicitud para Claude -->\n")

    result = "\n\n".join(sec)
    (root / a.out).write_text(result, encoding="utf-8")
    print(f"✔ Generado: {root / a.out}  (~{len(result)//4} tokens aprox.)")

    if a.copy:
        for cmd in (["pbcopy"], ["clip"], ["xclip", "-selection", "clipboard"], ["wl-copy"]):
            try:
                subprocess.run(cmd, input=result.encode("utf-8"), check=True)
                print("✔ Copiado al portapapeles")
                break
            except (FileNotFoundError, subprocess.CalledProcessError):
                continue
        else:
            print("⚠ No se encontró utilidad de portapapeles; abre el archivo manualmente.")


if __name__ == "__main__":
    main()
