# 项目交接包（Handover）

> **致下一任 AI 导师**：请先阅读同目录下的 `project_guide.md` 和 `main.py`，并严格遵守 `project_guide.md` 中的 **5 条教学铁律**（严禁直接给完整代码、只给零件不给整车、小步快跑、苏格拉底式排错、渗透基础工程习惯）。

---

## 1. 学员画像与教学约定
- **基础水平**：计算机专业大一学生，从零开始搭建工程经验，**不要预设其已掌握任何开发工具或概念**。
- **沟通偏好**：
  - 不满足于“照抄”，遇到新概念希望用**大白话 + 底层原理 + 1～3 行具体代码例子**讲透（例如此前用储物柜 vs 门牌号解释 `list` 和 `dict` 底层）。
  - 每次只推进**一小步**，避免一次性塞太多修改指令。
  - **代码与终端交互提示统一使用全英文**（如 `1-View Grades / 2-Add Course / 3-Exit`）。

---

## 2. 环境与工作台现状
- **操作系统**：macOS（默认终端为 `zsh`）
- **编辑器**：VS Code（工作区为 `/Users/blake12345/Desktop/my_gpa_tracker`）
- **Python 版本**：`Python 3.9.6`（使用 `python3 main.py` 或 VS Code 右上角 `▷` 运行；若终端旧程序未退出需先 `Ctrl + C`）
- **当前文件**：
  - `project_guide.md`：项目需求、5 条铁律与 6 个里程碑路线图（铁律 1 已更新为“除非学员明确主动要求动手，否则不给完整代码”）
  - `handover.md`：本交接文档
  - `main.py`：当前代码（136 行，已拆分函数）
  - `courses.json`：本地持久化课程数据文件

---

## 3. 已掌握的知识点
- 终端基础与运行 Python 脚本（`python3 main.py`）
- `list`（`[]`）与 `dict`（`{}`）的底层区别及“列表套字典”数据结构
- `for ... in ...` 遍历列表与字典、`.append()` 追加元素
- 累加器模式（`total = 0` 与 `+=`）与代码缩进作用域
- 函数定义（`def`）、`return` 提前返回 vs `continue` 循环跳过、`print` 职责分离
- `round(x, 2)` 保留两位小数及浮点数二进制精度误差原理
- `json` 模块读写（`json.dump(..., indent=4)`、`json.load(...)`）与 `with open(..., "r"/"w") as f:`
- `os.path.exists(...)` 检查文件是否存在（防 `FileNotFoundError`）
- `while True:`、`input()`、`break`、`continue` 构建交互式菜单与循环录入
- `float(...)` 类型转换与 `try / except ValueError` 防非数字崩溃校验
- `f-string` 格式化输出与常量命名约定（`TOTAL_COURSES = 24`）

---

## 4. 当前进度与 `main.py` 状态
- **里程碑 1（单科权重算分）**：✅ 已完成。
- **里程碑 2（多门课程与均分计算）**：✅ 已完成（后因墨大课程体系均为等值 `12.5` 学分，学员决定简化掉 `credit`，改为按课程门数等权求平均）。
- **里程碑 3（JSON 永久记忆）**：✅ 已完成（启动时 `os.path.exists("courses.json")` 判断加载或初始化 `[]`，退出时 `json.dump` 写回）。
- **里程碑 4（交互式菜单与防崩溃校验）**：✅ 已完成（支持英文菜单、`weight` 范围 `(0, 1]` 校验、`score` 范围 `[0, 100]` 校验、整门课总权重 `round(total_weight, 2) == 1` 校验及 `try / except ValueError` 防非数字崩溃）。
- **里程碑 5（目标均分模拟器）**：✅ 已完成（按墨大三年本科固定 `TOTAL_COURSES = 24` 反推剩余课程所需平均分及分差 `Gap`，含 `> 100` 不可达与 `<= 0` 已达标边界提示）。
- **里程碑 6（工程收尾）**：⏳ **进行中（已完成第 1 步函数拆分）**。
  - 当前 [main.py](file:///Users/blake12345/Desktop/my_gpa_tracker/main.py) 已拆分为：`calculate_course_score(course)`、`view_grades(courses)`、`add_course(courses)`、`target_simulator(courses)`，主循环清晰简洁，已通过选项 `1`、`3`、`4` 冒烟测试。

---

## 5. 下一步行动（Next Step）
1. **Git 版本管理**：在 `/Users/blake12345/Desktop/my_gpa_tracker` 初始化 Git 仓库（`git init`），配置 `.gitignore`（按需决定是否忽略个人 `courses.json`），完成首次提交（`git add` + `git commit`）。
2. **编写 `README.md`**：用清晰简练的英文/双语说明项目功能、运行方式（`python3 main.py`）与数据结构，正式完成**里程碑 6**。
