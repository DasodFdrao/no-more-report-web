#!/usr/bin/env python3
"""按工作台导入边界校验快照 JSON，并输出业务一致性提示。"""

import json
import re
import sys
from pathlib import Path

TOP_KEYS = ("dataVersion", "defaultYear", "years", "areas", "goals", "projects", "keyResults", "tasks")
ARRAY_KEYS = ("years", "areas", "goals", "projects", "keyResults", "tasks")
STATUSES = {"未开始", "进行中", "已完成", "已取消"}
TASK_TYPES = {"专项任务", "循环任务"}
FREQS = {"daily", "weekly", "weekdays", "monthly", "every_n_days"}
ICONS = {
    "mdi-briefcase-outline", "mdi-heart-pulse", "mdi-baby-carriage", "mdi-home-outline",
    "mdi-book-open-variant", "mdi-laptop", "mdi-dumbbell", "mdi-sprout", "mdi-palette",
    "mdi-account-group", "mdi-cash", "mdi-airplane", "mdi-food", "mdi-cart-outline",
    "mdi-music", "mdi-gamepad-variant-outline", "mdi-car-outline", "mdi-camera-outline",
    "mdi-school", "mdi-timer-outline",
}
COLORS = {
    "#4f46e5", "#059669", "#ea580c", "#db2777", "#0891b2", "#7c3aed", "#ca8a04",
    "#dc2626", "#0d9488", "#16a34a", "#65a30d", "#0284c7", "#2563eb", "#9333ea",
    "#c026d3", "#e11d48", "#d97706", "#a16207", "#475569", "#9a3412",
}


def is_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def check_cycle_rule(rule):
    if not isinstance(rule, dict):
        return "cycleRule 必须是对象"
    if rule.get("freq") not in FREQS:
        return "cycleRule.freq 取值非法"
    weekdays = rule.get("weekdays")
    days = rule.get("days")
    interval = rule.get("interval")
    time = rule.get("time")
    if not isinstance(weekdays, list) or not all(is_int(n) and 1 <= n <= 7 for n in weekdays):
        return "cycleRule.weekdays 必须是 1–7 的整数数组"
    if not isinstance(days, list) or not all(is_int(n) and 0 <= n <= 31 for n in days):
        return "cycleRule.days 必须是 0–31 的整数数组"
    if not is_int(interval) or not 1 <= interval <= 1000:
        return "cycleRule.interval 必须是 1–1000 的整数"
    if not isinstance(time, str):
        return "cycleRule.time 必须是字符串"
    if rule["freq"] == "weekdays" and not weekdays:
        return "weekdays 频率必须至少选择一个星期"
    if rule["freq"] == "monthly" and not days:
        return "monthly 频率必须至少选择一个日期"
    return None


def check_name(name, label, errors):
    if not isinstance(name, str) or not name.strip():
        errors.append(f"{label} 名称不能为空")
        return
    if re.search(r"[\u200b-\u200d\ufeff\r\n\t]", name):
        errors.append(f"{label} 名称含非法字符")
    width = sum(2 if ord(ch) > 127 else 1 for ch in name)
    if width > 50:
        errors.append(f"{label} 名称超过 25 个字：{name}")


