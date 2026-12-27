"""성장 기획표의 수량과 참조 관계를 검사한다. 실행은 python3 docs/check_progression.py"""

import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path


def check(condition, label):
    if not condition:
        raise SystemExit(f"기획표 확인 필요 — {label}")


def load(name):
    path = Path(__file__).resolve().parent / "plan-data" / f"{name}.json"
    return json.loads(path.read_text(encoding="utf-8"))


def index(data, key, count):
    rows = data[key]
    table = {row["id"]: row for row in rows}
    check(len(table) == len(rows) == count and all(table), f"{key} 고유 id {count}개")
    return table


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--html", action="store_true", help="표를 포함한 오프라인 미리보기를 표준 출력에 쓴다")
args = parser.parse_args()

circles = index(load("circles"), "circles", 9)
check(list(circles) == list(range(1, 10)), "서클 순서")
ladder = load("circles")
xp = ladder["levels"]
check(len(xp) == 45 and xp[0] == 0 and xp[-1] == 16000 and all(a < b for a, b in zip(xp, xp[1:])), "레벨별 누적 경험치")
check([c["minLevel"] for c in circles.values()] == [1,5,10,15,20,25,30,35,40], "시험 최소 레벨")
check([xp[c["minLevel"]-1] for c in circles.values()] == [0,120,450,1000,1900,3300,5300,8000,11500], "이전 경험치 유지")
attrs = {a["key"]:a for a in ladder["attributes"]}
check(len(attrs) == len(ladder["attributes"]) == 24 and all(a["step"] > 0 and a["cap"] > 0 for a in attrs.values()), "배분 스탯")
for name, limit in [("armor",25),("regen",2.5),("move",15),("cost",30),("haste",50),("weather",100)]:
    check(attrs[name]["step"] * attrs[name]["cap"] == limit, name)
for el in ["fire","water","wind","earth","lightning","ice"]:
    defense = attrs["resist."+el]
    check(defense["step"] * defense["cap"] == 30, el)

jobs = load("classes")
classes = index(jobs, "classes", 6)
branches = index(jobs, "branches", 10)
regular = classes.keys() - {"origin"}
check(classes["origin"]["hidden"] and not classes.keys() & branches.keys(), "숨은 전직과 갈래 id")
check(Counter(b["class"] for b in branches.values()) == dict.fromkeys(regular, 2), "직업별 두 갈래")
owners = {**classes, **branches}
parts = load("elements")
elements = index(parts, "elements", 44)
gear = index(parts, "gear", 6)
basic = {key for key, e in elements.items() if e["group"] == "basic"}
for key in regular | branches.keys():
    ref = "class" if key in regular else "branch"
    check(elements[owners[key]["element"]][ref] == key, f"{key} 직업 속성")

# 연계 마법은 선행 조건에 넣지 않고, 실제 소속과 습득 서클로 분류한다.
spells = index(load("spells"), "spells", 158)
by_owner = defaultdict(list)
by_gear = Counter()
common = Counter()
for sid, spell in spells.items():
    access, level = spell["access"], spell["circle"]
    owner = spell["branch"] or spell["class"]
    check(level in circles and spell["learn"] and set(spell["elements"]) <= elements.keys(), sid)
    check(set(spell["combos"]) <= spells.keys(), f"{sid} 추천 연계")
    if owner:
        kind = "class" if owner in regular else "origin" if owner == "origin" else "branch"
        check(owner in owners and access == kind, f"{sid} 소속")
        check(spell["class"] == owners[owner].get("class", owner), f"{sid} 상위 직업")
        by_owner[owner].append(level)
        if level == 9:
            check(spell["learn"].startswith(owners[owner]["master"]), f"{sid} 대마법 스승")
    elif access == "item":
        element, = spell["elements"]
        check(level == 4, f"{sid} 장비 서클")
        by_gear[elements[element]["gear"]] += 1
    else:
        common[access] += 1
check(common == {"basic": 24, "mix": 37, "weather": 5}, "공통 마법")
check(by_gear == dict.fromkeys(gear, 2), "깃든 장비별 마법 두 가지")
for key, job in owners.items():
    levels = [3, 3, 3, 4, 5] if key in regular else [6, 6, 7, 8, 9]
    check(sorted(by_owner[key]) == levels and job["circle"] == levels[0], f"{key} 서클별 마법")
    if key not in regular:
        count = sum(common.values()) + len(by_owner[key])
        if key in branches:
            count += len(by_owner[job["class"]])
        check(count == (71 if key == "origin" else 76), f"{key} 최종 사용 가능 마법")

tree = load("skill-tree")
nodes = index(tree, "techniques", 9)
roots = {key for key, node in nodes.items() if node["parent"] is None}
parents = Counter(node["parent"] for node in nodes.values() if node["parent"] is not None)
check(len(roots) == 3 and parents == dict.fromkeys(roots, 2), "특기별 하위 두 가지")
for key, node in nodes.items():
    check(node["circle"] == (2 if key in roots else 3) and node["learn"] and node["effect"], key)
trials = index(tree, "trials", 16)
check(trials.keys() == owners.keys(), "직업과 갈래별 전직 변경 시험")
for key, trial in trials.items():
    check(trial["loan"] and trial["goal"] and trial["short"], f"{key} 시험 내용")
    for sid in trial["loan"]:
        spell = spells[sid]
        check((spell["branch"] or spell["class"]) == key, f"{key} 대여 마법 {sid}")

for sid, tier in {"s009":4, "s010":4, "s020":5, "s024":5, "s029":5, "s030":5, "s036":6, "s121":7}.items():
    check(spells[sid]["circle"] == tier, f"{sid} 사용 조건")
for spell in spells.values():
    if "lightning" in (spell["recipe"] or spell["elements"]):
        check(spell["circle"] >= 4, spell["name"])
check(sum(s["access"] != "item" for s in spells.values()) == 146, "장비 주문 12개 보류")

print("성장 기획표 검사 통과 — 45레벨, 44점, 24스탯, 9서클, 마법 146종, 특기 9개, 전직 시험 16개",
      file=sys.stderr if args.html else sys.stdout)

if args.html:
    page = Path(__file__).with_name("progression.html").read_text(encoding="utf-8")
    tables = [load("circles"), jobs, {"spells": list(spells.values())}, tree]
    payload = json.dumps(tables, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    check(page.count("<script>") == 1, "미리보기 스크립트 위치")
    source = f'<script type="application/json" id="source">{payload}</script>'
    sys.stdout.buffer.write(page.replace("<script>", source + "\n<script>").encode("utf-8"))
