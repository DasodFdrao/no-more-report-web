#!/usr/bin/env python3
"""生成 OKR 工作台人工测试数据集。基准日期默认为今天，可用 --date 覆盖。"""

from __future__ import annotations

import argparse
import json
import re
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent

DEFAULT_AREAS = [
    {"id": "area-work", "name": "事业", "icon": "mdi-briefcase-outline", "color": "#4f46e5"},
    {"id": "area-health", "name": "健康", "icon": "mdi-heart-pulse", "color": "#059669"},
    {"id": "area-parenting", "name": "育儿", "icon": "mdi-baby-carriage", "color": "#ea580c"},
    {"id": "area-life", "name": "生活", "icon": "mdi-home-outline", "color": "#db2777"},
]


def d(offset: int, base: date) -> str:
    return (base + timedelta(days=offset)).isoformat()


def rule(freq: str, *, weekdays=None, day=1, interval=1, time="") -> str:
    return json.dumps(
        {"freq": freq, "weekdays": weekdays or [], "day": day, "interval": interval, "time": time},
        ensure_ascii=False, separators=(",", ":"),
    )


def kr(kid, year, name, area, goal_id, goal_name, no, status, progress, review=False):
    return {
        "id": kid, "year": year, "name": name, "area": area,
        "goalId": goal_id, "goalName": goal_name, "krNo": no,
        "status": status, "progress": progress, "monthlyReview": review,
    }


def task(tid, no, title, kr_id, status, *, priority="🌟🌟🌟", due="", done="",
         project="", code="", note="", ttype="专项任务", cycle="", checklist=None, last=""):
    return {
        "id": tid, "no": no, "title": title, "project": project, "projectCode": code,
        "krId": kr_id, "status": status, "priority": priority, "dueDate": due,
        "doneDate": done, "note": note, "type": ttype, "cycleRule": cycle,
        "checklist": checklist or [], "lastCompletedAt": last,
    }


def review(rid, year, month, kr_id, goal, result, analysis, next_goal=""):
    return {
        "id": rid, "year": year, "month": month, "krId": kr_id,
        "goal": goal, "result": result, "analysis": analysis, "nextGoal": next_goal,
    }


def snapshot(year, years, areas, items, tasks, reviews):
    return {
        "schemaVersion": 1, "defaultYear": year, "years": years,
        "areas": areas, "items": items, "tasks": tasks, "reviews": reviews,
    }


# 主数据集：覆盖 KR/任务/复盘/统计/领域管理等常规人工用例
def build_main(base: date):
    areas = DEFAULT_AREAS + [
        {"id": "area-test", "name": "测试领域", "icon": "mdi-laptop", "color": "#0891b2"}
    ]
    items = [
        kr("kr-m01", 2026, "数据-进行中高进度KR", "事业", "O-T1", "测试目标一", "KR1", "进行中", 80),
        kr("kr-m02", 2026, "数据-进行中低进度KR", "事业", "O-T1", "测试目标一", "KR2", "进行中", 20, True),
        kr("kr-m03", 2026, "数据-已完成KR", "健康", "O-T2", "测试目标二", "KR1", "已完成", 100, True),
        kr("kr-m04", 2026, "数据-未开始KR", "育儿", "", "", "KR3", "未开始", 0),
        kr("kr-m05", 2026, "数据-已取消KR", "生活", "O-T3", "测试目标三", "KR1", "已取消", 35),
        kr("kr-m06", 2026, "数据-自定义领域KR", "测试领域", "O-T4", "测试目标四", "KR1", "进行中", 50),
        kr("kr-m07", 2026, "数据-无目标分组KR", "事业", "", "", "KR4", "进行中", 60),
        kr("kr-m08", 2025, "数据-去年已完成KR", "事业", "O-OLD", "去年目标", "KR1", "已完成", 100, True),
        kr("kr-m09", 2027, "数据-明年未开始KR", "健康", "O-NEXT", "明年目标", "KR1", "未开始", 0),
    ]
    tasks = [
        task("t-m01", "TST-001", "数据-今天到期专项任务", "kr-m01", "待开始",
             priority="🌟🌟🌟🌟", due=d(0, base), project="测试项目", code="TST", note="FOC-001/TSK-018"),
        task("t-m02", "TST-002", "数据-昨天逾期进行中任务", "kr-m01", "进行中",
             priority="🌟🌟🌟🌟🌟", due=d(-1, base), project="测试项目", code="TST", note="逾期红标"),
        task("t-m03", "T-001", "数据-明天到期任务", "kr-m02", "待开始", due=d(1, base), note="不应进聚焦"),
        task("t-m04", "T-002", "数据-已完成带清单任务", "kr-m03", "已完成", due=d(0, base),
             done=d(0, base), checklist=[
                 {"text": "子项一", "done": True},
                 {"text": "子项二", "done": False},
                 {"text": "子项三", "done": False},
             ], note="清单进度 1/3"),
        task("t-m05", "T-003", "数据-临时任务无KR", "", "待开始", due=d(0, base), note="DASH-008/TSK-013"),
        task("t-m06", "T-004", "数据-已取消任务", "kr-m05", "已取消", due=d(0, base), note="TSK-009 恢复"),
        task("t-m07", "T-005", "数据-每天循环任务", "kr-m03", "待开始",
             ttype="循环任务", cycle=rule("daily"), note="无截止日，聚焦触发"),
        task("t-m08", "T-006", "数据-每周一三五循环", "kr-m06", "待开始",
             ttype="循环任务", cycle=rule("weekdays", weekdays=[1, 3, 5]), note="CYC-004"),
        task("t-m09", "T-007", "数据-每月15号循环", "kr-m06", "待开始",
             ttype="循环任务", cycle=rule("monthly", day=15), note="CYC-005"),
        task("t-m10", "T-008", "数据-每3天循环带时间点", "kr-m06", "待开始",
             ttype="循环任务", cycle=rule("every_n_days", interval=3, time="09:00"), note="CYC-006/007"),
        task("t-m11", "T-009", "数据-每周循环有截止日", "kr-m04", "待开始",
             due=d(0, base), ttype="循环任务", cycle=rule("weekly", weekdays=[1]), note="有截止日进聚焦"),
    ]
    reviews = [
        review("r-m01", 2026, 1, "kr-m01", "月度目标", "已完成", "分析一", "下月目标一"),
        review("r-m02", 2026, 2, "kr-m01", "月度目标", "", "只有分析没有结果", ""),
        review("r-m03", 2026, 12, "kr-m01", "本月目标", "部分完成", "分析三", ""),
    ]
    return snapshot(2026, [2025, 2026, 2027], areas, items, tasks, reviews)


