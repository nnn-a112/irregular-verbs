import { useMemo, useState } from 'react'
import data from './data/irregular.json'
import { applyGrade, intervalLabel, newState, type CardState, type Grade } from './lib/srs'

type Card = { id: string; base: string; past: string; participle: string; meaning: string; pattern: string; example: string }
const cards = data as Card[]
const KEY = 'irregular-verbs-v1'
const QUOTA_KEY = 'irregular-verbs-quota'

function load(): Record<string, CardState> {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} }
}

// つづりだけでは読み方が決まらない形は、同音の語・読みやすいつづりで読み上げる
const SPEECH_OVERRIDES: Record<string, string> = {
  'read:past': 'red',
  'read:participle': 'red',
  'wind:base': 'wined',
  'wind:past': 'wownd',
  'wind:participle': 'wownd',
  'lead:base': 'leed',
  'tear:base': 'tare',
  'sow:base': 'so',
}

function speechForm(card: Card, form: 'base' | 'past' | 'participle'): string {
  return SPEECH_OVERRIDES[`${card.id}:${form}`] ?? card[form].replaceAll('/', ', ')
}

function speak(text: string) {
  try {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'en-US'
    u.rate = 0.85
    const voice = window.speechSynthesis.getVoices().find(v => v.lang.startsWith('en'))
    if (voice) u.voice = voice
    window.speechSynthesis.speak(u)
  } catch { /* 読み上げできない環境では何もしない */ }
}

function speakForms(card: Card) {
  speak(`${speechForm(card, 'base')}. ${speechForm(card, 'past')}. ${speechForm(card, 'participle')}.`)
}

function SpeakButton({ label, onSpeak }: { label: string; onSpeak: () => void }) {
  if (!('speechSynthesis' in window)) return null
  return (
    <button type="button" aria-label={label} title={label} onClick={onSpeak}
      className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-bold text-indigo-700 hover:bg-indigo-100">
      🔊 {label}
    </button>
  )
}

