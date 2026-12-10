#!/usr/bin/env python3
"""生成「工作台（本地版）」的测试数据集备份（主数据 + 3 份互斥前置专用备份）。

用法：python3 docs/test/testdata/generate_testdata.py

日期按运行当天相对生成（today / 昨天 / 逾期 N 天 / 明天），
保证「今日聚焦」每次导入后都有足量与足类任务，并覆盖执行清单中全部未勾选用例的前置数据。
输出：
- 01-rich-dataset.json：主数据集，覆盖绝大多数测试场景
- 02-focus-empty-special.json：今日聚焦专项任务组为空（FOC-005）
- 03-no-areas.json：领域与目标均为空（KR-003 缺领域 / 两者都缺）
- 04-areas-no-goals.json：有领域但无目标（KR-003 缺目标）
"""

import json
from datetime import date, timedelta
from pathlib import Path

TODAY = date.today()
YEAR = TODAY.year
MONTH = TODAY.month
PREV_YEAR, PREV_MONTH = (YEAR - 1, 12) if MONTH == 1 else (YEAR, MONTH - 1)
NEXT_YEAR, NEXT_MONTH = (YEAR + 1, 1) if MONTH == 12 else (YEAR, MONTH + 1)
WEEKDAY = TODAY.isoweekday()  # 1=周一 ... 7=周日
DOM = TODAY.day
MONDAY = TODAY - timedelta(days=WEEKDAY - 1)

PRIORITIES = {
    1: "🌟",
    2: "🌟🌟",
    3: "🌟🌟🌟",
    4: "🌟🌟🌟🌟",
    5: "🌟🌟🌟🌟🌟",
}


def iso(offset_days=0, base=None):
    return (base or TODAY + timedelta(days=offset_days)).isoformat()


def checklist(*specs):
    return [{"text": text, "done": done} for text, done in specs]


def progress_of(items):
    if not items:
        return 0
    return round(sum(1 for item in items if item["done"]) / len(items) * 100)


def review(rid, year, month, result, goal=None, progress=0):
    return {
        "id": rid,
        "year": year,
        "month": month,
        "goal": goal if goal is not None else f"完成 {month} 月阶段目标",
        "result": result,
        "analysis": "按计划推进，无明显阻塞" if result else "",
        "progress": progress,
    }


def next_goal_review(rid, goal, progress=0):
    """下月目标直接记在下月复盘的「当月目标」中，不重复填写"""
    return review(rid, NEXT_YEAR, NEXT_MONTH, "", goal, progress)


areas = [
    {"id": "area-work", "name": "事业", "letter": "W", "icon": "mdi-briefcase-outline", "color": "#4f46e5"},
    {"id": "area-health", "name": "健康", "letter": "H", "icon": "mdi-heart-pulse", "color": "#059669"},
    {"id": "area-learning", "name": "学习", "letter": "L", "icon": "mdi-book-open-variant", "color": "#0891b2"},
    {"id": "area-life", "name": "生活", "letter": "F", "icon": "mdi-home-outline", "color": "#ea580c"},
    {"id": "area-money", "name": "财务", "letter": "M", "icon": "mdi-cash", "color": "#ca8a04"},
    {"id": "area-edu", "name": "育儿", "letter": "E", "icon": "mdi-baby-carriage", "color": "#db2777"},
    {"id": "area-growth", "name": "🌱 成长", "letter": "G", "icon": "mdi-sprout", "color": "#0d9488"},
    # 无目标的领域：用于 KR-003 缺目标与新增 KR 时目标下拉为空的验收
    {"id": "area-empty", "name": "待规划", "letter": "Z", "icon": "mdi-timer-outline", "color": "#475569"},
]

