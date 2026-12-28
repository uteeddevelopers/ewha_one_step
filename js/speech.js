// 읽어 주기(문장마다 표시)와 말로 입력하기
import { $, app, on, save } from './core.js'
import { icon } from './art.js'

let reading = null
const HELP = '소리를 재생할 수 없어요. 기기의 음성 설정을 확인해 주세요.'
const status = t => { const e = $('audioStatus'); if (e) e.textContent = t }
const face = on => { const b = document.querySelector('[data-act=read]'); if (!b) return; b.setAttribute('aria-pressed', on); b.innerHTML = on ? '<span class="icon" aria-hidden="true"><svg width="21" height="21" viewBox="0 0 24 24"><path fill="currentColor" d="M6 6h12v12H6z"/></svg></span>멈춰요' : `<span class="icon">${icon(6)}</span>읽어 주세요` }

export function stopReading(message = '') {
  if (!reading) return
  reading = null
  window.speechSynthesis?.cancel()
  document.querySelectorAll('.reading').forEach(e => e.classList.remove('reading'))
  face(false); status(message)
}
function read() {
  if (reading) return stopReading()
  const engine = window.speechSynthesis
  if (!engine || !window.SpeechSynthesisUtterance) return status(HELP)
  stopVoice()
  const parts = [...document.querySelectorAll('#lab [data-say]')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
    .map(e => [e, e.dataset.say || (e.value ?? e.innerText)]).filter(([, t]) => t.trim())
  if (!parts.length) return
  const session = reading = {}
  face(true); status('')
  const next = n => {
    if (reading !== session) return
    document.querySelectorAll('.reading').forEach(e => e.classList.remove('reading'))
    if (n === parts.length) return stopReading()
    const [e, text] = parts[n], u = new SpeechSynthesisUtterance(text.replaceAll('℃', '도').replaceAll('−', '영하 ').replace(/[✓✕💡·↑↓→]/gu, ' '))
    u.lang = e.lang || 'ko-KR'; u.rate = .86
    u.onend = () => next(n + 1)
    u.onerror = () => { if (reading === session) stopReading(HELP) }
    session.u = u
    e.classList.add('reading'); e.scrollIntoView({ block: 'nearest' })
    engine.speak(u)
  }
  if (engine.paused) engine.resume()
  next(0)
}

let rec = null
export const dictating = () => !!rec
function voiceUI(active, msg) {
  const start = $('mic'), stop = $('stopMic')
  if (!start || !stop) return
  start.hidden = active; stop.hidden = !active; stop.disabled = false
  stop.textContent = '■ 음성 입력 멈추기'
  $('voiceMsg').textContent = msg; $('partial').textContent = ''
}
export function stopVoice() {
  if (!rec) return
  const s = rec
  s.close()
  try { s.engine.abort() } catch { /* 이미 멈춤 */ }
}
export function endDictation() {
  const s = rec
  if (!s || s.stopping) return
  s.stopping = true
  $('stopMic').disabled = true; $('stopMic').textContent = '멈추는 중…'
  $('voiceMsg').textContent = '마지막 말을 확인하고 있어요.'
  s.timer = setTimeout(() => { if (rec === s) stopVoice() }, 2200)
  try { s.engine.stop() } catch { stopVoice() }
}
function voice() {
  if (rec) return
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!SR) return voiceUI(false, '이 브라우저에서는 키보드의 마이크를 사용해 주세요.')
  stopReading()
  try {
    const r = new SR(), s = { engine: r, pending: '', added: false, next: 0 }
    rec = s
    r.lang = 'ko-KR'; r.continuous = true; r.interimResults = true
    const append = words => {
      words = words.trim()
      const box = document.querySelector('[data-dictate]')
      if (!words || !box) return
      box.value += (box.value && !/\s$/.test(box.value) ? ' ' : '') + words
      box.dispatchEvent(new Event('input', { bubbles: true }))
      s.added = true; save()
    }
    s.close = msg => {
      if (rec !== s) return
      clearTimeout(s.timer); append(s.pending); rec = null
      voiceUI(false, msg || (s.added ? '음성 입력을 멈췄어요. 다시 누르면 이어서 말할 수 있어요.' : '음성 입력을 멈췄어요. 인식된 말이 없어요.'))
    }
    r.onresult = e => {
      if (rec !== s) return
      const temp = []
      for (let i = s.next; i < e.results.length; i++) {
        const part = e.results[i]
        if (part.isFinal) { append(part[0].transcript); s.next = i + 1 } else temp.push(part[0].transcript)
      }
      s.pending = temp.join(' ').trim()
      $('partial').textContent = s.pending
    }
    r.onerror = e => {
      if (rec !== s) return
      if (s.stopping || e.error === 'aborted' || e.error === 'no-speech') s.close()
      else s.close(e.error === 'not-allowed' ? '마이크 권한을 허용한 뒤 다시 눌러 주세요.' : '음성 입력이 중단됐어요. 다시 시도하거나 글로 써 주세요.')
    }
    r.onend = () => s.close()
    voiceUI(true, '듣고 있어요. 다 말했으면 빨간색 멈추기 버튼을 눌러 주세요.')
    r.start()
  } catch { rec = null; voiceUI(false, '마이크를 사용할 수 없어요. 권한을 확인해 주세요.') }
}
on({ read, voice, endDictation })
addEventListener('pagehide', () => { stopReading(); stopVoice() })
document.addEventListener('visibilitychange', () => { if (document.hidden) { stopReading(); stopVoice() } })