export default function App() {
  const [states, setStates] = useState<Record<string, CardState>>(load)
  const [quota, setQuota] = useState(() => Number(localStorage.getItem(QUOTA_KEY) || 15))
  const [queue, setQueue] = useState<{ card: Card; isNew: boolean; practice?: boolean }[] | null>(null)
  const [idx, setIdx] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [done, setDone] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [filter, setFilter] = useState('すべて')
  const [lastQueue, setLastQueue] = useState<{ card: Card; isNew: boolean; practice?: boolean }[]>([])

  const now = Date.now()
  const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0)
  const introducedToday = cards.filter(c => (states[c.id]?.introduced ?? 0) >= startOfDay.getTime()).length
  const reviews = cards.filter(c => states[c.id]?.introduced && (states[c.id]?.due ?? Infinity) <= now)
  const unlearned = cards.filter(c => !states[c.id]?.introduced)
  const newToday = Math.min(unlearned.length, Math.max(0, quota - introducedToday))
  const mastered = cards.filter(c => (states[c.id]?.s ?? 0) >= 21).length
  const patterns = useMemo(() => ['すべて', ...new Set(cards.map(c => c.pattern))], [])

  function save(next: Record<string, CardState>) {
    setStates(next); localStorage.setItem(KEY, JSON.stringify(next))
  }
  function start() {
    const rev = [...reviews].sort(() => Math.random() - 0.5).slice(0, 200).map(card => ({ card, isNew: false }))
    const fresh = unlearned.slice(0, newToday).map(card => ({ card, isNew: true }))
    const q=[...rev, ...fresh]; setQueue(q); setLastQueue(q); setIdx(0); setRevealed(false); setDone(0); setCorrect(0)
  }
  function practice() {
    const learned = cards.filter(c => states[c.id]?.introduced)
    const pool = (learned.length ? learned : cards.slice(0, quota)).map(card => ({ card, isNew: false, practice: true }))
    const q = [...pool].sort(() => Math.random() - 0.5)
    setQueue(q); setLastQueue(q); setIdx(0); setRevealed(false); setDone(0); setCorrect(0)
  }
  function repeat() {
    const q = lastQueue.map(item => ({ ...item, practice: true })).sort(() => Math.random() - 0.5)
    setQueue(q); setIdx(0); setRevealed(false); setDone(0); setCorrect(0)
  }
  function grade(g: Grade) {
    if (!queue) return
    try { window.speechSynthesis?.cancel() } catch { /* ignore */ }
    const { card, isNew, practice: isPractice } = queue[idx]
    const st = states[card.id] ?? newState()
    if (!isPractice) save({ ...states, [card.id]: applyGrade(st, g, isNew) })
    setDone(d => d + 1); if (g >= 2) setCorrect(c => c + 1)
    if (g === 0 && idx + 1 < queue.length) {
      const q = [...queue]; q.splice(Math.min(idx + 6, q.length), 0, queue[idx]); setQueue(q)
    }
    setIdx(i => i + 1); setRevealed(false)
  }

  if (queue) {
    if (idx >= queue.length) return (
      <main className="min-h-screen bg-slate-50 p-6 text-slate-800">
        <div className="mx-auto max-w-md rounded-3xl bg-white p-8 shadow text-center">
          <h1 className="text-2xl font-bold">おつかれさまでした</h1>
          <p className="mt-4">{done}問中 {correct}問を思い出せました（{done ? Math.round(correct / done * 100) : 0}%）</p>
          <button className="mt-6 w-full rounded-xl bg-indigo-600 py-3 font-bold text-white" onClick={repeat}>もう一度同じ問題を繰り返す</button><button className="mt-3 w-full rounded-xl bg-slate-100 py-3 font-bold" onClick={() => setQueue(null)}>ホームへ</button>
        </div>
      </main>
    )
    const { card, isNew } = queue[idx]
    const st = states[card.id] ?? newState()
    const isCmp = card.pattern.includes('比較級')
    return (
      <main className="min-h-screen bg-slate-50 p-4 text-slate-800">
        <div className="mx-auto max-w-md">
          <div className="mb-3 flex justify-between text-sm text-slate-500"><span>{isNew ? '新規' : '復習'} {idx + 1} / {queue.length}</span><button onClick={() => setQueue(null)}>中断</button></div>
          <div className="rounded-3xl bg-white p-8 shadow text-center">
            <p className="text-sm text-indigo-600">{card.pattern}</p>
            <h1 className="mt-2 text-5xl font-bold">{card.base}</h1>
            <p className="mt-2 text-slate-500">{card.meaning}</p>
            <div className="mt-3"><SpeakButton label="発音を聞く" onSpeak={() => speak(speechForm(card, 'base'))} /></div>
            <p className="mt-6 text-slate-600">{isCmp ? '比較級と最上級を声に出してみましょう' : '過去形と過去分詞を声に出してみましょう'}</p>
            {revealed ? (
              <>
                <p className="mt-6 text-3xl font-bold">{card.base} – {card.past} – {card.participle}</p>
                <div className="mt-3"><SpeakButton label="3つの形を聞く" onSpeak={() => speakForms(card)} /></div>
                <p className="mt-4 text-slate-600">{card.example}</p>
                <div className="mt-2"><SpeakButton label="例文を聞く" onSpeak={() => speak(card.example)} /></div>
                <div className="mt-8 grid grid-cols-4 gap-2">
                  {(['忘れた', '曖昧', '思い出せた', '簡単'] as const).map((label, g) => (
                    <button key={label} onClick={() => grade(g as Grade)} className="rounded-xl bg-slate-100 py-3 text-sm font-bold hover:bg-indigo-100">
                      {label}<span className="block text-xs font-normal text-slate-500">{intervalLabel(st, g as Grade, isNew)}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <button className="mt-8 w-full rounded-xl bg-indigo-600 py-4 font-bold text-white" onClick={() => setRevealed(true)}>答えを見る</button>
            )}
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-800">
      <div className="mx-auto max-w-md">
        <h1 className="text-3xl font-bold">不規則動詞</h1>
        <p className="mt-1 text-slate-500">パターンで束ねて、声に出して思い出す</p>
        <section className="mt-6 rounded-3xl bg-white p-6 shadow">
          <h2 className="font-bold">今日の学習</h2>
          <p className="mt-2">復習 {reviews.length}語 ・ 新規 {newToday}語 ・ 未習 {unlearned.length}語</p>
          <p className="mt-1 text-sm text-slate-500">定着 {mastered} / {cards.length}語</p>
          <label className="mt-4 block text-sm">1日の新規
            <input type="number" min={0} max={50} value={quota} className="ml-2 w-20 rounded-lg border p-2"
              onChange={e => { const v = Number(e.target.value); setQuota(v); localStorage.setItem(QUOTA_KEY, String(v)) }} /> 語
          </label>
          <button disabled={reviews.length + newToday === 0} className="mt-5 w-full rounded-xl bg-indigo-600 py-4 font-bold text-white disabled:bg-slate-300" onClick={start}>今日の学習を始める</button>
          <button className="mt-3 w-full rounded-xl bg-slate-100 py-3 font-bold" onClick={practice}>一度やった単語を繰り返す</button>
          <p className="mt-3 text-sm text-slate-500">夜に学習すると、睡眠中に記憶が整理されて定着しやすくなります。</p>
        </section>
        <section className="mt-6 rounded-3xl bg-white p-6 shadow">
          <h2 className="font-bold">一覧</h2>
          <select className="mt-3 w-full rounded-lg border p-2" value={filter} onChange={e => setFilter(e.target.value)}>
            {patterns.map(p => <option key={p}>{p}</option>)}
          </select>
          <ul className="mt-3 divide-y text-sm">
            {cards.filter(c => filter === 'すべて' || c.pattern === filter).map(c => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2"><span><b>{c.base} – {c.past} – {c.participle}</b> <span className="text-slate-500">{c.meaning}・{c.pattern}</span></span><SpeakButton label="聞く" onSpeak={() => speakForms(c)} /></li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
