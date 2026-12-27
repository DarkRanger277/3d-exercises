import { ExercisePlayer } from './player'

type Exercise = { id: string; name: string; muscles: { name: string; share: number }[] }

const slots: Record<string, [string, RegExp]> = {
  chest: ['Hrudník', /chest|pec/i],
  back: ['Chrbát', /lats|upper back/i],
  shoulders: ['Ramená', /delts/i],
  biceps: ['Biceps', /bicep/i],
  triceps: ['Triceps', /tricep/i],
  quads: ['Predné stehná', /quads/i],
  hams: ['Zadné stehná', /hamstring/i],
  glutes: ['Zadok', /glute/i],
  core: ['Brucho a stred', /core|abs|obliq/i],
}

// každá partia má 3 rôzne dni, ktoré sa v týždni striedajú
const plans: Record<string, string[][]> = {
  'Celé telo': [['quads', 'chest', 'back', 'core'], ['hams', 'shoulders', 'back', 'biceps'], ['glutes', 'chest', 'triceps', 'core']],
  'Vrch tela': [['chest', 'back', 'shoulders', 'triceps', 'biceps'], ['back', 'chest', 'biceps', 'shoulders', 'core'], ['shoulders', 'back', 'chest', 'triceps', 'biceps']],
  'Nohy a zadok': [['quads', 'glutes', 'hams', 'quads', 'core'], ['glutes', 'hams', 'quads', 'glutes'], ['hams', 'quads', 'glutes', 'hams', 'core']],
  'Ruky': [['biceps', 'triceps', 'biceps', 'triceps'], ['triceps', 'biceps', 'shoulders', 'triceps'], ['biceps', 'shoulders', 'triceps', 'biceps']],
  'Chrbát': [['back', 'back', 'back', 'biceps'], ['back', 'back', 'shoulders', 'core'], ['back', 'biceps', 'back', 'back']],
  'Hrudník': [['chest', 'chest', 'chest', 'triceps'], ['chest', 'chest', 'shoulders', 'core'], ['chest', 'triceps', 'chest', 'chest']],
  'Ramená': [['shoulders', 'shoulders', 'shoulders', 'core'], ['shoulders', 'shoulders', 'triceps'], ['shoulders', 'back', 'shoulders', 'shoulders']],
  'Brucho': [['core', 'core', 'core', 'core'], ['core', 'core', 'core', 'glutes'], ['core', 'core', 'back', 'core']],
}

const weekdays: Record<number, string[]> = {
  2: ['Pondelok', 'Štvrtok'],
  3: ['Pondelok', 'Streda', 'Piatok'],
  4: ['Pondelok', 'Utorok', 'Štvrtok', 'Piatok'],
  5: ['Pondelok', 'Utorok', 'Streda', 'Štvrtok', 'Piatok'],
}

type Profile = { name: string; length: 'day' | 'week' | 'month'; perWeek: number; weeks: string[]; shift: number }
const fresh = (name: string): Profile =>
  ({ name, length: 'week', perWeek: 3, weeks: ['Vrch tela', 'Nohy a zadok', 'Celé telo', 'Vrch tela'], shift: 0 })

const equipment = /barbell|dumbbell|kettlebell|cable|machine|smith|lever|sled|band|pulldown|press-down|pushdown|bench|pull-up|chin-up|ring|trx|ball|plate|box/
const homeMove = /bodyweight|push-up|pushup|plank|lunge|bridge|crunch|pike|superman|bird-dog|dead-bug/
const gymMove = /barbell|dumbbell|cable|machine|smith|lever|pulldown|leg-press|pull-up/

const read = <T>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? '') as T } catch { return fallback }
}
const save = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* bez ukladania */ }
}

const state = read('gym-state2', { home: false, sex: 'male', active: 0, week: 0, profiles: [fresh('Môj plán')] })
const log = read<Record<string, { kg: number; reps: number }>>('gym-log', {})
const profile = () => state.profiles[state.active]

