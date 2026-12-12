from __future__ import annotations

import re
import subprocess
import sys
import tomllib

import questionary

# ---------- 1. 解析 uv.lock，获取所有 registry 包的锁定版本 ----------

def get_locked_versions_from_uv_lock(
    lock_path: str = "uv.lock",
) -> dict[str, str]:
    """从 uv.lock 读取所有来自 registry 的包及其精确版本。

    uv.lock 中的 source 类型包括 registry / editable / virtual / git / directory，
    只有 registry 类型的包才是真正可以从 PyPI 升级的依赖。
    """
    try:
        with open(lock_path, "rb") as f:
            data = tomllib.load(f)
    except FileNotFoundError:
        print(f"❌ {lock_path} not found. Run 'uv lock' first.")
        sys.exit(1)
    except Exception as e:
        print(f"❌ Failed to parse {lock_path}: {e}")
        sys.exit(1)

    locked: dict[str, str] = {}
    for pkg in data.get("package", []):
        source = pkg.get("source", {})
        # 只关心 registry 来源的包；跳过 editable / virtual / git / path 依赖
        if "registry" not in source:
            continue
        name = pkg.get("name")
        version = pkg.get("version")
        if name and version:
            locked[name] = version
    return locked


# ---------- 2. 获取项目的直接依赖（支持 extras 和 optional-dependencies） ----------

def get_project_direct_dependencies(
    pyproject_path: str = "pyproject.toml",
) -> set[str]:
    try:
        with open(pyproject_path, "rb") as f:
            data = tomllib.load(f)
    except FileNotFoundError:
        print(f"❌ {pyproject_path} not found.")
        sys.exit(1)
    except Exception as e:
        print(f"❌ Failed to parse {pyproject_path}: {e}")
        sys.exit(1)

    project = data.get("project", {})
    raw_deps: list[str] = list(project.get("dependencies", []))

    # 合并 optional-dependencies（dev、test 等分组）
    optional = project.get("optional-dependencies", {})
    for group_deps in optional.values():
        raw_deps.extend(group_deps)

    names: set[str] = set()
    for dep in raw_deps:
        name = dep.split(";")[0].strip()          # 去掉环境标记
        name = name.split("[")[0].strip()         # 去掉 extras
        name = re.split(r"[<>=!~ ]", name, maxsplit=1)[0].strip()  # 去掉版本约束
        if name:
            names.add(name)
    return names


# ---------- 3. 用 uv lock --upgrade --dry-run 发现可升级的包 ----------

_UPGRADE_RE = re.compile(
    r"Would upgrade ([\w\-\.]+) v?([\w\.\-+]+).*?-> v?([\w\.\-+]+)"
)


def get_upgradable_from_uv_lock_dry_run() -> list[dict]:
    """运行 uv lock --upgrade --dry-run，解析其“Would upgrade”输出。

    这个命令在 uv.lock 层面工作，不依赖虚拟环境是否激活，也不依赖
    uv pip 的索引缓存，因此比 uv pip list --outdated 更可靠。
    """
    try:
        result = subprocess.run(
            ["uv", "lock", "--upgrade", "--dry-run"],
            capture_output=True,
            text=True,
            check=False,  # dry-run 在无升级时可能仍以 0 退出，用输出判断
        )
    except FileNotFoundError:
        print("❌ 'uv' command not found. Is uv installed?")
        sys.exit(1)

    output = result.stdout + result.stderr
    upgrades = []
    for match in _UPGRADE_RE.finditer(output):
        name, current, latest = match.groups()
        upgrades.append(
            {"name": name, "current": current, "latest": latest}
        )
    return upgrades


# ---------- 4. 主流程 ----------

def upgrade_package(pkg_name: str, dry_run: bool = False):
    if dry_run:
        print(f"  [DRY-RUN] Would run: uv add --upgrade {pkg_name}")
        return
    try:
        subprocess.run(["uv", "add", "--upgrade", pkg_name], check=True)
        print(f"✅ {pkg_name} upgraded successfully")
    except subprocess.CalledProcessError as e:
        print(f"❌ Failed to upgrade {pkg_name}: {e}")


def main():
    import argparse

    parser = argparse.ArgumentParser(
        description="Interactively upgrade Python packages based on uv.lock"
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Show what would be done without actually upgrading",
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="Show transitive dependencies too (default: direct only)",
    )
    args = parser.parse_args()

    # 4.1 从 uv.lock 读取锁定版本
    locked = get_locked_versions_from_uv_lock()
    if not locked:
        print("🎉 No registry packages found in uv.lock")
        return

    # 4.2 从 dry-run 获取可升级的包
    upgradable = get_upgradable_from_uv_lock_dry_run()
    if not upgradable:
        print(
            "🎉 No packages can be upgraded (or no newer versions within constraints)"
        )
        return

    # 4.3 按直接依赖过滤（可选显示全部）
    if not args.all:
        direct = get_project_direct_dependencies()
        upgradable = [u for u in upgradable if u["name"] in direct]
        if not upgradable:
            print("🎉 No direct dependencies can be upgraded")
            return

    # 4.4 构建交互表格
    rows = []
    for item in upgradable:
        name = item["name"]
        current = item["current"]
        latest = item["latest"]
        rows.append((name, current, latest))

    max_name_len = max((len(r[0]) for r in rows), default=0)
    max_cur_len = max((len(r[1]) for r in rows), default=0)
    max_latest_len = max((len(r[2]) for r in rows), default=0)

    name_width = max(max_name_len, 25)
    cur_width = max(max_cur_len, 12)
    latest_width = max(max_latest_len, 12)

    choices = []
    for name, current, latest in rows:
        label = (
            f"{name:<{name_width}}  {current:<{cur_width}}  →  {latest:<{latest_width}}"
        )
        choices.append(questionary.Choice(title=label, value=name, checked=False))

    header = (
        f"{'Package':<{name_width}}  {'Locked':<{cur_width}}  "
        f"→  {'Upgradable':<{latest_width}}"
    )
    print("\n" + header)
    print("-" * len(header))
    print("(Use ↑↓ to move, Space to toggle, 'a' to select all, Enter to confirm)\n")

    selected = questionary.checkbox(
        "Select packages to upgrade:",
        choices=choices,
    ).ask()

    if selected is None:
        print("Cancelled.")
        return
    if not selected:
        print("No packages selected, exiting.")
        return

    print(f"\nWill upgrade: {', '.join(selected)}")
    if not args.dry_run:
        confirm = questionary.confirm("Proceed with upgrade?").ask()
        if not confirm:
            print("Upgrade cancelled.")
            return

    for pkg in selected:
        upgrade_package(pkg, dry_run=args.dry_run)

    if args.dry_run:
        print("🔍 Dry run completed – no packages were actually upgraded")
    else:
        print("✨ All selected packages have been upgraded")


if __name__ == "__main__":
    main()