goals = [
    {"id": "goal-w1", "year": YEAR, "areaId": "area-work", "code": "O-W1", "name": "完成年度核心产品"},
    {"id": "goal-w2", "year": YEAR, "areaId": "area-work", "code": "O-W2", "name": "提升交付与协作效率"},
    {"id": "goal-h1", "year": YEAR, "areaId": "area-health", "code": "O-H1", "name": "养成健康生活习惯"},
    {"id": "goal-l1", "year": YEAR, "areaId": "area-learning", "code": "O-L1", "name": "建立持续学习体系"},
    {"id": "goal-f1", "year": YEAR, "areaId": "area-life", "code": "O-F1", "name": "优化居家与家庭事务"},
    {"id": "goal-m1", "year": YEAR, "areaId": "area-money", "code": "O-M1", "name": "稳健管理个人财务"},
    # 育儿 E：同年多目标（GOAL-011）+ 跨年目标（GOAL-012）+ 多领域过滤（KR-005）
    {"id": "goal-e1", "year": YEAR, "areaId": "area-edu", "code": "O-E1", "name": "科学育儿与习惯养成"},
    {"id": "goal-e2", "year": YEAR, "areaId": "area-edu", "code": "O-E2", "name": "高质量亲子陪伴"},
    {"id": "goal-e1-next", "year": YEAR + 1, "areaId": "area-edu", "code": "O-E1", "name": "入园年度准备"},
    {"id": "goal-g1", "year": YEAR, "areaId": "area-growth", "code": "O-G1", "name": "持续沉淀成长复盘"},
    # 历史年份目标：用于 KR-012 年份范围与 OKR-009 年份切换统计
    {"id": "goal-w1-prev", "year": YEAR - 1, "areaId": "area-work", "code": "O-W1", "name": "完成上一年度产品目标"},
    {"id": "goal-h1-prev", "year": YEAR - 1, "areaId": "area-health", "code": "O-H1", "name": "保持规律运动作息"},
]

projects = [
    {"id": "proj-nme", "name": "no-more-expiry", "code": "NME"},
    {"id": "proj-web", "name": "工作台改版", "code": "WEB"},
    {"id": "proj-fit", "name": "健身计划", "code": "FIT"},
    {"id": "proj-std", "name": "学习成长", "code": "STD"},
    # 无任务项目：用于 PROJ-010 验证筛选下拉包含无任务项目
    {"id": "proj-new", "name": "待启动项目", "code": "NEW"},
]