document.body.innerHTML = `
<style>
  html,body{height:auto!important;min-height:100%;overflow:visible!important;background:#0b0e13!important;color-scheme:dark}
  body{margin:0;padding:0;color:#f2f5fa;font-family:system-ui,-apple-system,Roboto,sans-serif}
  #app{max-width:560px;margin:auto;padding:16px 16px 40px}
  header{display:flex;justify-content:space-between;align-items:baseline}
  h1{margin:0 0 8px;font-size:26px;letter-spacing:-.5px}
  h1 span{color:#c6f94e}
  #info{font-size:12px;color:#8b95a7}
  .row{display:flex;gap:8px;margin:10px 0;flex-wrap:wrap;align-items:center}
  button,select,input{font:inherit;font-size:15px;padding:11px 14px;border-radius:12px;border:1px solid #252c38;background:#151a23;color:inherit}
  select{flex:1}
  input{flex:1;width:0}
  .on,#done,#next{background:#c6f94e;border-color:#c6f94e;color:#0b0e13;font-weight:700}
  #view{width:100%;height:42vh;display:block;border-radius:20px;background:radial-gradient(circle at 50% 30%,#263041,#121721);touch-action:none}
  h3{margin:12px 0 0;font-size:20px}
  #tip{font-size:13px;color:#8b95a7}
  h4{margin:24px 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:1.5px;color:#c6f94e}
  #list button{display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;text-align:left;margin:8px 0;padding:14px 16px;border-radius:16px}
  #list small{display:block;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#8b95a7}
  #list b{font-weight:600}
  #list i{font-style:normal;font-size:12px;white-space:nowrap;padding:5px 9px;border-radius:8px;background:#232b38}
  #next{width:100%;margin-top:16px}
</style>
<div id="app">
  <header><h1>Môj<span>Tréning</span></h1><div id="info"></div></header>
  <div class="row"><select id="profile"></select><button id="add">+ Profil</button><button id="home"></button><button id="sex"></button></div>
  <div class="row">
    <select id="length"><option value="day">Jeden deň</option><option value="week">Týždeň</option><option value="month">Mesiac</option></select>
    <select id="perWeek"><option value="2">2× týždenne</option><option value="3">3× týždenne</option><option value="4">4× týždenne</option><option value="5">5× týždenne</option></select>
  </div>
  <div class="row" id="focus"></div>
  <div class="row" id="weeks"></div>
  <canvas id="view"></canvas>
  <h3 id="title"></h3>
  <div class="row">
    <input id="kg" type="number" step="0.5" min="0" placeholder="kg">
    <input id="reps" type="number" min="1" placeholder="opak.">
    <button id="done">Zapísať</button>
  </div>
  <div id="tip"></div>
  <div id="list"></div>
  <button id="next">Navrhni iné cviky</button>
</div>`

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
let player: ExercisePlayer
let catalog: Exercise[] = []
let current: Exercise | undefined

function pick(slot: string, turn: number, used: Set<string>): Exercise | undefined {
  const match = slots[slot][1]
  const found = catalog.filter((e) =>
    !used.has(e.id) &&
    e.muscles.some((m) => m.share === 1 && match.test(m.name)) &&
    (state.home ? homeMove.test(e.id) && !equipment.test(e.id) : gymMove.test(e.id)))
  return found[turn % found.length]
}

function tip() {
  const last = current && log[current.id]
  let text = 'Zatiaľ bez záznamu.'
  if (last) {
    const goal = last.reps < 12 ? `${last.kg} kg × ${last.reps + 1}`
      : last.kg > 0 ? `${last.kg + 2.5} kg × 8` : 'pridaj sériu alebo spomaľ pohyb'
    text = `Minule ${last.kg} kg × ${last.reps}. Dnes skús: ${goal}`
  }
  $('tip').textContent = text
}

async function show(e: Exercise) {
  current = e
  $('title').textContent = e.name
  tip()
  await player.load(e.id, state.sex as 'male' | 'female', e.muscles.map((m) => m.share))
}

function button(text: string, onclick: () => void, on = false) {
  const b = document.createElement('button')
  b.textContent = text
  b.className = on ? 'on' : ''
  b.onclick = onclick
  return b
}

