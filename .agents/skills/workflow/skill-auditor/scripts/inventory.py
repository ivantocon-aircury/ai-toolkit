#!/usr/bin/env python3
"""Read-only skill inventory and static size measurements; not a YAML validator."""

import argparse
import json
import os
from pathlib import Path
import sys


def sizes(data):
    return {"bytes": len(data), "characters": len(data.decode("utf-8"))}


def inspect(path):
    data = path.read_bytes()
    text = data.decode("utf-8")
    lines = text.splitlines(keepends=True)
    if lines and lines[0].strip() == "---":
        end = next((i for i in range(1, len(lines)) if lines[i].strip() == "---"), None)
    else:
        end = None
    metadata = "".join(lines[: end + 1]).encode("utf-8") if end is not None else b""
    body = "".join(lines[end + 1 :]).encode("utf-8") if end is not None else data
    resources = []
    for root, dirs, files in os.walk(path.parent, followlinks=False):
        if Path(root) != path.parent and "SKILL.md" in files:
            dirs[:] = []
            continue
        dirs[:] = sorted(d for d in dirs if not (Path(root) / d).is_symlink())
        for name in sorted(files):
            item = Path(root) / name
            if item == path or item.is_symlink() or not item.is_file():
                continue
            resources.append({"path": str(item.relative_to(path.parent)), "bytes": item.stat().st_size})
    return {
        "skill": str(path.parent),
        "frontmatter_delimiters_found": end is not None,
        "metadata": sizes(metadata),
        "body": sizes(body),
        "resources": resources,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path, help="skill directory, SKILL.md, or collection directory")
    args = parser.parse_args()
    path = args.path
    if path.is_file() and path.name == "SKILL.md":
        files = [path]
    elif path.is_dir():
        files = []
        for root, dirs, names in os.walk(path, followlinks=False):
            dirs[:] = sorted(d for d in dirs if not (Path(root) / d).is_symlink())
            if "SKILL.md" in names and not (Path(root) / "SKILL.md").is_symlink():
                files.append(Path(root) / "SKILL.md")
    else:
        parser.error("path must be a skill directory, collection directory, or SKILL.md")
    if not files:
        parser.error("no SKILL.md files found")
    try:
        print(json.dumps([inspect(item) for item in sorted(files)], indent=2))
    except (OSError, UnicodeError) as error:
        print(f"inventory: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