def validate(data):
    errors = []
    warnings = []
    if not isinstance(data, dict):
        return ["顶层必须是 JSON 对象"], warnings
    for key in TOP_KEYS:
        if key not in data:
            errors.append(f"缺少顶层字段 {key}")
    for key in ARRAY_KEYS:
        if key in data and not isinstance(data[key], list):
            errors.append(f"{key} 必须是数组")
    if errors:
        return errors, warnings

    if data["dataVersion"] != 1 or isinstance(data["dataVersion"], bool):
        errors.append("dataVersion 必须为 1")
    default_year = data["defaultYear"]
    if not is_int(default_year):
        errors.append("defaultYear 必须为整数")
    if not all(is_int(y) for y in data["years"]):
        errors.append("years 元素必须为数字")
    if is_int(default_year) and default_year not in data["years"]:
        errors.append(f"defaultYear {default_year} 不在 years 中")

    all_ids = set()

    def unique_id(item_id, label):
        if not isinstance(item_id, str) or not item_id:
            errors.append(f"{label} 缺少字符串 id")
            return
        if item_id in all_ids:
            errors.append(f"id 重复：{item_id}")
        all_ids.add(item_id)

    area_ids = set()
    area_letters = set()
    for i, area in enumerate(data["areas"]):
        label = f"areas[{i}]"
        if not isinstance(area, dict):
            errors.append(f"{label} 必须是对象")
            continue
        unique_id(area.get("id"), label)
        area_ids.add(area.get("id"))
        letter = area.get("letter")
        if not isinstance(letter, str) or not re.fullmatch(r"[A-Z]", letter):
            errors.append(f"{label}.letter 必须是单个 A–Z 大写字母")
        elif letter in area_letters:
            errors.append(f"{label}.letter 重复：{letter}")
        else:
            area_letters.add(letter)
        check_name(area.get("name"), label, errors)
        if area.get("icon") not in ICONS:
            warnings.append(f"{label}.icon 不在图标池中，界面可能无法正确显示")
        if area.get("color") not in COLORS:
            warnings.append(f"{label}.color 不在颜色池中，界面可能无法正确显示")

    goal_ids = set()
    goals_by_id = {}
    for i, goal in enumerate(data["goals"]):
        label = f"goals[{i}]"
        if not isinstance(goal, dict):
            errors.append(f"{label} 必须是对象")
            continue
        unique_id(goal.get("id"), label)
        goal_ids.add(goal.get("id"))
        goals_by_id[goal.get("id")] = goal
        if goal.get("areaId") not in area_ids:
            errors.append(f"{label}.areaId 不存在于 areas：{goal.get('areaId')}")
        check_name(goal.get("name"), label, errors)
        area = next((a for a in data["areas"] if isinstance(a, dict) and a.get("id") == goal.get("areaId")), None)
        expected = f"O-{area['letter']}" if area and isinstance(area.get("letter"), str) else None
        if expected and not isinstance(goal.get("code"), str):
            errors.append(f"{label}.code 必须是字符串")
        elif expected and not re.fullmatch(rf"{expected}\d+", goal["code"]):
            warnings.append(f"{label}.code 与领域代号不匹配：期望 {expected}<序号>，实际 {goal['code']}")

    project_ids = set()
    project_codes = set()
    for i, project in enumerate(data["projects"]):
        label = f"projects[{i}]"
        if not isinstance(project, dict):
            errors.append(f"{label} 必须是对象")
            continue
        unique_id(project.get("id"), label)
        project_ids.add(project.get("id"))
        code = project.get("code")
        if not isinstance(code, str) or not re.fullmatch(r"[A-Z]{2,3}", code):
            errors.append(f"{label}.code 必须是 2–3 位大写字母")
        elif code in project_codes:
            errors.append(f"{label}.code 重复：{code}")
        else:
            project_codes.add(code)
        check_name(project.get("name"), label, errors)

    kr_ids = set()
    for i, kr in enumerate(data["keyResults"]):
        label = f"keyResults[{i}]"
        if not isinstance(kr, dict):
            errors.append(f"{label} 必须是对象")
            continue
        unique_id(kr.get("id"), label)
        kr_ids.add(kr.get("id"))
        if kr.get("goalId") not in goal_ids:
            errors.append(f"{label}.goalId 不存在于 goals：{kr.get('goalId')}")
        if kr.get("status") not in STATUSES:
            errors.append(f"{label}.status 取值非法：{kr.get('status')}")
        check_name(kr.get("name"), label, errors)
        goal = goals_by_id.get(kr.get("goalId"))
        if goal and isinstance(goal.get("code"), str) and isinstance(kr.get("code"), str):
            if not re.fullmatch(rf"{re.escape(goal['code'])}-KR\d+", kr["code"]):
                warnings.append(f"{label}.code 与目标编号不匹配：{kr['code']}")
        reviews = kr.get("reviews")
        if not isinstance(reviews, list):
            errors.append(f"{label}.reviews 必须是数组")
        else:
            months = set()
            for j, review in enumerate(reviews):
                rlabel = f"{label}.reviews[{j}]"
                if not isinstance(review, dict):
                    errors.append(f"{rlabel} 必须是对象")
                    continue
                unique_id(review.get("id"), rlabel)
                year, month = review.get("year"), review.get("month")
                if not is_int(year):
                    errors.append(f"{rlabel}.year 必须是整数")
                if not is_int(month) or not 1 <= month <= 12:
                    errors.append(f"{rlabel}.month 必须是 1–12 的整数")
                key = (year, month)
                if key in months:
                    errors.append(f"{label}.reviews 存在重复年月 {year}-{month}")
                months.add(key)

    prefix_max = {}
    for task in data["tasks"]:
        if isinstance(task, dict) and isinstance(task.get("code"), str):
            match = re.fullmatch(r"([A-Z]{2,3}|T)-(\d+)", task["code"])
            if match:
                prefix, seq = match.group(1), int(match.group(2))
                prefix_max[prefix] = max(prefix_max.get(prefix, 0), seq)
    used_codes = set()
    for i, task in enumerate(data["tasks"]):
        label = f"tasks[{i}]"
        if not isinstance(task, dict):
            errors.append(f"{label} 必须是对象")
            continue
        unique_id(task.get("id"), label)
        task_type = task.get("type")
        if task_type not in TASK_TYPES:
            errors.append(f"{label}.type 取值非法：{task_type}")
        if task.get("status") not in STATUSES:
            errors.append(f"{label}.status 取值非法：{task.get('status')}")
        if task.get("krId") and task["krId"] not in kr_ids:
            errors.append(f"{label}.krId 不存在于 keyResults：{task['krId']}")
        if task.get("projectId") and task["projectId"] not in project_ids:
            errors.append(f"{label}.projectId 不存在于 projects：{task['projectId']}")
        checklist = task.get("checklist")
        if not isinstance(checklist, list):
            errors.append(f"{label}.checklist 必须是数组")
        elif any(not isinstance(item, dict) or not isinstance(item.get("text"), str)
                 or not isinstance(item.get("done"), bool) for item in checklist):
            errors.append(f"{label}.checklist 元素须为 {{text: string, done: boolean}}")
        if task_type == "循环任务":
            err = check_cycle_rule(task.get("cycleRule"))
            if err:
                errors.append(f"{label}.{err}")
            if task.get("checklist") != []:
                warnings.append(f"{label} 循环任务的 checklist 应为空数组")
        elif task_type == "专项任务":
            if task.get("cycleRule") is not None:
                warnings.append(f"{label} 专项任务的 cycleRule 应为 null")
        check_name(task.get("title"), label, errors)
        code = task.get("code")
        if not isinstance(code, str) or not code:
            errors.append(f"{label}.code 必须是非空字符串")
        elif code in used_codes:
            errors.append(f"{label}.code 重复：{code}")
        used_codes.add(code)
        expected_prefix = ""
        if task.get("projectId"):
            expected_prefix = next((p.get("code") for p in data["projects"]
                                    if isinstance(p, dict) and p.get("id") == task["projectId"]), "T")
        else:
            expected_prefix = "T"
        if isinstance(code, str) and not code.startswith(f"{expected_prefix}-"):
            warnings.append(f"{label}.code 前缀与项目不符：期望 {expected_prefix}-，实际 {code}")
        if task_type == "专项任务" and isinstance(checklist, list) and checklist and is_int(task.get("progress")):
            expected_progress = round(sum(1 for item in checklist if item.get("done")) / len(checklist) * 100)
            if task["progress"] != expected_progress:
                warnings.append(f"{label}.progress 与清单勾选比例不一致：期望 {expected_progress}，实际 {task['progress']}")
    return errors, warnings


def main():
    if len(sys.argv) != 2:
        print("用法：python3 validate_snapshot.py <快照JSON路径>")
        return 2
    path = Path(sys.argv[1])
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"读取或解析失败：{exc}")
        return 1
    errors, warnings = validate(data)
    if isinstance(data, dict) and all(isinstance(data.get(k), list) for k in ARRAY_KEYS):
        print("统计：" + "，".join(
            f"{k}={len(data[k])}" for k in ("areas", "goals", "projects", "keyResults", "tasks")
        ))
    for warning in warnings:
        print(f"[提示] {warning}")
    for error in errors:
        print(f"[错误] {error}")
    if errors:
        print(f"校验未通过：{len(errors)} 项错误，该文件不能导入工作台。")
        return 1
    print("校验通过：该文件符合工作台导入要求，仍需用户手动导入。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
