import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import hljs from 'highlight.js/lib/core'
import hljsPython from 'highlight.js/lib/languages/python'
import hljsC from 'highlight.js/lib/languages/c'
import hljsCpp from 'highlight.js/lib/languages/cpp'
import hljsJava from 'highlight.js/lib/languages/java'
import hljsJavascript from 'highlight.js/lib/languages/javascript'
import hljsCsharp from 'highlight.js/lib/languages/csharp'
import hljsGo from 'highlight.js/lib/languages/go'
import hljsSql from 'highlight.js/lib/languages/sql'
import hljsTypescript from 'highlight.js/lib/languages/typescript'
import hljsRust from 'highlight.js/lib/languages/rust'
import hljsRuby from 'highlight.js/lib/languages/ruby'
import hljsSwift from 'highlight.js/lib/languages/swift'
import hljsKotlin from 'highlight.js/lib/languages/kotlin'
import hljsPhp from 'highlight.js/lib/languages/php'
import hljsPerl from 'highlight.js/lib/languages/perl'
import hljsLua from 'highlight.js/lib/languages/lua'
import hljsScala from 'highlight.js/lib/languages/scala'
import hljsR from 'highlight.js/lib/languages/r'
import hljsDart from 'highlight.js/lib/languages/dart'
import hljsBash from 'highlight.js/lib/languages/bash'
import hljsDos from 'highlight.js/lib/languages/dos'
import hljsPowershell from 'highlight.js/lib/languages/powershell'
import hljsJson from 'highlight.js/lib/languages/json'
import hljsYaml from 'highlight.js/lib/languages/yaml'
import hljsXml from 'highlight.js/lib/languages/xml'
import hljsCss from 'highlight.js/lib/languages/css'
import hljsMarkdown from 'highlight.js/lib/languages/markdown'
import hljsPlaintext from 'highlight.js/lib/languages/plaintext'

hljs.registerLanguage('python', hljsPython)
hljs.registerLanguage('c', hljsC)
hljs.registerLanguage('cpp', hljsCpp)
hljs.registerLanguage('java', hljsJava)
hljs.registerLanguage('javascript', hljsJavascript)
hljs.registerLanguage('csharp', hljsCsharp)
hljs.registerLanguage('go', hljsGo)
hljs.registerLanguage('sql', hljsSql)
hljs.registerLanguage('typescript', hljsTypescript)
hljs.registerLanguage('rust', hljsRust)
hljs.registerLanguage('ruby', hljsRuby)
hljs.registerLanguage('swift', hljsSwift)
hljs.registerLanguage('kotlin', hljsKotlin)
hljs.registerLanguage('php', hljsPhp)
hljs.registerLanguage('perl', hljsPerl)
hljs.registerLanguage('lua', hljsLua)
hljs.registerLanguage('scala', hljsScala)
hljs.registerLanguage('r', hljsR)
hljs.registerLanguage('dart', hljsDart)
hljs.registerLanguage('bash', hljsBash)
hljs.registerLanguage('shell', hljsBash)
hljs.registerLanguage('sh', hljsBash)
hljs.registerLanguage('cmd', hljsDos)
hljs.registerLanguage('bat', hljsDos)
hljs.registerLanguage('dos', hljsDos)
hljs.registerLanguage('powershell', hljsPowershell)
hljs.registerLanguage('ps1', hljsPowershell)
hljs.registerLanguage('json', hljsJson)
hljs.registerLanguage('yaml', hljsYaml)
hljs.registerLanguage('yml', hljsYaml)
hljs.registerLanguage('xml', hljsXml)
hljs.registerLanguage('html', hljsXml)
hljs.registerLanguage('css', hljsCss)
hljs.registerLanguage('markdown', hljsMarkdown)
hljs.registerLanguage('plaintext', hljsPlaintext)
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightActiveLine } from '@codemirror/view'
import { history, defaultKeymap, historyKeymap } from '@codemirror/commands'
import { markdown as cmMarkdown, markdownLanguage } from '@codemirror/lang-markdown'
import {
  loadNotes,
  getActiveNote,
  createNote,
  updateNote,
  deleteNote,
  switchNote,
  saveActiveId,
  type Note,
  type EditMode,
} from '../stores/notes'
import './index.css'

