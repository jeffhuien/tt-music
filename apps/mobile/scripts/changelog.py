#!/usr/bin/env python3
"""从 git 提交记录生成当前版本的更新日志，写到 src/update/changelog.json。

App 里的「更新日志」和线上的更新说明都用这个文件。
用法：scripts/changelog.py [起点提交]，不写起点就从上一版开始。
只收会影响 App 的提交；生成后可以手动删掉用户不关心的条目。
"""
import json
import pathlib
import re
import subprocess
import sys

MOBILE = pathlib.Path(__file__).resolve().parent.parent
OUTPUT = MOBILE / "src/update/changelog.json"
# 只改了文档、设计稿、脚本的提交不收
PATHS = ["src", "app.json", "app.config.ts", "assets", "../../packages/core", "../../patches"]


def git(*args):
    return subprocess.run(
        ["git", *args], cwd=MOBILE, check=True, capture_output=True, text=True
    ).stdout.strip()


version = json.loads((MOBILE / "app.json").read_text())["expo"]["version"]
if len(sys.argv) > 1:
    start = sys.argv[1]
else:
    # 上一版的日志是和版本号一起提交的，从那个提交之后算起
    start = git("log", "-1", "--format=%H", "--", str(OUTPUT))
    previous = json.loads(git("show", f"{start}:./src/update/changelog.json"))["version"] if start else version
    if previous == version:
        sys.exit("请先增大 app.json 里的 version，或者写明起点提交")

log = git("log", "--no-merges", "--abbrev=7", "--format=%h\t%cs\t%s", f"{start}..HEAD", "--", *PATHS)
commits = [line.split("\t", 2) for line in log.splitlines()]
# 改了又撤销的，两条都不收
undone = {m[1] for _, _, title in commits if (m := re.match(r"撤销「(.+)」$", title))}
entries = [
    {"title": title, "hash": commit, "date": date}
    for commit, date, title in commits
    if not title.startswith(("版本号", "撤销「")) and title not in undone
]
OUTPUT.write_text(json.dumps({"version": version, "commits": entries}, ensure_ascii=False, indent=2) + "\n")
print(f"{version}，{len(entries)} 条，跳过 {len(commits) - len(entries)} 条：")
for entry in entries:
    print(f"  {entry['hash']} {entry['date']} {entry['title']}")