kr_defs = [
    # 已复盘且已填下月「当月目标」（FOC-007 不应提醒）
    ("kr-w1-1", "O-W1-KR1", "goal-w1", "发布 3 个应用", "进行中", 60, [
        review("rev-w1-1-p", PREV_YEAR, PREV_MONTH, "完成第 2 个应用内测", "完成第 3 个应用发布", 40),
        review("rev-w1-1-c", YEAR, MONTH, "第 3 个应用进入灰度", f"完成 {MONTH} 月阶段目标", 60),
        next_goal_review("rev-w1-1-next", "下月完成正式发布与复盘", 60),
    ]),
    # 已复盘但缺下月「当月目标」（FOC-007 应提醒）
    ("kr-w1-2", "O-W1-KR2", "goal-w1", "完成年度技术方案", "进行中", 40, [
        review("rev-w1-2-c", YEAR, MONTH, "完成架构评审"),
    ]),
    ("kr-w2-1", "O-W2-KR1", "goal-w2", "代码评审覆盖全部 PR", "已完成", 100, [
        review("rev-w2-1-p", PREV_YEAR, PREV_MONTH, "评审覆盖率 90%", "保持全量评审", 90),
        review("rev-w2-1-c", YEAR, MONTH, "评审覆盖率 100%", "维持规范", 100),
    ]),
    ("kr-w2-2", "O-W2-KR2", "goal-w2", "自动化测试覆盖率达标", "未开始", 0, []),
    ("kr-h1-1", "O-H1-KR1", "goal-h1", "体重降至 70kg", "进行中", 35, [
        review("rev-h1-1-p", PREV_YEAR, PREV_MONTH, "下降 1.5kg", "继续控制晚餐", 20),
    ]),
    ("kr-h1-2", "O-H1-KR2", "goal-h1", "每周运动 3 次", "进行中", 50, [
        review("rev-h1-2-p", PREV_YEAR, PREV_MONTH, "平均每周 2.5 次", "提升至每周 3 次", 35),
    ]),
    ("kr-l1-1", "O-L1-KR1", "goal-l1", "读完 12 本书", "进行中", 25, [
        review("rev-l1-1-p", PREV_YEAR, PREV_MONTH, "读完 3 本", "下月再读 2 本", 15),
    ]),
    ("kr-l1-2", "O-L1-KR2", "goal-l1", "完成 Flutter 进阶课程", "已取消", 10, [
        review("rev-l1-2-p", PREV_YEAR, PREV_MONTH, "完成 2 章", "暂停该课程", 10),
    ]),
    ("kr-f1-1", "O-F1-KR1", "goal-f1", "每月整理一次居家收纳", "未开始", 0, []),
    ("kr-f1-2", "O-F1-KR2", "goal-f1", "完成家庭年度体检", "进行中", 20, []),
    ("kr-m1-1", "O-M1-KR1", "goal-m1", "建立月度收支台账", "进行中", 75, [
        review("rev-m1-1-c", YEAR, MONTH, "连续 9 个月记账", None, 75),
        next_goal_review("rev-m1-1-next", "补齐年度汇总", 75),
    ]),
    ("kr-m1-2", "O-M1-KR2", "goal-m1", "应急储备金达标", "未开始", 0, []),
    # 育儿 E 当年 3 个 KR（O-E1 两条、O-E2 一条，GOAL-011 数量差异）
    ("kr-e1-1", "O-E1-KR1", "goal-e1", "读完 6 本育儿书", "进行中", 30, []),
    ("kr-e1-2", "O-E1-KR2", "goal-e1", "建立规律作息", "未开始", 0, []),
    ("kr-e2-1", "O-E2-KR1", "goal-e2", "每周亲子活动 1 次", "进行中", 50, []),
    ("kr-e1-next", "O-E1-KR1", "goal-e1-next", "完成入园材料准备", "未开始", 0, []),
    ("kr-g1-1", "O-G1-KR1", "goal-g1", "沉淀月度成长复盘", "未开始", 0, []),
    # 超长关键结果名称：导入态压力数据，直接观察卡片渲染（SEC-004）
    ("kr-g1-long", "O-G1-KR2", "goal-g1", "超长关键结果名称测试" * 50, "未开始", 0, []),
    # 上一年度 KR：用于 OKR-009 年份切换统计与 KR-012 年份范围（2025）
    ("kr-w1-prev-1", "O-W1-KR1", "goal-w1-prev", "上线 2 个应用", "已完成", 100, [
        review("rev-w1-prev-11", YEAR - 1, 11, "完成第 2 个应用内测", None, 85),
        review("rev-w1-prev-12", YEAR - 1, 12, "全部正式上线", "进入维护期", 100),
    ]),
    ("kr-w1-prev-2", "O-W1-KR2", "goal-w1-prev", "完成架构升级", "已完成", 100, []),
    ("kr-h1-prev-1", "O-H1-KR1", "goal-h1-prev", "每周跑步 2 次", "进行中", 60, [
        review("rev-h1-prev-12", YEAR - 1, 12, "全年累计 90 次", "保持每周 2 次", 60),
    ]),
]

goal_year_by_id = {goal["id"]: goal["year"] for goal in goals}
key_results = [
    {
        "id": rid,
        "year": goal_year_by_id[goal_id],
        "name": name,
        "goalId": goal_id,
        "code": code,
        "status": status,
        "progress": progress,
        "monthlyReview": any(
            r["year"] == YEAR and r["month"] == MONTH and bool(r["result"].strip()) for r in reviews
        ),
        "reviews": reviews,
    }
    for rid, code, goal_id, name, status, progress, reviews in kr_defs
]