// 配置 marked 使用 highlight.js
marked.use({
  renderer: {
    code({ text, lang }: { text: string; lang?: string }) {
      const language = lang && hljs.getLanguage(lang) ? lang : 'plaintext'
      const highlighted = hljs.highlight(text, { language }).value
      return `<pre><code class="hljs language-${language}">${highlighted}</code></pre>`
    },
  },
})

const FONT_SIZE_KEY = 'plain-text-fontsize'
const WORD_WRAP_KEY = 'plain-text-wordwrap'
const LINE_HEIGHT_KEY = 'plain-text-lineheight'

function loadFontSize(): number {
  const saved = localStorage.getItem(FONT_SIZE_KEY)
  if (saved) {
    const n = parseInt(saved, 10)
    if (n >= 10 && n <= 32) return n
  }
  return 18
}

function loadWordWrap(): boolean {
  const saved = localStorage.getItem(WORD_WRAP_KEY)
  return saved !== 'false'
}

function loadLineHeight(): number {
  const saved = localStorage.getItem(LINE_HEIGHT_KEY)
  if (saved) {
    const n = parseFloat(saved)
    if (n >= 0.6 && n <= 3.0) return n
  }
  return 1.2
}

const baseTheme = EditorView.theme({
  '&': { height: '100%' },
  '&.cm-focused': { outline: 'none' },
})