# 空数据集：验证空状态提示
def build_empty():
    return snapshot(2026, [2026], [dict(a) for a in DEFAULT_AREAS], [], [], [])


# 边界数据集：进度两极、进行中重点截断、编号递增、频率边界
def build_boundary(base: date):
    items = [
        kr(f"kr-b{i:02d}", 2026, f"边界-进行中KR{i:02d}", "事业", "O-B", "边界目标", f"KR{i}",
           "进行中", i * 12) for i in range(1, 9)
    ]
    items += [
        kr("kr-b09", 2026, "边界-零进度KR", "健康", "", "", "KR9", "未开始", 0),
        kr("kr-b10", 2026, "边界-满进度KR", "健康", "", "", "KR10", "已完成", 100),
    ]
    tasks = [
        task("t-b01", "T-016", "边界-无代号任务用于递增", "kr-b01", "待开始", note="新建后应为 T-017"),
        task("t-b02", "BXG-001", "边界-代号任务用于递增", "kr-b02", "待开始",
             project="边界项目", code="BXG", note="新建 BXG 应为 BXG-002"),
        task("t-b03", "T-018", "边界-高优先级任务", "kr-b03", "待开始",
             priority="🌟🌟🌟🌟", due=d(0, base)),
        task("t-b04", "T-019", "边界-清单全完成", "kr-b04", "待开始", checklist=[
            {"text": "A", "done": True}, {"text": "B", "done": True},
        ], note="清单进度 100%"),
    ]
    return snapshot(2026, [2026], [dict(a) for a in DEFAULT_AREAS], items, tasks, [])


# 异常安全集：XSS、超长文本、特殊字符、异常规则、非法频率与数值
def build_edge(base: date):
    areas = [dict(a) for a in DEFAULT_AREAS] + [
        {"id": "area-xss", "name": "<img src=x onerror=alert(1)>", "icon": "mdi-laptop", "color": "#dc2626"}
    ]
    items = [
        kr("kr-e01", 2026, "<script>alert('xss')</script>", "事业", "O-E", "异常目标", "KR1", "未开始", 0),
        kr("kr-e02", 2026, "边界" + "长" * 500 + "文本", "事业", "O-E", "异常目标", "KR2", "未开始", 0),
        kr("kr-e03", 2026, "数据-特殊字符KR", "健康", "O-E", "异常目标", "KR3", "进行中", 40),
    ]
    tasks = [
        task("t-e01", "T-001", "<script>alert('task')</script>", "kr-e01", "待开始", due=d(0, base)),
        task("t-e02", "T-002", "特殊字符 😀 \"引号\" <尖括号> & 符号", "kr-e03", "待开始", due=d(0, base)),
        task("t-e03", "T-003", "异常循环规则任务", "kr-e03", "待开始", ttype="循环任务", cycle="{broken"),
        task("t-e04", "T-004", "非法频率循环任务", "kr-e03", "待开始",
             ttype="循环任务", cycle=json.dumps({"freq": "yearly", "weekdays": [], "day": 99, "interval": 0, "time": "99:99"})),
    ]
    reviews = [
        review("r-e01", 2026, 3, "kr-e01", "<b>目标</b>", "<img src=x onerror=alert(1)>", "分析"),
    ]
    return snapshot(2026, [2026], areas, items, tasks, reviews)