project_by_id = {p["id"]: p for p in projects}
seq_by_prefix = {}
tasks = []


def add_task(tid, title, *, project_id="", kr_id="", status="未开始", priority=3,
             due_offset=None, due_date=None, done_date=None, progress=0, note="",
             items=None, task_type="专项任务", cycle_rule=None, start_date="",
             last_completed_at=""):
    prefix = project_by_id[project_id]["code"] if project_id else "T"
    seq_by_prefix[prefix] = seq_by_prefix.get(prefix, 0) + 1
    code = f"{prefix}-{seq_by_prefix[prefix]:03d}"
    is_cycle = task_type == "循环任务"
    checklist_items = [] if is_cycle else checklist(*(items or []))
    if checklist_items:
        progress = progress_of(checklist_items)
    tasks.append({
        "id": tid,
        "code": code,
        "title": title,
        "projectId": project_id,
        "krId": kr_id,
        "status": status if not (is_cycle and status == "已完成") else "未开始",
        "progress": 0 if is_cycle else progress,
        "priority": PRIORITIES[priority],
        "startDate": start_date if is_cycle else "",
        "dueDate": "" if is_cycle else (due_date if due_date is not None else (iso(due_offset) if due_offset is not None else "")),
        "doneDate": "" if is_cycle else (done_date if done_date is not None else (iso() if status == "已完成" else "")),
        "note": note,
        "type": task_type,
        "cycleRule": cycle_rule if is_cycle else None,
        "checklist": checklist_items,
        "lastCompletedAt": last_completed_at if is_cycle else "",
    })


def cycle(freq, weekdays=None, days=None, interval=1, time=""):
    return {"freq": freq, "weekdays": weekdays or [], "days": days or [1], "interval": interval, "time": time}


# 一、今日聚焦 · 专项任务（逾期 5 条 + 今天到期 13 条，覆盖 1~5 星、清单、备注、关联组合）
add_task("task-focus-sp-01", "修复发布阻塞的登录缺陷", project_id="proj-nme", kr_id="kr-w1-1",
         status="进行中", priority=5, due_offset=-7, note="阻塞发版，最高优先级",
         items=[("定位根因", True), ("提交修复", False), ("回归验证", False)])
add_task("task-focus-sp-02", "补齐工作台接口文档", project_id="proj-web", kr_id="kr-w1-2",
         status="未开始", priority=4, due_offset=-5,
         items=[("整理字段表", False), ("补充异常码", False), ("评审定稿", False), ("归档", False)])
add_task("task-focus-sp-03", "确认体检报告异常指标", kr_id="kr-h1-1",
         status="进行中", priority=5, due_offset=-3, progress=40, note="需预约复查")
add_task("task-focus-sp-04", "核对上月账单分类", project_id="proj-std", kr_id="kr-m1-1",
         status="未开始", priority=3, due_offset=-2,
         items=[("导出流水", True), ("核对分类", True)])
add_task("task-focus-sp-05", "提交季度报销单据",
         status="进行中", priority=4, due_offset=-1, note="已逾期 1 天",
         items=[("收集发票", True), ("填写表单", True), ("提交审批", False)])

add_task("task-focus-sp-06", "完成应用灰度发布", project_id="proj-nme", kr_id="kr-w1-1",
         status="未开始", priority=5, due_offset=0,
         items=[("构建产物", True), ("灰度 10%", False), ("观察日志", False), ("全量发布", False)])
add_task("task-focus-sp-07", "重构数据导入校验模块", project_id="proj-web", kr_id="kr-w1-2",
         status="进行中", priority=5, due_offset=0,
         items=[("拆分校验函数", True), ("补充边界用例", True), ("联调导入页", False), ("代码评审", False), ("合入主干", False)])
add_task("task-focus-sp-08", "完成力量训练下肢组", project_id="proj-fit", kr_id="kr-h1-2",
         status="未开始", priority=4, due_offset=0,
         items=[("热身", False), ("深蹲 4 组", False), ("拉伸", False)])