export default function Editor() {
  const [note, setNote] = useState<Note | null>(null)
  const [showDrawer, setShowDrawer] = useState(false)
  const [notes, setNotes] = useState<Note[]>([])
  const [fontSize, setFontSize] = useState(loadFontSize)
  const [wordWrap, setWordWrap] = useState(loadWordWrap)
  const [lineHeight, setLineHeight] = useState(loadLineHeight)
  const [showSettings, setShowSettings] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const dragCountRef = useRef(0)
  const cmRef = useRef<HTMLDivElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const noteIdRef = useRef<string>('')
  const syncingScroll = useRef(false)
  const [mdSplit, setMdSplit] = useState(50)
  const draggingRef = useRef(false)

  useEffect(() => {
    const active = getActiveNote()
    if (!active) return
    setNote(active)
    noteIdRef.current = active.id
    setNotes(loadNotes())
    return () => {
      clearTimeout(saveTimerRef.current)
      viewRef.current?.destroy()
    }
  }, [])

  // 监听 ZTools 文件打开
  useEffect(() => {
    window.ztools.onPluginEnter?.(({ type, payload }: { type: string; payload?: { path: string }[] }) => {
      if (type !== 'files' || !payload?.length) return
      for (const file of payload) {
        try {
          const content = window.services.readFile(file.path)
          const ext = file.path.split('.').pop()?.toLowerCase()
          const mdExts = ['md', 'markdown']
          const mode: EditMode = mdExts.includes(ext ?? '') ? 'markdown' : 'text'
          const newNote = createNote(content, mode)
          setNote(newNote)
          noteIdRef.current = newNote.id
          setNotes(loadNotes())
        } catch { /* ignore unreadable files */ }
      }
    })
  }, [])

  const debouncedSave = useCallback((id: string, content: string) => {
    clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      updateNote(id, { content })
      setNotes(loadNotes())
    }, 300)
  }, [])

  const handleChange = useCallback((v: EditorView) => {
    const content = v.state.doc.toString()
    setNote(prev => prev ? { ...prev, content } : null)
    if (noteIdRef.current) {
      debouncedSave(noteIdRef.current, content)
    }
  }, [debouncedSave])

  const cmTheme = useMemo(
    () => EditorView.theme({
      '&': { fontSize: `${fontSize}px` },
      '.cm-scroller': { lineHeight: `${lineHeight}` },
    }),
    [fontSize, lineHeight]
  )

  const wrapExtension = useMemo(
    () => wordWrap ? EditorView.lineWrapping : [],
    [wordWrap]
  )

  // 创建 / 重建 CodeMirror
  useEffect(() => {
    if (!cmRef.current || !note) return
    viewRef.current?.destroy()

    const state = EditorState.create({
      doc: note.content,
      extensions: [
        baseTheme,
        cmTheme,
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        wrapExtension,
        history(),
        cmMarkdown({ base: markdownLanguage }),
        keymap.of([
          ...defaultKeymap,
          ...historyKeymap,
          { key: 'Mod-s', run: () => { handleExport(); return true } },
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) handleChange(update.view)
        }),
        EditorView.theme({ '&': { color: 'rgba(0,0,0,0.75)' } }),
      ],
    })

    viewRef.current = new EditorView({ state, parent: cmRef.current })
    setTimeout(() => viewRef.current?.focus(), 50)

    return () => { viewRef.current?.destroy(); viewRef.current = null }
  }, [note?.id, note?.mode, fontSize, lineHeight, wordWrap])

  // 切换文稿时同步内容
  useEffect(() => {
    const view = viewRef.current
    if (!view || !note) return
    const current = view.state.doc.toString()
    if (current !== note.content) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: note.content } })
    }
    noteIdRef.current = note.id
  }, [note])

  // Markdown 模式下编辑区和预览区同步滚动
  useEffect(() => {
    if (note?.mode !== 'markdown') return
    const view = viewRef.current
    const preview = previewRef.current
    if (!view || !preview) return

    const scroller = view.scrollDOM

    const syncToPreview = () => {
      if (syncingScroll.current) return
      syncingScroll.current = true
      const max = scroller.scrollHeight - scroller.clientHeight
      const ratio = max > 0 ? scroller.scrollTop / max : 0
      preview.scrollTop = ratio * (preview.scrollHeight - preview.clientHeight)
      requestAnimationFrame(() => { syncingScroll.current = false })
    }

    const syncToEditor = () => {
      if (syncingScroll.current) return
      syncingScroll.current = true
      const max = preview.scrollHeight - preview.clientHeight
      const ratio = max > 0 ? preview.scrollTop / max : 0
      scroller.scrollTop = ratio * (scroller.scrollHeight - scroller.clientHeight)
      requestAnimationFrame(() => { syncingScroll.current = false })
    }

    scroller.addEventListener('scroll', syncToPreview)
    preview.addEventListener('scroll', syncToEditor)
    return () => {
      scroller.removeEventListener('scroll', syncToPreview)
      preview.removeEventListener('scroll', syncToEditor)
    }
  }, [note?.mode, note?.id, fontSize, lineHeight])

  const handleExport = () => {
    if (!note) return
    const content = viewRef.current?.state.doc.toString() ?? note.content
    try {
      const ext = note.mode === 'markdown' ? '.md' : '.txt'
      const outputPath = window.services.writeTextFile(content, ext)
      if (outputPath) window.ztools.shellShowItemInFolder(outputPath)
    } catch {
      window.ztools.showNotification('文件保存出错了！')
    }
  }

  const handleNewNote = () => {
    const newNote = createNote()
    setNote(newNote)
    noteIdRef.current = newNote.id
    setNotes(loadNotes())
    setShowDrawer(false)
    setTimeout(() => viewRef.current?.focus(), 50)
  }

  const handleSwitchNote = (id: string) => {
    const switched = switchNote(id)
    if (switched) {
      setNote(switched)
      noteIdRef.current = switched.id
      setShowDrawer(false)
      setTimeout(() => viewRef.current?.focus(), 50)
    }
  }

  const handleDeleteNote = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setDeleteId(id)
  }

  const confirmDelete = () => {
    if (!deleteId) return
    deleteNote(deleteId)
    const updatedNotes = loadNotes()
    setNotes(updatedNotes)
    if (note?.id === deleteId) {
      if (updatedNotes.length > 0) {
        saveActiveId(updatedNotes[0].id)
        setNote(updatedNotes[0])
      } else {
        const newNote = createNote()
        setNote(newNote)
        setNotes(loadNotes())
      }
    }
    setDeleteId(null)
  }

  const handleToggleMode = () => {
    if (!note) return
    const newMode: EditMode = note.mode === 'text' ? 'markdown' : 'text'
    updateNote(note.id, { mode: newMode })
    setNote(prev => prev ? { ...prev, mode: newMode } : null)
  }

  const handleToggleWrap = () => {
    setWordWrap(prev => {
      const next = !prev
      localStorage.setItem(WORD_WRAP_KEY, String(next))
      return next
    })
  }

  const handleFontSize = (size: number) => {
    setFontSize(size)
    localStorage.setItem(FONT_SIZE_KEY, String(size))
  }

  const handleLineHeight = (lh: number) => {
    setLineHeight(lh)
    localStorage.setItem(LINE_HEIGHT_KEY, String(lh))
  }

  const handleDividerDown = (e: React.MouseEvent) => {
    e.preventDefault()
    draggingRef.current = true
    const mdView = (e.currentTarget as HTMLElement).parentElement!
    const onStart = (moveE: MouseEvent) => {
      if (!draggingRef.current) return
      const rect = mdView.getBoundingClientRect()
      const pct = ((moveE.clientX - rect.left) / rect.width) * 100
      setMdSplit(Math.min(80, Math.max(20, pct)))
    }
    const onEnd = () => {
      draggingRef.current = false
      document.removeEventListener('mousemove', onStart)
      document.removeEventListener('mouseup', onEnd)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    document.addEventListener('mousemove', onStart)
    document.addEventListener('mouseup', onEnd)
  }

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    if (!e.dataTransfer.types.includes('Files')) return
    dragCountRef.current++
    setDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    const related = e.relatedTarget as Node | null
    if (related && e.currentTarget.contains(related)) return
    dragCountRef.current = 0
    setDragOver(false)
  }

  const handleFileDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragCountRef.current = 0
    setDragOver(false)
    const files = e.dataTransfer.files
    if (!files.length) return
    for (const file of files) {
      const filePath = (file as any).path as string | undefined
      let content: string
      if (filePath) {
        content = window.services.readFile(filePath)
      } else {
        content = await file.text()
      }
      if (!content) continue
      const ext = (filePath || file.name).split('.').pop()?.toLowerCase()
      const mode: EditMode = ext === 'md' || ext === 'markdown' ? 'markdown' : 'text'
      const newNote = createNote(content, mode)
      setNote(newNote)
      noteIdRef.current = newNote.id
      setNotes(loadNotes())
    }
  }

  const formatTime = (ts: number) => {
    const now = Date.now()
    const diff = now - ts
    if (diff < 60000) return '刚刚'
    if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`
    const d = new Date(ts)
    return `${d.getMonth() + 1}/${d.getDate()}`
  }

  if (!note) return null

  const mdHtml = note.mode === 'markdown'
    ? DOMPurify.sanitize(marked(viewRef.current?.state.doc.toString() ?? note.content) as string)
    : ''

  return (
    <div className="editor"
      onDragEnter={handleDragEnter}
      onDragOver={e => e.preventDefault()}
      onDragLeave={handleDragLeave}
      onDrop={handleFileDrop}
    >
      <div className="editor-main">
        {note.mode === 'markdown' ? (
          <div className="editor-md-view">
            <div className="editor-cm-wrapper" ref={cmRef} style={{ width: `${mdSplit}%` }} />
            <div className="editor-md-divider" onMouseDown={handleDividerDown} />
            <div ref={previewRef} className="editor-md-preview" style={{ width: `${100 - mdSplit}%` }} dangerouslySetInnerHTML={{ __html: mdHtml }} />
          </div>
        ) : (
          <div className="editor-cm-wrapper" ref={cmRef} />
        )}

        {/* 浮动底栏 */}
        <div className="editor-toolbar">
          <button className="editor-toolbar-btn" onClick={() => setShowDrawer(true)} title="文稿列表">☰</button>
          <div className="editor-toolbar-sep" />
          <button className="editor-toolbar-btn" onClick={handleNewNote} title="新建文稿">＋</button>
          <div className="editor-toolbar-sep" />
          <button
            className={`editor-toolbar-btn ${note.mode === 'markdown' ? 'active' : ''}`}
            onClick={handleToggleMode}
            title={note.mode === 'markdown' ? '切换纯文本' : '切换 Markdown'}
          >M↓</button>
          <div className="editor-toolbar-sep" />
          <button
            className={`editor-toolbar-btn ${wordWrap ? 'active' : ''}`}
            onClick={handleToggleWrap}
            title={wordWrap ? '关闭自动换行' : '开启自动换行'}
          >↩</button>
          <div className="editor-toolbar-sep" />
          <button
            className="editor-toolbar-btn editor-toolbar-fontsize"
            onClick={() => setShowSettings(prev => !prev)}
            title="字号与行距设置"
          >{fontSize}</button>
          <div className="editor-toolbar-sep" />
          <button className="editor-toolbar-btn" onClick={handleExport} title="导出文件">↓</button>
        </div>

        {/* 字号/行距弹窗 */}
        {showSettings && (
          <div className="editor-settings-backdrop" onClick={() => setShowSettings(false)}>
            <div className="editor-settings-popup" onClick={e => e.stopPropagation()}>
              <label className="editor-settings-row">
                <span className="editor-settings-label">字号</span>
                <input
                  type="range" min={10} max={32} step={1}
                  value={fontSize}
                  onChange={e => handleFontSize(Number(e.target.value))}
                  className="editor-settings-slider"
                />
                <span className="editor-settings-value">{fontSize}</span>
              </label>
              <label className="editor-settings-row">
                <span className="editor-settings-label">行距</span>
                <input
                  type="range" min={0.8} max={3.0} step={0.1}
                  value={lineHeight}
                  onChange={e => handleLineHeight(Number(e.target.value))}
                  className="editor-settings-slider"
                />
                <span className="editor-settings-value">{lineHeight.toFixed(1)}</span>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* 拖放遮罩 */}
      {dragOver && (
        <div className="editor-drop-overlay">
          <div className="editor-drop-hint">松开以读取文件内容</div>
        </div>
      )}

      {/* 抽屉 */}
      {showDrawer && (
        <>
          <div className="editor-drawer-overlay" onClick={() => setShowDrawer(false)} />
          <div className="editor-drawer">
            <div className="editor-drawer-header">
              <span>文稿列表</span>
              <button className="editor-drawer-close" onClick={() => setShowDrawer(false)}>✕</button>
            </div>
            <div className="editor-drawer-list">
              {notes.map(n => (
                <div
                  key={n.id}
                  className={`editor-drawer-item ${n.id === note.id ? 'active' : ''}`}
                  onClick={() => handleSwitchNote(n.id)}
                >
                  <div className="editor-drawer-item-info">
                    <div className="editor-drawer-item-title">{n.title}</div>
                    <div className="editor-drawer-item-time">{formatTime(n.updatedAt)}</div>
                  </div>
                  <span className="editor-drawer-delete" onClick={(e) => handleDeleteNote(n.id, e)}>删除</span>
                </div>
              ))}
            </div>
            <div className="editor-drawer-footer">
              <button className="editor-drawer-new" onClick={handleNewNote}>＋ 新建文稿</button>
            </div>
          </div>
        </>
      )}

      {/* 删除确认弹窗 */}
      {deleteId && (
        <div className="editor-confirm-overlay" onClick={() => setDeleteId(null)}>
          <div className="editor-confirm-dialog" onClick={e => e.stopPropagation()}>
            <div className="editor-confirm-text">确定删除这篇文稿吗？</div>
            <div className="editor-confirm-actions">
              <button className="editor-confirm-cancel" onClick={() => setDeleteId(null)}>取消</button>
              <button className="editor-confirm-ok" onClick={confirmDelete}>删除</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
