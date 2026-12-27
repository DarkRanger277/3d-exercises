import { ExercisePlayer } from './player'

type Mistake = { id: string; label: string; region: string }
type Exercise = { id: string; name: string; muscles: { name: string; share: number }[]; mistakes?: Mistake[] }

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
  calves: ['Lýtka', /calves|calf/i],
  forearms: ['Predlaktia', /forearm/i],
  adductors: ['Vnútorné stehná', /adductor/i],
  traps: ['Trapézy', /traps/i],
}

// každá partia má 3 rôzne dni, ktoré sa v týždni striedajú
const plans: Record<string, string[][]> = {
  'Celé telo': [['quads', 'chest', 'back', 'core'], ['hams', 'shoulders', 'back', 'biceps'], ['glutes', 'chest', 'triceps', 'core']],
  'Vrch tela': [['chest', 'back', 'shoulders', 'triceps', 'biceps'], ['back', 'chest', 'biceps', 'shoulders', 'core'], ['shoulders', 'back', 'chest', 'triceps', 'biceps']],
  'Nohy a zadok': [['quads', 'glutes', 'hams', 'quads', 'core'], ['glutes', 'hams', 'quads', 'glutes'], ['hams', 'quads', 'glutes', 'hams', 'core']],
  'Ruky': [['biceps', 'triceps', 'biceps', 'triceps'], ['triceps', 'biceps', 'shoulders', 'triceps'], ['biceps', 'shoulders', 'triceps', 'biceps']],
}

// jeden sval = 4 cviky len naň
const singles: [string, string][] = [
  ['Biceps', 'biceps'], ['Triceps', 'triceps'], ['Predlaktia', 'forearms'], ['Hrudník', 'chest'], ['Chrbát', 'back'],
  ['Trapézy', 'traps'], ['Ramená', 'shoulders'], ['Brucho', 'core'], ['Zadok', 'glutes'], ['Predné stehná', 'quads'],
  ['Zadné stehná', 'hams'], ['Vnútorné stehná', 'adductors'], ['Lýtka', 'calves'],
]
const groups = Object.keys(plans)
for (const [name, slot] of singles) plans[name] = Array.from({ length: 3 }, () => [slot, slot, slot, slot])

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
const log = read<Record<string, { kg: number; reps: number; sets?: number }>>('gym-log', {})
const done = read<Record<string, boolean>>('gym-done', {})
const profile = () => state.profiles[state.active]

