# 更新日志

## v1.1.0

### 新功能

- Markdown 模式可拖拽分割线，自由调整编辑区与预览区比例
- Markdown 代码块语法高亮，支持 Python、C/C++、Java、JavaScript、TypeScript、Go、Rust、SQL 等 20+ 语言
- 字号与行距弹窗滑块调节，字号范围 10–32px，行距范围 0.6–3.0，设置自动持久化（替代旧版四档切换）
- 自动换行开关，长文本无需水平滚动
- 撤销 / 重做（Ctrl+Z / Ctrl+Y）
- Markdown 模式编辑区与预览区按比例同步滚动
- 文件拖入窗口自动新建文稿并读取内容，支持 .txt、.md、.json、.py、.js 等常见格式
- 导出文件后自动定位到下载目录

## v1.0.1

### 改进

- 合并编辑器重复渲染逻辑，提升可维护性
- 使用 useMemo 缓存行数计算，优化长文本性能
- 使用 useRef 替代 document.querySelector 同步行号滚动
- preload 文件写入操作增加 try-catch 错误处理

## v1.0.0

- 纯文本编辑器，即开即写
- Markdown 双模式，左右分栏实时预览
- 多文稿管理（新建、切换、删除）
- 自动保存至 localStorage
- 行号显示
- 字号切换（14 / 16 / 18 / 20px）
- 一键导出 .txt / .md 文件（Ctrl+S）
- 暗色模式适配
- Markdown 渲染 XSS 防护（DOMPurify）