add_task("task-focus-sp-09", "撰写技术分享提纲", project_id="proj-std", kr_id="kr-l1-1",
         status="进行中", priority=4, due_offset=0, progress=70, note="本周内完成初稿")
add_task("task-focus-sp-10", "整理书桌与文件柜", kr_id="kr-f1-1",
         status="未开始", priority=3, due_offset=0,
         items=[("清空桌面", True), ("归类纸质文件", False)])
add_task("task-focus-sp-11", "更新应急储备金计划", kr_id="kr-m1-2",
         status="进行中", priority=3, due_offset=0, progress=15)
add_task("task-focus-sp-12", "回复客户反馈邮件",
         status="未开始", priority=2, due_offset=0,
         items=[("汇总问题", True), ("撰写回复", False), ("确认发送", False)])
add_task("task-focus-sp-13", "预约家庭年度体检", kr_id="kr-f1-2",
         status="进行中", priority=1, due_offset=0, progress=80)
add_task("task-focus-sp-14", "补充循环任务自动化用例", project_id="proj-web", kr_id="kr-w2-2",
         status="进行中", priority=5, due_offset=0, note="高优先级且无逾期",
         items=[("梳理频率矩阵", True), ("编写断言", False)])
add_task("task-focus-sp-15", "记录今日饮食与体重", project_id="proj-fit", kr_id="kr-h1-1",
         status="未开始", priority=4, due_offset=0,
         items=[("晨起称重", True), ("午餐记录", True), ("晚餐记录", False), ("汇总", False)])
add_task("task-focus-sp-16", "整理读书笔记", project_id="proj-std", kr_id="kr-l1-1",
         status="未开始", priority=2, due_offset=0,
         items=[("摘录金句", False)])
add_task("task-focus-sp-17", "同步项目里程碑给团队", project_id="proj-nme",
         status="进行中", priority=3, due_offset=0, progress=10, note="有项目无关键结果")
add_task("task-focus-sp-18", "核对月度预算执行", kr_id="kr-m1-1",
         status="未开始", priority=4, due_offset=0,
         items=[("统计支出", True), ("对比预算", True), ("标记超支", True)], note="有关键结果无项目")

# 二、今日聚焦 · 循环任务（daily / weekdays / weekly / monthly / every_n_days 全部命中今天）
other_weekday = (WEEKDAY % 7) + 1
other_dom = (DOM % 28) + 1
add_task("task-focus-cy-01", "每天喝水 2L",
         priority=4, task_type="循环任务", cycle_rule=cycle("daily"), start_date=iso(-60))
add_task("task-focus-cy-02", "每日 30 分钟运动", project_id="proj-fit", kr_id="kr-h1-2",
         status="进行中", priority=5, task_type="循环任务", cycle_rule=cycle("daily"), start_date=iso(-30))
add_task("task-focus-cy-03", "晨间站会与任务确认", project_id="proj-nme", kr_id="kr-w1-1",
         priority=4, task_type="循环任务", cycle_rule=cycle("weekdays", weekdays=[WEEKDAY]), start_date=iso(-40))
add_task("task-focus-cy-04", "整理今日待办清单",
         status="进行中", priority=3, task_type="循环任务", cycle_rule=cycle("weekdays", weekdays=[WEEKDAY]), start_date=iso(-20))
add_task("task-focus-cy-05", "每周居家整理", kr_id="kr-f1-1",
         priority=3, task_type="循环任务", cycle_rule=cycle("weekly"), start_date=iso(-30))
add_task("task-focus-cy-06", "每周技术复盘", project_id="proj-std", kr_id="kr-l1-1",
         status="进行中", priority=2, task_type="循环任务", cycle_rule=cycle("weekly"),
         start_date=iso(-30), last_completed_at=iso(base=MONDAY - timedelta(days=7)))
