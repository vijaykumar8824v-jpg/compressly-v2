import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile, toBlobURL } from '@ffmpeg/util'
import JSZip from 'jszip'
import {
  UploadCloud, FileVideo, FileAudio, X, Download, LoaderCircle, ShieldCheck,
  SlidersHorizontal, Zap, Trash2, Moon, Sun, Scissors, Repeat2, Image as ImageIcon,
  Crop, Music2, History, Archive, CheckCircle2, Settings2, Sparkles, Film,
  Smartphone, Youtube, Instagram, Clapperboard, AlertCircle, ChevronDown
} from 'lucide-react'
import './style.css'

const CORE_VERSION = '0.12.10'
const CORE_BASE = `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${CORE_VERSION}/dist/esm`
const VIDEO_EXT = ['mp4','mov','mkv','webm','avi','m4v','mpeg','mpg']
const AUDIO_EXT = ['mp3','wav','m4a','aac','ogg','flac','opus']
const extOf = n => (n.split('.').pop() || '').toLowerCase()
const isAudio = f => AUDIO_EXT.includes(extOf(f.name))
const fmt = n => {
  if (!Number.isFinite(n)) return '—'
  if (n < 1024) return `${n} B`
  const u = ['KB','MB','GB']; let i = -1
  do { n /= 1024; i++ } while (n >= 1024 && i < u.length - 1)
  return `${n.toFixed(2)} ${u[i]}`
}
const safe = s => s.replace(/[^\w.-]+/g, '_').replace(/\.[^.]+$/, '')
const PRESETS = {
  'YouTube 1080p': { w: 1920, h: 1080 },
  'YouTube Shorts': { w: 1080, h: 1920 },
  'Instagram Reels': { w: 1080, h: 1920 },
  'TikTok': { w: 1080, h: 1920 },
  'Square post': { w: 1080, h: 1080 },
  'Landscape 720p': { w: 1280, h: 720 }
}

