"""성장 기획표의 수량과 참조 관계를 검사한다. 실행은 python3 docs/check_progression.py"""

import argparse
import json
import math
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
xp = [row["xp"] for row in circles.values()]
check(xp[0] == 0 and all(a < b for a, b in zip(xp, xp[1:])), "누적 경험치")
check([row["statPoints"] for row in circles.values()] == [0] + [2] * 8, "승급당 2점, 총 16점")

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
        count = sum(common.values()) + 2 + len(by_owner[key])  # 깃든 장비 하나만 활성화
        if key in branches:
            count += len(by_owner[job["class"]])
        check(count == (73 if key == "origin" else 78), f"{key} 최종 사용 가능 마법")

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

# 고유 효과도 장비의 두 효과 중 한 자리를 쓴다.
equipment = load("equipment")
items = index(equipment, "items", 30)
slots = {"staff", "offhand", "robe", "gloves", "boots", "charm"}
check({item["slot"] for item in items.values()} == slots, "장비 여섯 칸")
forms = [f["id"] for f in load("forms")["forms"] if f["workshop"]]
check(Counter(i["form"] for i in items.values() if "form" in i) == Counter(forms), "형태별 지팡이")
for key, g in gear.items():
    check(items[key]["circle"] == 4 and items[key]["name"] == g["name"], f"{key} 깃든 장비")
    check(elements[g["element"]]["gear"] == key, f"{key} 장비 속성")
stats = set("cost cast crit reaction stagger reach mastery regen sense chain armor debris "
            "move tenacity haste weather onHitMana".split()) | {f"resist.{e}" for e in basic}
for key, item in items.items():
    fields = item["stats"]
    check(item["circle"] in circles and item["source"], f"{key} 획득 조건")
    check(1 <= len(fields) + ("passive" in item) <= 2, f"{key} 효과 수")
    check("armor" not in fields or item["slot"] == "robe", f"{key} 방어력")
    resist = sum(stat.startswith("resist.") for stat in fields)
    check(not resist or (resist == 1 and item["slot"] in {"robe", "boots", "charm"}), f"{key} 속성 방어")
    if "form" in item:
        check(item["slot"] == "staff" and fields["cost"] == [15, 0], f"{key} 형태별 마력 감소")
    for stat, pair in fields.items():
        check(stat in stats and isinstance(pair, list) and len(pair) == 2, f"{key} {stat}")
        check(all(type(n) in (float, int) and math.isfinite(n) and n >= 0 for n in pair), f"{key} {stat} 값")
materials = {m["id"] for m in load("materials")["materials"]}
check(len(equipment["upgrades"]) == 3, "강화 세 단계")
for step, cost in enumerate(equipment["upgrades"], 1):
    check(cost and cost.keys() <= materials, f"{step}단계 재료")
    check(all(type(n) is int and n > 0 for n in cost.values()), f"{step}단계 수량")

print("성장 기획표 검사 통과 — 9서클, 16점, 마법 158종(일반 78·원소 73), 특기 9개, 시험 16개, 장비 30종",
      file=sys.stderr if args.html else sys.stdout)

if args.html:
    page = Path(__file__).with_name("progression.html").read_text(encoding="utf-8")
    tables = [load("circles"), jobs, {"spells": list(spells.values())}, tree, equipment]
    payload = json.dumps(tables, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    check(page.count("<script>") == 1, "미리보기 스크립트 위치")
    source = f'<script type="application/json" id="source">{payload}</script>'
    sys.stdout.buffer.write(page.replace("<script>", source + "\n<script>").encode("utf-8"))
