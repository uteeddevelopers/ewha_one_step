// 기록 내보내기: PDF, 파일 저장·불러오기
import { saveFile, keepRecord } from './core.js'
import { reportLines, cleanRecord, stamp } from './summary.js'

const FAMILY = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
const NORMAL = `400 26px ${FAMILY}`, BOLD = `700 32px ${FAMILY}`
const safeName = s => String(s || '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim()

export async function downloadPDF(r, teacher) {
  try {
    const lines = reportLines(r, teacher, teacher ? r.events || [] : [])
    const head = '이해톡톡    |    ' + (teacher ? '교사용 활동 기록' : '내 복습 기록'), text = head + stamp(Date.now()) + lines.map(l => l[0]).join('')
    // 글꼴을 못 받아도 기기 글꼴로 계속 만든다.
    await Promise.race([Promise.all([NORMAL, BOLD].map(f => document.fonts.load(f, text))).catch(() => {}), new Promise(ok => setTimeout(ok, 4000))])
    const c = document.createElement('canvas'), ctx = c.getContext('2d'), imgs = []
    let y
    c.width = 1240; c.height = 1754
    const start = () => {
      ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 1240, 1754)
      ctx.fillStyle = '#007569'; ctx.textAlign = 'left'; ctx.font = BOLD; ctx.fillText(head, 80, 95)
      ctx.font = `400 24px ${FAMILY}`; ctx.textAlign = 'right'; ctx.fillText(stamp(Date.now()), 1160, 95)
      ctx.textAlign = 'left'; ctx.fillRect(80, 124, 1080, 3); y = 180
    }
    const page = () => imgs.push(atob(c.toDataURL('image/jpeg', .94).split(',')[1]))
    start()
    lines.forEach(([s, bold], n) => {
      if (bold && n) y += 14
      if (bold && y > 1590) { page(); start() }
      const line = v => {
        if (y > 1650) { page(); start() }
        ctx.fillStyle = bold ? '#007569' : '#192f39'; ctx.font = bold ? BOLD : NORMAL
        ctx.fillText(v, 80, y); y += 41
      }
      ctx.font = bold ? BOLD : NORMAL
      for (const part of String(s).split('\n')) {
        let buf = ''
        for (const ch of part) { if (ctx.measureText(buf + ch).width > 1040) { line(buf); buf = '' } buf += ch }
        line(buf)
      }
      y += bold ? 10 : 6
    })
    page()
    const obj = ['', '<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Count ' + imgs.length + ' /Kids [' + imgs.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + '] >>']
    imgs.forEach((img, i) => {
      const k = 3 + i * 3, cmd = 'q 595 0 0 842 0 0 cm /P Do Q'
      obj.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /P ' + (k + 1) + ' 0 R >> >> /Contents ' + (k + 2) + ' 0 R >>',
        '<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + img.length + ' >>\nstream\n' + img + '\nendstream',
        '<< /Length ' + cmd.length + ' >>\nstream\n' + cmd + '\nendstream')
    })
    let str = '%PDF-1.4\n', xref = 'xref\n0 ' + obj.length + '\n0000000000 65535 f \n'
    for (let k = 1; k < obj.length; k++) { xref += String(str.length).padStart(10, '0') + ' 00000 n \n'; str += k + ' 0 obj\n' + obj[k] + '\nendobj\n' }
    str += xref + 'trailer\n<< /Size ' + obj.length + ' /Root 1 0 R >>\nstartxref\n' + str.length + '\n%%EOF'
    const who = safeName(r.who)
    saveFile('이해톡톡_' + (teacher ? '교사용' : '학생용') + (who ? '_' + who : '') + '.pdf', new Blob([Uint8Array.from(str, x => x.charCodeAt(0))], { type: 'application/pdf' }))
  } catch { window.print() }
}

const cleanEvents = list => (Array.isArray(list) ? list : []).slice(0, 1000).filter(e => e && typeof e === 'object')
  .map(e => ({ type: String(e.type ?? '').slice(0, 20), text: String(e.text ?? '').slice(0, 300), where: String(e.where ?? '').slice(0, 80), at: Number.isFinite(e.at) ? e.at : 0 }))

export function exportJSON(records, name = '이해톡톡_기록') {
  const data = { app: 'ihaetoktok', v: 1, records: records.map(r => ({ ...cleanRecord(r), events: cleanEvents(r.events) })) }
  saveFile((safeName(name) || '이해톡톡_기록') + '.json', new Blob([JSON.stringify(data)], { type: 'application/json' }))
}

export async function readFiles(files) {
  const out = { added: 0, updated: 0, failed: 0 }
  for (const f of files) {
    try {
      if (f.size > 5e6) throw Error('too big')
      const data = JSON.parse(await f.text())
      if (data?.app !== 'ihaetoktok' || !Array.isArray(data.records) || !data.records.length) throw Error('not a record file')
      for (const x of data.records.slice(0, 500)) {
        const r = cleanRecord(x)
        if (!r) out.failed++
        else if (keepRecord(r, cleanEvents(x.events))) out.added++
        else out.updated++
      }
    } catch { out.failed++ }
  }
  return out
}