const muscleNames: Record<string, string> = {
  Quads: 'Predné stehná', Hamstrings: 'Zadné stehná', Glutes: 'Zadok', Adductors: 'Vnútorné stehná', Calves: 'Lýtka',
  Chest: 'Hrudník', Lats: 'Široký chrbtový sval', 'Upper Back': 'Horný chrbát', 'Lower Back': 'Spodný chrbát', Traps: 'Trapézy',
  'Front Delts': 'Predné ramená', 'Side Delts': 'Bočné ramená', 'Rear Delts': 'Zadné ramená', Biceps: 'Biceps', Triceps: 'Triceps',
  Forearms: 'Predlaktia', Core: 'Stred tela', Abs: 'Brucho', Obliques: 'Šikmé brušné', 'Hip Flexors': 'Ohýbače bedier',
}
const mistakeNames: Record<string, string> = {
  'Knees cave in': 'Kolená padajú dnu', 'Heels come off the floor': 'Päty sa dvíhajú', 'Back rounds': 'Guľatý chrbát',
  'Chest falls forward': 'Hrudník padá dopredu', 'Squat is too shallow': 'Plytký drep',
}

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
  .seg button{flex:1;font-weight:700}
  .seg small{display:block;font-weight:400;font-size:12px;opacity:.75}
  .card{background:#151a23;border:1px solid #252c38;border-radius:16px;margin:8px 0;padding:0 12px}
  .card.now{border:2px solid #c6f94e}
  .card.done{opacity:.6;background:#14231a}
  #list .card>button{border:0;background:none;margin:0;padding:14px 4px}
  .detail{padding-bottom:12px}
  #list .detail button{width:auto;display:inline-block;margin:0;text-align:center}
  #list .detail .on{background:#c6f94e;color:#0b0e13}
  #list .detail .seg button{flex:1}
  .bar{height:6px;border-radius:3px;background:#c6f94e;margin:3px 0 9px}
  .muted{font-size:13px;color:#8b95a7}
  #clear{width:100%;margin-top:8px}
</style>
<div id="app">
  <header><h1>Môj<span>Tréning</span></h1><div id="info"></div></header>
  <div class="row"><select id="profile"></select><button id="add">+ Profil</button></div>
  <div class="row seg"><button id="gym">🏋️ Fitko<small>s činkami a strojmi</small></button><button id="home">🏠 Doma<small>len vlastná váha</small></button></div>
  <div class="row">
    <select id="length"><option value="day">Jeden deň</option><option value="week">Týždeň</option><option value="month">Mesiac</option></select>
    <select id="perWeek"><option value="2">2× týždenne</option><option value="3">3× týždenne</option><option value="4">4× týždenne</option><option value="5">5× týždenne</option></select>
  </div>
  <div class="row" id="focus"></div>
  <div class="row" id="weeks"></div>
  <div id="list"></div>
  <button id="next">Navrhni iné cviky</button>
  <button id="clear">Zrušiť odškrtnutia</button>
  <p id="msg"></p>
</div>`

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
let player: ExercisePlayer | undefined
let base = ''
let catalog: Exercise[] = []
function pick(slot: string, turn: number, used: Set<string>): Exercise | undefined {
  const match = slots[slot][1]
  const usable = catalog.filter((e) =>
    !used.has(e.id) && (state.home ? homeMove.test(e.id) && !equipment.test(e.id) : gymMove.test(e.id)))
  // najprv hlavný sval, ak taký cvik nie je, aj vedľajší
  for (const min of [1, 0.5, 0.2]) {
    const found = usable.filter((e) => e.muscles.some((m) => m.share >= min && match.test(m.name)))
    if (found.length) return found[turn % found.length]
  }
  return undefined
}

// poradie je dôležité: prvý vzor, ktorý sa zhoduje s názvom cviku, vyhrá
const guides: [RegExp, string[]][] = [
  [/leg-curl|nordic/, ['Boky drž pritlačené a stred spevnený.', 'Pokrč kolená a pritiahni päty k zadku.', 'Vracaj sa pomaly, bez švihu.']],
  [/leg-extension/, ['Sadni si tak, aby kolená boli v osi stroja.', 'Vystri nohy a hore krátko zadrž.', 'Spúšťaj pomaly.']],
  [/calf/, ['Postav sa na špičky čo najvyššie.', 'Hore zadrž sekundu.', 'Päty spusti pomaly do natiahnutia.']],
  [/lunge|split-squat|step-up/, ['Urob dosť dlhý krok, trup drž vzpriamený.', 'Klesaj kolmo dole, predné koleno smeruje nad špičku.', 'Zatlač do celej prednej nohy a vstaň.']],
  [/squat|leg-press/, ['Chodidlá na šírku ramien, špičky mierne von.', 'Nádych, boky dozadu a dole, kolená tlač v smere špičiek.', 'Chrbát rovný, päty na zemi alebo opierke. S výdychom hore.']],
  [/deadlift|good-morning|romanian|swing/, ['Kolená mierne pokrčené, chrbát rovný.', 'Ohýbaj sa v bokoch a posúvaj ich dozadu, záťaž drž pri tele.', 'Vystri sa zatlačením bokov vpred, nezakláňaj sa.']],
  [/hip-thrust|bridge/, ['Chodidlá pod kolenami.', 'Zatlač do piat a dvihni boky, stiahni zadok.', 'Neprehýbaj sa v krížoch, spúšťaj pomaly.']],
  [/triceps|press-down|pushdown|skull|kickback|dip/, ['Lakte drž blízko tela a nehýb nimi do strán.', 'Vystri ruky a stiahni triceps.', 'Vracaj sa kontrolovane.']],
  [/curl/, ['Lakte pri tele, ramená uvoľnené.', 'Zdvihni záťaž bez pohupovania trupu.', 'Spúšťaj pomaly takmer do vystretia.']],
  [/raise|reverse-fly/, ['Lakte mierne pokrčené.', 'Dvíhaj zhruba po úroveň ramien, bez švihu.', 'Ramená nedvíhaj k ušiam, spúšťaj pomaly.']],
  [/row/, ['Chrbát rovný, stred spevnený.', 'Ťahaj lakte dozadu a stiahni lopatky.', 'Pomaly vystri ruky, neguľ sa.']],
  [/pulldown|pull-up|chin-up/, ['Začni s vystretými rukami a ramenami dole od uší.', 'Ťahaj lakte dole k bokom, hrudník hore.', 'Vracaj sa pomaly, bez hojdania.']],
  [/bench|push-up|pushup|chest|fly/, ['Lopatky stiahni k sebe a telo spevni.', 'Spúšťaj k hrudníku, lakte zhruba 45° od tela.', 'S výdychom vytlač, ramená nevysúvaj dopredu.']],
  [/shoulder|overhead|press|pike/, ['Spevni brucho a zadok.', 'Tlač priamo nad hlavu.', 'Neprehýbaj sa v krížoch, spúšťaj kontrolovane.']],
  [/plank|dead-bug|bird-dog/, ['Telo drž v jednej línii, nezadržuj dych.', 'Brucho a zadok maj stiahnuté.', 'Skonči, keď sa začneš prehýbať.']],
  [/crunch|sit-up|leg-raise/, ['Kríže drž pri podložke alebo pod kontrolou.', 'S výdychom pohyb veď bruchom, neťahaj za krk.', 'Vracaj sa pomaly.']],
]
const basics = ['Začni s ľahkou záťažou a sleduj 3D ukážku.', 'Pohyb rob pomaly a v plnom rozsahu, ktorý zvládneš bez bolesti.', 'S námahou vydychuj, pri návrate sa nadychuj.']

let open = ''
let timer = 0
const stage = document.createElement('canvas')
stage.id = 'view'

function compare(mistake: Mistake | null, wrong?: boolean) {
  const p = player as unknown as { compare(m: Mistake | null, w?: boolean): void }
  if (wrong === undefined) p.compare(mistake)
  else p.compare(mistake, wrong)
}

function el(tag: string, text = '', cls = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = cls
  return node
}

async function show(e: Exercise) {
  player ??= new ExercisePlayer(stage, { data: base })
  await player.load(e.id, state.sex as 'male' | 'female', e.muscles.map((m) => m.share))
}

function detail(e: Exercise, key: string) {
  const box = el('div', '', 'detail')
  const sexes = el('div', '', 'row seg')
  for (const [id, name] of [['male', 'Muž'], ['female', 'Žena']]) {
    sexes.append(button(name, () => { state.sex = id; render() }, state.sex === id))
  }
  box.append(stage, sexes)

  box.append(el('h4', 'Ako na to'))
  const steps = el('ol', '', 'muted')
  for (const step of guides.find(([pattern]) => pattern.test(e.id))?.[1] ?? basics) steps.append(el('li', step))
  box.append(steps)

  if (e.mistakes?.length) {
    box.append(el('h4', 'Technika'))
    const row = el('div', '', 'row')
    const note = el('div', 'Klikni na chybu a potom porovnaj so správnou formou.', 'muted')
    let chosen: Mistake | null = null
    const set = (b: HTMLElement) => { row.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)) }
    const good = button('✅ Správne', () => {
      if (chosen) compare(chosen, false)
      note.textContent = 'Správna forma'
      set(good)
    })
    row.append(good)
    for (const m of e.mistakes) {
      const name = mistakeNames[m.label] ?? m.label
      const b = button(`❌ ${name}`, () => { chosen = m; compare(m); note.textContent = `Chyba: ${name}`; set(b) })
      row.append(b)
    }
    box.append(row, note)
  }

  box.append(el('h4', 'Zapojené svaly'))
  for (const m of e.muscles) {
    const bar = el('div', '', 'bar')
    bar.style.width = `${m.share * 100}%`
    box.append(el('div', muscleNames[m.name] ?? m.name), bar)
  }

  box.append(el('h4', 'Tvoj výkon'))
  const last = log[e.id]
  const goal = !last ? 'Zatiaľ bez záznamu.'
    : `Minule ${last.sets ? `${last.sets} série × ` : ''}${last.kg} kg × ${last.reps}. Dnes skús ${last.reps < 12 ? `${last.kg} kg × ${last.reps + 1}` : last.kg ? `${last.kg + 2.5} kg × 8` : 'pomalšie alebo sériu navyše'}.`
  box.append(el('div', goal, 'muted'))
  const inputs = el('div', '', 'row')
  const kg = el('input') as HTMLInputElement
  const reps = el('input') as HTMLInputElement
  const sets = el('input') as HTMLInputElement
  kg.type = reps.type = sets.type = 'number'
  sets.placeholder = 'série'
  kg.placeholder = 'kg'
  reps.placeholder = 'opakovania'
  inputs.append(sets, reps, kg)

  const rest = button('⏱ Pauza 90 s', () => {
    clearInterval(timer)
    const end = Date.now() + 90000
    timer = window.setInterval(() => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000))
      rest.textContent = left ? `⏱ ${left} s` : '💪 Ďalšia séria!'
      if (!left) clearInterval(timer)
    }, 250)
  })
  const finish = button(done[key] ? '↩ Ešte nie je hotové' : '✔ Hotovo', () => {
    done[key] = !done[key]
    if (done[key] && Number(reps.value) > 0) {
      log[e.id] = { kg: Number(kg.value), reps: Number(reps.value), sets: Number(sets.value) || 3 }
      save('gym-log', log)
    }
    save('gym-done', done)
    if (done[key]) open = ''
    render()
  }, !done[key])
  const actions = el('div', '', 'row')
  actions.append(rest, finish)
  box.append(inputs, actions)
  return box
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
  $('info').textContent = `v6 · ${catalog.length} cvikov`
  const p = profile()
  save('gym-state2', state)
  $('gym').className = state.home ? '' : 'on'
  $('home').className = state.home ? 'on' : ''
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
  for (const [label, names] of [['Partie spolu', groups], ['Jeden sval', singles.map(([name]) => name)]] as const) {
    const group = document.createElement('optgroup')
    group.label = label
    group.append(...names.map((name) => new Option(name)))
    focus.append(group)
  }
  focus.value = p.weeks[week]
  focus.onchange = () => { p.weeks[week] = focus.value; render() }
  $('focus').replaceChildren('Čo cvičiť:', focus)

  const days = p.length === 'day' ? ['Dnešný tréning'] : weekdays[p.perWeek]
  let current: Exercise | undefined
  let next = true
  $('list').replaceChildren(...days.flatMap((name, day) => {
    const used = new Set<string>()
    const cards = plans[p.weeks[week]][day % 3].map((slot, n) => {
      const e = pick(slot, p.shift + week * 7 + day * 2, used)
      if (e) used.add(e.id)
      const key = `${p.name}|${week}|${day}|${e?.id}`
      const place = `${key}|${n}`
      const now = !!e && !done[key] && next
      if (now) next = false
      const card = el('div', '', `card${done[key] ? ' done' : now ? ' now' : ''}`)
      const head = button('', () => {
        if (!e) return
        open = open === place ? '' : place
        render()
      })
      const text = el('span')
      text.append(el('small', `${done[key] ? '✔ Hotovo · ' : now ? '▶ Teraz cvičíš · ' : ''}${slots[slot][0]}`),
        el('b', e ? e.name : 'pre túto partiu nie je cvik bez náradia'))
      head.append(text, el('i', `${(e && log[e.id]?.sets) || 3} × 8–12`))
      card.append(head)
      if (e && open === place) { card.append(detail(e, key)); current = e }
      return card
    })
    return [el('h4', name), ...cards]
  }))
  if (current) void show(current)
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
$('gym').onclick = () => { state.home = false; open = ''; render() }
$('home').onclick = () => { state.home = true; open = ''; render() }
$('next').onclick = () => { profile().shift++; open = ''; render() }
$('clear').onclick = () => {
  for (const key of Object.keys(done)) if (key.startsWith(`${profile().name}|`)) delete done[key]
  save('gym-done', done)
  render()
}

// dáta skúša na stránke appky a ako zálohu priamo z GitHubu
const sources = ['./data', '.', 'https://raw.githubusercontent.com/cihataykas/talktofit-3d-exercises/main/data']

async function start() {
  $('msg').textContent = 'Načítavam cviky…'
  for (const data of sources) {
    try {
      const json: unknown = await (await fetch(`${data}/catalog.json`)).json()
      if (!Array.isArray(json) || !json.length) continue
      catalog = json as Exercise[]
      base = data
      $('msg').textContent = ''
      render()
      return
    } catch { /* skúsi ďalší zdroj */ }
  }
  $('msg').textContent = 'Cviky sa nepodarilo načítať. Skontroluj internet a obnov stránku.'
}

void start()