add_task("task-focus-cy-07", "月度收支核对", kr_id="kr-m1-1",
         priority=4, task_type="循环任务", cycle_rule=cycle("monthly", days=[DOM]), start_date=iso(-40))
add_task("task-focus-cy-08", "每两天背 20 个单词",
         priority=5, task_type="循环任务", cycle_rule=cycle("every_n_days", interval=2), start_date=iso(-6))

# 三、排除项（不进今日聚焦：未来、无到期日、已完成、已取消、循环规则未命中）
add_task("task-excl-01", "准备下周版本发布清单", project_id="proj-web", kr_id="kr-w1-2",
         priority=3, due_offset=1)
add_task("task-excl-02", "安排周末长跑", project_id="proj-fit", kr_id="kr-h1-2",
         status="进行中", priority=4, due_offset=2)
add_task("task-excl-03", "阅读 Flutter 源码笔记", project_id="proj-std", kr_id="kr-l1-1",
         priority=2, due_offset=7)
add_task("task-excl-04", "整理家庭相册", kr_id="kr-f1-2", priority=3)
add_task("task-excl-05", "梳理长期职业方向", priority=5, status="进行中", progress=30)
add_task("task-excl-06", "提交上一版应用审核", project_id="proj-nme", kr_id="kr-w1-1",
         status="已完成", priority=5, due_offset=0,
         items=[("打包", True), ("上传", True)])
add_task("task-excl-07", "完成月度力量训练计划", project_id="proj-fit", kr_id="kr-h1-2",
         status="已完成", priority=4, due_offset=-2, done_date=iso(-2), progress=100)
add_task("task-excl-08", "暂停旧版埋点改造", project_id="proj-web", kr_id="kr-w2-2",
         status="已取消", priority=3, due_offset=0)
add_task("task-excl-09", "取消的纸质订阅", status="已取消", priority=2, due_offset=-3)
add_task("task-excl-10", "每月月中大扫除", kr_id="kr-f1-1", priority=3,
         task_type="循环任务", cycle_rule=cycle("monthly", days=[other_dom]), start_date=iso(-40))
add_task("task-excl-11", "每三天检查冰箱食材", priority=4,
         task_type="循环任务", cycle_rule=cycle("every_n_days", interval=3), start_date=iso(-1))
add_task("task-excl-12", "今日已完成打卡", priority=5,
         task_type="循环任务", cycle_rule=cycle("daily"), start_date=iso(-10), last_completed_at=iso())
add_task("task-excl-13", "下周启动的晨读", priority=3,
         task_type="循环任务", cycle_rule=cycle("daily"), start_date=iso(3))
add_task("task-excl-14", "本周已提交的周报", kr_id="kr-l1-1", priority=3,
         task_type="循环任务", cycle_rule=cycle("weekly"), start_date=iso(-30), last_completed_at=iso(base=MONDAY))
add_task("task-excl-15", "处理下月会议室预订", priority=1, due_offset=3,
         items=[("确认日程", False), ("发送邀约", False)])

# 四、未勾选用例补充数据：历史年份、超长文本、emoji 中文
add_task("task-prev-01", "上线上一年度第二个应用", project_id="proj-nme", kr_id="kr-w1-prev-1",
         status="已完成", priority=5, due_date=iso(base=date(YEAR - 1, 12, 18)),
         done_date=iso(base=date(YEAR - 1, 12, 18)))
add_task("task-prev-02", "完成上一年度数据库迁移", kr_id="kr-w1-prev-2",
         status="已完成", priority=4, due_date=iso(base=date(YEAR - 1, 12, 25)),
         done_date=iso(base=date(YEAR - 1, 12, 25)))
add_task("task-sec-long", "超长标题压力测试" * 70, kr_id="kr-g1-long",
         priority=3, note="导入态压力数据：验证卡片在 500 字符标题下不破版（SEC-004）")