function App() {
  const ffmpegRef = useRef(null)
  const inputRef = useRef(null)
  const [files, setFiles] = useState([])
  const [tool, setTool] = useState('compress')
  const [dark, setDark] = useState(() => localStorage.getItem('compressly-dark') === '1')
  const [engine, setEngine] = useState('idle')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)
  const [resolution, setResolution] = useState('720')
  const [crf, setCrf] = useState(28)
  const [audioKbps, setAudioKbps] = useState(128)
  const [targetMB, setTargetMB] = useState(25)
  const [targetEnabled, setTargetEnabled] = useState(false)
  const [format, setFormat] = useState('mp4')
  const [audioFormat, setAudioFormat] = useState('mp3')
  const [start, setStart] = useState('0')
  const [duration, setDuration] = useState('10')
  const [audioDuration, setAudioDuration] = useState('')
  const [preset, setPreset] = useState('YouTube Shorts')
  const [customW, setCustomW] = useState(1080)
  const [customH, setCustomH] = useState(1920)
  const [history, setHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem('compressly-history') || '[]') } catch { return [] }
  })

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('compressly-dark', dark ? '1' : '0')
  }, [dark])
  useEffect(() => {
    localStorage.setItem('compressly-history', JSON.stringify(history.slice(0, 30)))
  }, [history])

  const addFiles = list => {
    const accepted = Array.from(list || []).filter(f => VIDEO_EXT.includes(extOf(f.name)) || AUDIO_EXT.includes(extOf(f.name)))
    if (!accepted.length) { setError('Choose a supported video or audio file.'); return }
    setError('')
    setFiles(old => [...old, ...accepted.map((file,i) => ({
      id: `${Date.now()}-${Math.random()}-${i}`, file, result: null, state: 'ready'
    }))])
  }
  const removeFile = id => setFiles(old => old.filter(x => x.id !== id))
  const clearFiles = () => {
    files.forEach(x => x.result?.url && URL.revokeObjectURL(x.result.url))
    setFiles([]); setError(''); setStatus(''); setProgress(0)
  }

  const loadEngine = async () => {
    if (ffmpegRef.current) return ffmpegRef.current
    setEngine('loading'); setStatus('Loading FFmpeg engine for the first time…')
    try {
      const ff = new FFmpeg()
      ff.on('progress', ({ progress }) => setProgress(Math.max(0, Math.min(99, Math.round(progress * 100)))))
      ff.on('log', ({ message }) => { if (message) setStatus(message.slice(-110)) })
      await ff.load({
        coreURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.wasm`, 'application/wasm')
      })
      ffmpegRef.current = ff; setEngine('ready'); return ff
    } catch (e) {
      setEngine('error')
      throw new Error(`FFmpeg could not load. Check your internet connection and use an up-to-date Chrome browser. ${e.message || ''}`)
    }
  }

  const processFile = async (item, ff) => {
    const file = item.file
    const ext = extOf(file.name)
    const audio = isAudio(file)
    const input = `input_${Date.now()}_${Math.floor(Math.random()*1e6)}.${ext}`
    const outputExt = tool === 'gif' ? 'gif' :
      (tool === 'audio' || (audio && tool === 'convert') ? audioFormat : (audio ? 'mp3' : format))
    const output = `output_${Date.now()}_${Math.floor(Math.random()*1e6)}.${outputExt}`
    await ff.writeFile(input, await fetchFile(file))
    let args = []
    let outName = `${safe(file.name)}-${tool}.${outputExt}`
    const addVideoEncode = (crfValue = crf) => {
      args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-crf', String(crfValue), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', `${audioKbps}k`, '-movflags', '+faststart')
    }

    if (tool === 'compress') {
      if (audio) {
        args = ['-i', input, '-vn', '-c:a', 'libmp3lame', '-b:a', `${audioKbps}k`]
      } else {
        args = ['-i', input]
        if (resolution !== 'original') args.push('-vf', `scale=-2:min(${resolution},ih)`)
        addVideoEncode()
      }
    } else if (tool === 'convert') {
      if (audio) {
        const codec = audioFormat === 'mp3' ? ['-c:a','libmp3lame'] : audioFormat === 'aac' ? ['-c:a','aac'] : ['-c:a','pcm_s16le']
        args = ['-i', input, '-vn', ...codec]
        if (audioFormat === 'mp3' || audioFormat === 'aac') args.push('-b:a', `${audioKbps}k`)
      } else {
        args = ['-i', input]
        if (format === 'webm') args.push('-c:v','libvpx','-crf',String(crf),'-b:v','0','-c:a','libopus')
        else { addVideoEncode(); }
      }
    } else if (tool === 'trim') {
      args = ['-ss', String(Math.max(0, Number(start) || 0)), '-i', input, '-t', String(Math.max(0.1, Number(duration) || 10))]
      if (audio) args.push('-vn', '-c:a', 'libmp3lame', '-b:a', `${audioKbps}k`)
      else addVideoEncode()
    } else if (tool === 'gif') {
      if (audio) throw new Error('Choose a video file to create a GIF.')
      args = ['-ss', String(Math.max(0, Number(start) || 0)), '-i', input, '-t', String(Math.min(15, Math.max(1, Number(duration) || 5))), '-vf', 'fps=12,scale=480:-1:flags=lanczos', '-loop', '0']
    } else if (tool === 'resize') {
      if (audio) throw new Error('Choose a video file to resize.')
      const dims = PRESETS[preset] || { w: Number(customW), h: Number(customH) }
      args = ['-i', input, '-vf', `scale=${dims.w}:${dims.h}:force_original_aspect_ratio=decrease,pad=${dims.w}:${dims.h}:(ow-iw)/2:(oh-ih)/2,setsar=1`]
      addVideoEncode()
    } else if (tool === 'audio') {
      if (!audio) throw new Error('Choose an audio file for audio tools.')
      if (audioFormat === 'mp3') args = ['-i', input, '-vn', '-c:a', 'libmp3lame', '-b:a', `${audioKbps}k`]
      else if (audioFormat === 'aac') args = ['-i', input, '-vn', '-c:a', 'aac', '-b:a', `${audioKbps}k`]
      else args = ['-i', input, '-vn', '-c:a', 'pcm_s16le']
      if (Number(start) > 0 || audioDuration.trim() !== '') {
        if (Number(start) > 0) args.splice(0, 0, '-ss', String(Math.max(0, Number(start) || 0)))
        if (audioDuration.trim() !== '') args.push('-t', String(Math.max(0.1, Number(audioDuration) || 0.1)))
      }
    }

    const run = async a => {
      await ff.exec([...a, '-y', output])
      const data = await ff.readFile(output)
      const blob = new Blob([data], { type: outputExt === 'mp4' ? 'video/mp4' : outputExt === 'gif' ? 'image/gif' : outputExt === 'mp3' ? 'audio/mpeg' : outputExt === 'webm' ? 'video/webm' : outputExt === 'wav' ? 'audio/wav' : 'audio/aac' })
      return blob
    }

    let blob
    if (tool === 'compress' && targetEnabled && !audio) {
      const target = Math.max(0.2, Number(targetMB) || 25) * 1024 * 1024
      let quality = crf
      for (let attempt = 0; attempt < 4; attempt++) {
        const attemptArgs = [...args]
        const crfIndex = attemptArgs.lastIndexOf('-crf')
        if (crfIndex >= 0) attemptArgs[crfIndex + 1] = String(quality)
        blob = await run(attemptArgs)
        if (blob.size <= target || quality >= 38) break
        quality = Math.min(38, quality + 3)
        await ff.deleteFile(output).catch(() => {})
      }
    } else {
      blob = await run(args)
    }
    const data = new Uint8Array(await blob.arrayBuffer())
    await ff.deleteFile(input).catch(() => {})
    await ff.deleteFile(output).catch(() => {})
    return { blob, data, size: blob.size, name: outName, type: blob.type }
  }

  const processAll = async () => {
    if (busy || !files.length) return
    setBusy(true); setError(''); setProgress(0)
    try {
      const ff = await loadEngine()
      const pending = files.filter(x => !x.result)
      for (let i=0; i<pending.length; i++) {
        const item = pending[i]
        setStatus(`Processing ${i+1} of ${pending.length}: ${item.file.name}`)
        setFiles(old => old.map(x => x.id === item.id ? { ...x, state: 'processing' } : x))
        try {
          const result = await processFile(item, ff)
          const url = URL.createObjectURL(result.blob)
          const finalResult = { ...result, url }
          setFiles(old => old.map(x => x.id === item.id ? { ...x, result: finalResult, state: 'done' } : x))
          setHistory(old => [{
            id: `${Date.now()}-${Math.random()}`, input: item.file.name, output: result.name,
            originalSize: item.file.size, outputSize: result.size, tool, date: new Date().toISOString()
          }, ...old].slice(0,30))
        } catch (e) {
          setFiles(old => old.map(x => x.id === item.id ? { ...x, state: 'failed' } : x))
          setError(`${item.file.name}: ${e.message || 'Processing failed. Try a smaller file or another format.'}`)
        }
        setProgress(Math.round(((i+1)/pending.length)*100))
      }
      setStatus('Batch processing finished.')
    } catch (e) { setError(e.message || String(e)) }
    finally { setBusy(false) }
  }

  
const downloadFile = (item) => {
  if (!item?.result?.blob) {
    setError('Compressed file is not available.');
    return;
  }

  try {
    const url = URL.createObjectURL(item.result.blob);
    const a = document.createElement('a');

    a.href = url;
    a.download = item.result.name;
    a.style.display = 'none';

    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    setError(`Download failed: ${e.message || 'Unknown error'}`);
  }
};
  
  const downloadZip = async () => {
    const completed = files.filter(x => x.result)
    if (!completed.length) return
    const zip = new JSZip()
    completed.forEach(x => zip.file(x.result.name, x.result.blob))
    const blob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = 'compressly-files.zip'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const clearHistory = () => { setHistory([]); localStorage.removeItem('compressly-history') }

  const originalTotal = files.reduce((n,x)=>n+x.file.size,0)
  const resultTotal = files.reduce((n,x)=>n+(x.result?.size || 0),0)
  const complete = files.filter(x=>x.result).length
  const nav = [
    ['compress','Compress',Zap], ['convert','Convert',Repeat2], ['trim','Trim',Scissors],
    ['gif','Video to GIF',ImageIcon], ['resize','Resize',Crop], ['audio','Audio',Music2], ['history','History',History]
  ]
  const toolTitle = {compress:'Video compressor',convert:'Media converter',trim:'Video & audio trimmer',gif:'Video to GIF',resize:'Social media resizer',audio:'Audio converter & cutter'}
  const accepts = tool === 'audio' ? 'audio/*,.flac,.opus' : tool === 'history' ? '' : 'video/*,audio/*,.mkv,.avi,.flac,.opus'

  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark"><FileVideo size={19}/></span><span>compressly</span><span className="version">2.0</span></a>
      <div className="top-actions"><span className="privacy-pill"><ShieldCheck size={14}/> Local processing</span><button className="icon-btn" onClick={()=>setDark(v=>!v)} aria-label="Toggle dark mode">{dark?<Sun size={18}/>:<Moon size={18}/>}</button></div>
    </header>

    <section className="hero">
      <div className="eyebrow"><Sparkles size={14}/> FREE ONLINE MEDIA TOOLKIT</div>
      <h1>Your media.<br/><span>Made lighter.</span></h1>
      <p>Compress, convert, trim and resize videos and audio — privately in your browser. No account, no watermark.</p>
    </section>

    <nav className="tool-nav" aria-label="Tools">
      {nav.map(([id,label,Icon])=><button key={id} className={tool===id?'active':''} onClick={()=>{setTool(id);setError('');setStatus('')}}><Icon size={16}/><span>{label}</span></button>)}
    </nav>

    {tool==='history' ? <section className="card history-card">
      <div className="section-heading"><div><div className="eyebrow muted"><History size={13}/> RECENT ACTIVITY</div><h2>Compression history</h2></div><button className="quiet-btn" onClick={clearHistory} disabled={!history.length}><Trash2 size={15}/> Clear</button></div>
      {!history.length ? <div className="empty-state"><History size={28}/><strong>No activity yet</strong><span>Your processed files will appear here. History stores file details only, not the files themselves.</span></div> :
        <div className="history-list">{history.map(h=><div className="history-row" key={h.id}><div className="file-symbol"><CheckCircle2 size={18}/></div><div className="history-info"><strong>{h.input}</strong><span>{h.tool} · {new Date(h.date).toLocaleString()}</span></div><div className="history-sizes"><strong>{fmt(h.originalSize)} → {fmt(h.outputSize)}</strong><small>{h.outputSize < h.originalSize ? `${Math.round((1-h.outputSize/h.originalSize)*100)}% smaller` : 'Converted'}</small></div></div>)}</div>}
    </section> : <>
      <section className={`upload-card ${drag?'dragging':''}`} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);addFiles(e.dataTransfer.files)}} onClick={()=>inputRef.current?.click()}>
        <input ref={inputRef} type="file" hidden multiple accept={accepts} onChange={e=>{addFiles(e.target.files);e.target.value=''}} />
        <div className="upload-icon"><UploadCloud size={25}/></div><strong>Choose media files</strong><span>Tap to browse or drop files here · Batch selection supported</span><small>Files stay on this device. Large files need more memory.</small>
      </section>

      <section className="card settings-card">
        <div className="section-heading"><div><div className="eyebrow muted"><SlidersHorizontal size={13}/> TOOL SETTINGS</div><h2>{toolTitle[tool]}</h2></div><span className="local-chip"><ShieldCheck size={13}/> On-device</span></div>

        {tool==='compress' && <>
          <label className="field-label">Output resolution</label>
          <div className="choice-grid">{[['1080','1080p'],['720','720p'],['480','480p'],['original','Original']].map(([v,t])=><button key={v} className={resolution===v?'chosen':''} onClick={()=>setResolution(v)}>{t}</button>)}</div>
          <div className="setting-line"><label className="field-label">Video quality (CRF)</label><strong>{crf}</strong></div>
          <input className="slider" type="range" min="18" max="38" value={crf} onChange={e=>setCrf(Number(e.target.value))}/>
          <div className="range-caption"><span>Higher quality</span><span>Smaller file</span></div>
          <label className="check-line"><input type="checkbox" checked={targetEnabled} onChange={e=>setTargetEnabled(e.target.checked)}/> Try to reach a target file size</label>
          {targetEnabled && <div className="inline-field"><label>Target size (MB)</label><input type="number" min="0.2" step="0.5" value={targetMB} onChange={e=>setTargetMB(e.target.value)}/></div>}
          <div className="inline-field"><label>Audio bitrate</label><select value={audioKbps} onChange={e=>setAudioKbps(Number(e.target.value))}><option value="64">64 kbps</option><option value="96">96 kbps</option><option value="128">128 kbps</option><option value="192">192 kbps</option><option value="256">256 kbps</option><option value="320">320 kbps</option></select></div>
          <p className="hint">Target size is best-effort. The encoder may not reach the exact size while preserving acceptable quality.</p>
        </>}

        {tool==='convert' && <>
          <label className="field-label">Video output format</label><div className="inline-field"><label>Video</label><select value={format} onChange={e=>setFormat(e.target.value)}><option value="mp4">MP4 (H.264)</option><option value="webm">WebM (VP8/VP9 build dependent)</option></select></div>
          <div className="inline-field"><label>Audio</label><select value={audioFormat} onChange={e=>setAudioFormat(e.target.value)}><option value="mp3">MP3</option><option value="wav">WAV</option><option value="aac">AAC</option></select></div>
          <p className="hint">Choose a video or audio file. Conversion formats depend on codecs included in the FFmpeg WebAssembly build.</p>
        </>}

        {tool==='trim' && <>
          <div className="two-fields"><div className="inline-field"><label>Start time (seconds)</label><input type="number" min="0" step="0.1" value={start} onChange={e=>setStart(e.target.value)}/></div><div className="inline-field"><label>Duration (seconds)</label><input type="number" min="0.1" step="0.1" value={duration} onChange={e=>setDuration(e.target.value)}/></div></div>
          <p className="hint">Trims from the selected start time for the chosen duration. For reliable output, this re-encodes the selected segment.</p>
        </>}

        {tool==='gif' && <>
          <div className="two-fields"><div className="inline-field"><label>Start time (seconds)</label><input type="number" min="0" step="0.1" value={start} onChange={e=>setStart(e.target.value)}/></div><div className="inline-field"><label>GIF duration (1–15 sec)</label><input type="number" min="1" max="15" value={duration} onChange={e=>setDuration(e.target.value)}/></div></div>
          <p className="hint">GIFs can become larger than the source video. Short clips are recommended.</p>
        </>}

        {tool==='resize' && <>
          <label className="field-label">Platform preset</label><select className="wide-select" value={preset} onChange={e=>setPreset(e.target.value)}>{Object.keys(PRESETS).map(x=><option key={x}>{x}</option>)}<option value="custom">Custom dimensions</option></select>
          {preset==='custom' && <div className="two-fields"><div className="inline-field"><label>Width</label><input type="number" value={customW} onChange={e=>setCustomW(e.target.value)}/></div><div className="inline-field"><label>Height</label><input type="number" value={customH} onChange={e=>setCustomH(e.target.value)}/></div></div>}
          <div className="preset-note"><Youtube size={17}/><Instagram size={17}/><Smartphone size={17}/><span>Landscape, Shorts, Reels, TikTok and square formats.</span></div>
        </>}

        {tool==='audio' && <>
          <label className="field-label">Audio output format</label><select className="wide-select" value={audioFormat} onChange={e=>setAudioFormat(e.target.value)}><option value="mp3">MP3</option><option value="wav">WAV</option><option value="aac">AAC</option></select>
          <div className="inline-field"><label>Bitrate (MP3/AAC)</label><select value={audioKbps} onChange={e=>setAudioKbps(Number(e.target.value))}><option value="64">64 kbps</option><option value="96">96 kbps</option><option value="128">128 kbps</option><option value="192">192 kbps</option><option value="256">256 kbps</option><option value="320">320 kbps</option></select></div>
          <div className="two-fields"><div className="inline-field"><label>Start (seconds)</label><input type="number" min="0" step="0.1" value={start} onChange={e=>setStart(e.target.value)}/></div><div className="inline-field"><label>Duration (seconds, optional)</label><input type="number" min="0.1" step="0.1" placeholder="Full length" value={audioDuration} onChange={e=>setAudioDuration(e.target.value)}/></div></div>
          <p className="hint">Leave duration blank to convert the complete audio file. Enter start and duration to trim it.</p>
        </>}

      </section>

      {files.length>0 && <section className="card file-card">
        <div className="section-heading"><div><div className="eyebrow muted">YOUR FILES</div><h2>{files.length} selected</h2></div><button className="quiet-btn" onClick={clearFiles} disabled={busy}><Trash2 size={15}/> Clear all</button></div>
        <div className="file-list">{files.map(item=><div className="file-row" key={item.id}>
          <div className="file-symbol">{isAudio(item.file)?<FileAudio size={18}/>:<FileVideo size={18}/>}</div>
          <div className="file-details"><strong title={item.file.name}>{item.file.name}</strong><span>{fmt(item.file.size)}{item.result?` → ${fmt(item.result.size)}`:''}</span>{item.result&&<small className={item.result.size<item.file.size?'success-text':'muted-text'}>{item.result.size<item.file.size?`${Math.round((1-item.result.size/item.file.size)*100)}% smaller`:'Processed successfully'}</small>}{item.state==='failed'&&<small className="error-text">Processing failed</small>}</div>
          {item.result?<a className="download-icon" href={item.result.url} download={item.result.name} aria-label="Download"><Download size={17}/></a>:item.state==='processing'?<LoaderCircle className="spin" size={19}/>:<button className="icon-btn" onClick={()=>removeFile(item.id)} disabled={busy}><X size={17}/></button>}
        </div>)}</div>
        <div className="action-row"><button className="primary-btn" onClick={processAll} disabled={busy||complete===files.length}>{busy?<><LoaderCircle className="spin" size={17}/> Working…</>:<><Zap size={17}/> Process {files.length>1?'batch':'file'}</>}</button>{complete>0&&<button className="secondary-btn" onClick={downloadZip}><Archive size={16}/> Download ZIP</button>}</div>
        {(busy||status)&&<div className="progress-area"><div className="progress-label"><span>{status}</span><strong>{progress}%</strong></div><div className="progress-bar"><span style={{width:`${progress}%`}}/></div></div>}
      </section>}

      {complete>0 && <section className="card summary-card"><div className="eyebrow muted">BEFORE / AFTER</div><h2>Processing summary</h2><div className="summary-grid"><div><span>Original</span><strong>{fmt(originalTotal)}</strong></div><div className="summary-arrow">→</div><div><span>Output</span><strong>{fmt(resultTotal)}</strong></div></div><div className="summary-note"><CheckCircle2 size={17}/>{resultTotal<originalTotal?`${fmt(originalTotal-resultTotal)} saved (${Math.round((1-resultTotal/originalTotal)*100)}%)`:'Output generated successfully'}</div></section>}
    </>}

    {error&&<div className="error-banner"><AlertCircle size={17}/><span>{error}</span><button onClick={()=>setError('')}><X size={15}/></button></div>}
    <section className="privacy-note"><div><ShieldCheck size={19}/><span><strong>Private by design</strong><small>Your media is processed locally in this browser. Nothing is uploaded to Compressly.</small></span></div><div><Smartphone size={19}/><span><strong>Mobile friendly</strong><small>Large media projects may need a phone with more available memory.</small></span></div></section>
    <footer><span>© {new Date().getFullYear()} Compressly 2.0</span><span>Free browser-based media tools</span></footer>
  </main>
}

createRoot(document.getElementById('root')).render(<App />)