# 旧版兼容集：无 areas、无 nextGoal、标题带【项目】前缀、超范围进度、小写代号
def build_legacy():
    return {
        "schemaVersion": 0,
        "defaultYear": 2026,
        "years": [2026],
        "items": [
            kr("kr-l01", 2026, "旧版-超范围进度KR", "事业", "", "", "KR1", "进行中", 150),
            kr("kr-l02", 2026, "旧版-负进度KR", "新领域", "", "", "KR2", "未开始", -20),
        ],
        "tasks": [
            task("t-l01", "T-001", "【旧项目】旧版标题带项目前缀", "kr-l01", "待开始", code="bxg"),
            task("t-l02", "T-002", "旧版-无清单字段任务", "kr-l02", "待开始"),
        ],
        "reviews": [
            {"id": "r-l01", "year": 2026, "month": 1, "krId": "kr-l01",
             "goal": "旧目标", "result": "旧结果", "analysis": "旧分析"},
        ],
    }


# 模拟导入时的规范化，输出会被改写的字段，避免误判为缺陷
def normalize_report(data: dict) -> list[str]:
    notes = []
    if "areas" not in data:
        notes.append("缺少 areas：导入后自动生成 4 个默认领域，并为 KR 中出现的新领域补建记录")
    for item in data.get("items", []):
        p = item.get("progress")
        if isinstance(p, (int, float)) and not 0 <= p <= 100:
            notes.append(f"KR「{item.get('name')}」进度 {p} 导入后钳制为 {max(0, min(100, round(p)))}")
    for t in data.get("tasks", []):
        code = t.get("projectCode", "")
        fixed = re.sub(r"[^A-Z]", "", str(code).upper())[:3]
        if code != fixed:
            notes.append(f"任务「{t.get('title')}」代号 {code!r} → {fixed!r}")
        m = re.match(r"^【([^】]+)】\s*", t.get("title", ""))
        if m:
            notes.append(f"任务标题「{t.get('title')}」导入后拆分为 project={m.group(1)!r}，title={t.get('title')[m.end():]!r}")
        c = t.get("cycleRule", "")
        if c:
            try:
                parsed = json.loads(c)
                if parsed.get("freq") not in ("daily", "weekly", "weekdays", "monthly", "every_n_days"):
                    notes.append(f"任务「{t.get('title')}」频率 {parsed.get('freq')!r} 读取时回退为 每天")
                if parsed.get("day", 1) > 31 or parsed.get("interval", 1) < 1:
                    notes.append(f"任务「{t.get('title')}」day/interval 越界，读取时钳制")
            except json.JSONDecodeError:
                notes.append(f"任务「{t.get('title')}」cycleRule 非合法 JSON，读取时回退为默认规则")
    for rv in data.get("reviews", []):
        if "nextGoal" not in rv:
            notes.append(f"{rv.get('month')} 月复盘缺少 nextGoal，导入后补为空串")
    return notes


def main():
    ap = argparse.ArgumentParser(description="生成人工功能测试数据集")
    ap.add_argument("--date", default=date.today().isoformat(), help="基准日期 YYYY-MM-DD，默认今天")
    args = ap.parse_args()
    base = date.fromisoformat(args.date)

    datasets = {
        "01-main-dataset.json": build_main(base),
        "02-empty-dataset.json": build_empty(),
        "03-boundary-dataset.json": build_boundary(base),
        "04-edge-dataset.json": build_edge(base),
        "05-legacy-dataset.json": build_legacy(),
    }

    print(f"基准日期（今天）：{base.isoformat()}\n")
    for filename, data in datasets.items():
        path = ROOT / filename
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        counts = f"KR {len(data.get('items', []))} / 任务 {len(data.get('tasks', []))} / 复盘 {len(data.get('reviews', []))} / 领域 {len(data.get('areas', []))}"
        print(f"[生成] {filename}  ({counts})")
        for note in normalize_report(data):
            print(f"        导入规范化：{note}")

    (ROOT / "invalid-json.txt").write_text("{broken", encoding="utf-8")
    (ROOT / "invalid-schema.json").write_text('{"hello": "world"}', encoding="utf-8")
    print("\n[生成] invalid-json.txt / invalid-schema.json（用于 DAT-003 / DAT-004）")


if __name__ == "__main__":
    main()