add_task("task-sec-emoji", "🌱 成长打卡：整理本月收获", kr_id="kr-g1-1",
         priority=3, note="含 emoji 与中文，验证正常保存与显示（SEC-005）",
         items=[("写总结", True), ("列下月计划", False)])

snapshot = {
    "dataVersion": 1,
    "defaultYear": YEAR,
    "years": [YEAR - 1, YEAR, YEAR + 1, YEAR + 2],
    "areas": areas,
    "goals": goals,
    "projects": projects,
    "keyResults": key_results,
    "tasks": tasks,
}

# 与 src/stores/okr.ts getFocusTasks 同口径的统计，便于导入前核对
focus = [
    t for t in tasks
    if t["status"] in ("未开始", "进行中")
    and (
        bool(t["dueDate"] and t["dueDate"] <= iso())
        if t["type"] == "专项任务"
        else bool(
            t["cycleRule"]
            and not (t["lastCompletedAt"] and t["lastCompletedAt"][:10] == iso())
            and not (t["startDate"] and iso() < t["startDate"][:10])
            and (
                t["cycleRule"]["freq"] == "daily"
                or (t["cycleRule"]["freq"] == "weekdays" and WEEKDAY in t["cycleRule"]["weekdays"])
                or (t["cycleRule"]["freq"] == "monthly" and (DOM in t["cycleRule"]["days"] or (0 in t["cycleRule"]["days"] and DOM == 31)))
                or (t["cycleRule"]["freq"] == "weekly" and (not t["lastCompletedAt"] or t["lastCompletedAt"][:10] < MONDAY.isoformat()))
                or (t["cycleRule"]["freq"] == "every_n_days" and ((TODAY - date.fromisoformat(t["startDate"][:10])).days % t["cycleRule"]["interval"] == 0))
            )
        )
    )
]
high = [t for t in focus if t["priority"].count("🌟") >= 4]

out_dir = Path(__file__).parent
focus_ids = {t["id"] for t in focus if t["type"] == "专项任务"}


def write_backup(name, data):
    path = out_dir / name
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return path


# FOC-005：把到期专项任务全部标记为已完成，今日聚焦专项任务组即显示「暂无任务」
empty_special = json.loads(json.dumps(snapshot))
for task in empty_special["tasks"]:
    if task["id"] in focus_ids:
        task["status"] = "已完成"
        task["doneDate"] = iso()
        for item in task["checklist"]:
            item["done"] = True
        task["progress"] = progress_of(task["checklist"])

# KR-003：缺领域 / 两者都缺，以及有领域但无目标
no_areas = {
    "dataVersion": 1, "defaultYear": YEAR, "years": [YEAR],
    "areas": [], "goals": [], "projects": [], "keyResults": [], "tasks": []
}
areas_no_goals = {**no_areas, "areas": areas}

paths = [
    write_backup("01-rich-dataset.json", snapshot),
    write_backup("02-focus-empty-special.json", empty_special),
    write_backup("03-no-areas.json", no_areas),
    write_backup("04-areas-no-goals.json", areas_no_goals),
]
print("已生成：" + "、".join(p.name for p in paths))
print(f"日期基准：{iso()}（星期{WEEKDAY}，{MONTH} 月 {DOM} 日）")
print(f"年份 {snapshot['years']}；领域 {len(areas)} / 目标 {len(goals)} / 项目 {len(projects)} / 关键结果 {len(key_results)} / 任务 {len(tasks)}")
print(
    "今日聚焦："
    f"{len(focus)} 条（专项 {sum(t['type'] == '专项任务' for t in focus)}、"
    f"循环 {sum(t['type'] == '循环任务' for t in focus)}、高优先级 {len(high)}）"
)
print("优先级分布（今日聚焦）：" + " / ".join(
    f"{n}星 {sum(t['priority'].count('🌟') == n for t in focus)}" for n in range(1, 6)
))
print(f"排除项：{len(tasks) - len(focus)} 条；任务编号唯一：{len({t['code'] for t in tasks}) == len(tasks)}")