function render() {
  if (!catalog.length) return
  $('info').textContent = `v3 · ${catalog.length} cvikov`
  const p = profile()
  save('gym-state2', state)
  $('home').textContent = state.home ? '🏠 Doma' : '🏋️ Fitko'
  $('sex').textContent = state.sex === 'male' ? 'Muž' : 'Žena'
  const list = $<HTMLSelectElement>('profile')
  list.replaceChildren(...state.profiles.map((x, i) => new Option(x.name, String(i))))
  list.value = String(state.active)
  $<HTMLSelectElement>('length').value = p.length
  $<HTMLSelectElement>('perWeek').value = String(p.perWeek)
  $('perWeek').hidden = p.length === 'day'

  const week = p.length === 'month' ? state.week : 0
  $('weeks').replaceChildren(...(p.length === 'month'
    ? [0, 1, 2, 3].map((i) => button(`${i + 1}. týždeň`, () => { state.week = i; render() }, i === week))
    : []))
  const focus = document.createElement('select')
  focus.replaceChildren(...Object.keys(plans).map((name) => new Option(name)))
  focus.value = p.weeks[week]
  focus.onchange = () => { p.weeks[week] = focus.value; render() }
  $('focus').replaceChildren('Čo cvičiť:', focus)

  const days = p.length === 'day' ? ['Dnešný tréning'] : weekdays[p.perWeek]
  let first: Exercise | undefined
  $('list').replaceChildren(...days.flatMap((name, day) => {
    const title = document.createElement('h4')
    title.textContent = name
    const used = new Set<string>()
    const rows = plans[p.weeks[week]][day % 3].map((slot) => {
      const e = pick(slot, p.shift + week * 7 + day * 2, used)
      if (e) { used.add(e.id); first ??= e }
      const b = button('', () => {
        if (!e) return
        void show(e)
        $('view').scrollIntoView({ behavior: 'smooth' })
      })
      const text = document.createElement('span')
      const label = document.createElement('small')
      label.textContent = slots[slot][0]
      const title2 = document.createElement('b')
      title2.textContent = e ? e.name : 'nenašiel sa cvik'
      text.append(label, title2)
      const sets = document.createElement('i')
      sets.textContent = '3 × 8–12'
      b.append(text, sets)
      return b
    })
    return [title, ...rows]
  }))
  if (first) void show(first)
}

$<HTMLSelectElement>('profile').onchange = (ev) => { state.active = Number((ev.target as HTMLSelectElement).value); state.week = 0; render() }
$('add').onclick = () => {
  const name = window.prompt('Názov profilu')?.trim()
  if (!name) return
  state.active = state.profiles.push(fresh(name)) - 1
  state.week = 0
  render()
}
$<HTMLSelectElement>('length').onchange = (ev) => { profile().length = (ev.target as HTMLSelectElement).value as Profile['length']; state.week = 0; render() }
$<HTMLSelectElement>('perWeek').onchange = (ev) => { profile().perWeek = Number((ev.target as HTMLSelectElement).value); render() }
$('home').onclick = () => { state.home = !state.home; render() }
$('sex').onclick = () => { state.sex = state.sex === 'male' ? 'female' : 'male'; render() }
$('next').onclick = () => { profile().shift++; render() }
$('done').onclick = () => {
  const reps = Number($<HTMLInputElement>('reps').value)
  if (!current || reps < 1) return
  log[current.id] = { kg: Number($<HTMLInputElement>('kg').value), reps }
  save('gym-log', log)
  tip()
}

// dáta skúša na stránke appky a ako zálohu priamo z GitHubu
const sources = ['./data', '.', 'https://raw.githubusercontent.com/cihataykas/talktofit-3d-exercises/main/data']

async function start() {
  $('title').textContent = 'Načítavam cviky…'
  for (const data of sources) {
    try {
      const json: unknown = await (await fetch(`${data}/catalog.json`)).json()
      if (!Array.isArray(json) || !json.length) continue
      catalog = json as Exercise[]
      player = new ExercisePlayer($<HTMLCanvasElement>('view'), { data })
      render()
      return
    } catch { /* skúsi ďalší zdroj */ }
  }
  $('title').textContent = 'Cviky sa nepodarilo načítať. Skontroluj internet a obnov stránku.'
}

void start()
