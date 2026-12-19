import { days,titles,waves,checklist,warmup } from '../logic/data.js'
import { dateFor, pending } from '../logic/calendar.js'
import { workout,slotList,substitute } from '../logic/program.js'
import { seconds,clock } from '../logic/timers.js'
import { peak } from '../logic/gate.js'
import { icon,button,esc,fmt,pad,ring,toggle,checkIn } from './shared.js'

function weekStrip(block,week,day) {
  return `<div class="weekstrip">${days.map((name,i)=>{
    const key = week+'-'+i
    const date = dateFor(block,key)
    const rest = !slotList(week,i).length
    return button('go '+key,`<span>${name.slice(0,3)}</span><b>${+date.slice(-2)}</b>
      ${rest?icon('moon',14):workout(block,key).complete?icon('check',16):'<i></i>'}`,
      (day===i?'selected ':'')+(rest?'off':''),name+' '+fmt(date)+(rest?', rest day':''))
  }).join('')}</div>`
}

function hero(block,w) {
  const {week,day,items,total,key} = w
  return `<section class="hero">
    <div class="banner"><div class="intro">
      <div class="eyebrow"><i></i>Week ${week} <span>/</span> ${waves[week-1]??'Catch-up'}</div>
      <h1>${week>8 && !day?'Paused bench':titles[day]}</h1>
      <div class="meta">${icon('program',17)}${fmt(dateFor(block,key),{weekday:'long',month:'short',day:'numeric'})}
      ${items.length?`<span></span>${icon('today',17)}${items.length} exercise${items.length>1?'s':''}<span></span>${total} sets`:''}</div>
    </div></div>${weekStrip(block,week,day)}</section>`
}

export function reminders(block,date,exclude) {
  return pending(block,date).filter(k=>k!==exclude).map(k=>`<div class="card reminder">
    <small>Week ${k.split('-')[0]} · ${days[k.split('-')[1]]}</small>${checkIn(k,block.sessions[k])}</div>`).join('')
}

function warmCard(w,timer,now) {
  const active = timer?.key===w.key
  const label = active ? warmup[timer.step][1] : w.session.warmDone?'Warm-up complete':'3-minute warm-up'
  return `<div class="card compact warm">
    ${button('warmDetails',`<span class="symbol">${icon('flame',23)}</span>
      <span><b>${label}</b><small>${active?'<span data-warm>'+clock(seconds(timer,now))+'</span> · Step '+(timer.step+1)+'/4':'Shoulders & elbows · 4 steps'}</small></span>`,'line')}
    ${button(active?'warmDetails':w.session.warmDone?'warmDetails':'warm start',icon(active?'timer':w.session.warmDone?'check':'play'),'primary round',active?'Show timer':w.session.warmDone?'Review warm-up':'Start warm-up')}
  </div>`
}
function progress(block,w) {
  const sessions = days.filter((_,i)=>workout(block,w.week+'-'+i).complete).length
  return `<div class="card progress ${w.complete?'complete':''}"><div class="line">
    ${ring(w.total?w.done/w.total:1,`${w.done}<small>/${w.total}</small>`)}
    <div><h3>${w.complete?'Session complete':'Session progress'}</h3><small>${sessions}/${w.week>8?1:5} this week</small></div></div>
    <div class="segments">${w.items.map(ex=>`<div><i style="width:${ex.complete?100:100*ex.done/ex.count}%"></i></div>`).join('')}</div>
    </div>`
}

function gateStatus(w) {
  const {session,info,week} = w
  if (w.day!==0) return ''
  return `<div class="card gate">
    <h3>${icon('shield')} Bench readiness</h3>
    <p>Calendar week ${week} · Bench week ${Math.min(8,info.row)}</p>
    ${toggle('session manual','Start in Gate Mode',session.manual)}
    ${info.mode==='gate'||info.active?`<div class="notice">
      <b>${info.clean===2?'Unlocked!':info.mode==='gate'?'Gate Mode':'Next Monday · Gate Mode'}</b>
      <p>${info.reason}</p>
      <b>Clean Mondays: ${info.clean}/2</b>
      <div class="segments">${[1,2].map(n=>`<div><i style="width:${info.clean>=n?100:0}%"></i></div>`).join('')}</div>
      <p>Light work only if settled. No extra sets. Two clean Mondays with normal technique and no extra morning stiffness unlock bench.</p></div>`:''}
    </div>`
}

function painControls(ex) {
  const {peak,swap,cut,skip} = ex.slot
  const alternative = substitute(ex.id), i=ex.index
  if (skip||swap) return `<div class="notice">${skip?'Slot skipped':'Only after symptoms settle, only if painless.'}
    ${button(skip?'slot '+i+' skip':'swap '+i,skip?'Undo skip':'Undo swap')}
    ${swap?button('slot '+i+' skip','Skip slot'):''}</div>`
  if (peak>=6) return `<div class="danger notice"><b>Stop the painful lift.</b>
    ${alternative?`<p>Only after symptoms settle, only if painless.</p>${button('swap '+i,'Swap to '+alternative,'wide')}`:''}
    ${button('slot '+i+' skip','Skip slot','wide')}</div>`
  if (peak>=4||cut) return `<div class="caution notice"><b>Stop the set.</b> Continue only if pain returns to 0–3.
    ${button('cut '+i,cut?'3 s tempo · Undo pain cut':'Apply Pain Cut (−10% + 3 s tempo)','wide')}</div>`
  return ''
}

function setRow(ex,set,i) {
  if (set.omitted) return ''
  const id = ex.index+' '+i
  const current = !set.done && ex.sets.findIndex(s=>!s.done)===i
  const name = ex.main && !i?'Top':i+1
  const blocked = ex.slot.peak>=6 && !ex.slot.swap && !set.done
  return `<div class="set ${current?'current':set.done?'checked':''}">
    <b>${name}</b><div class="stepper">
      ${button('step '+id+' -1',icon('minus',17),'','Decrease set '+(i+1)+' by 2.5 kg')}
      ${button('weight '+id,set.kg??'—','kg','Set '+(i+1)+' weight '+(set.kg??'unset')+' kg'+(ex.bar?', plate calculator':''))}
      ${button('step '+id+' 1',icon('plus',17),'','Increase set '+(i+1)+' by 2.5 kg')}</div>
    ${button('reps '+id,set.reps,'reps','Set '+(i+1)+' reps, '+set.reps)}
    <button type="button" data-act="check ${id}" class="confirm" aria-label="${set.done?'Undo':'Complete'} set ${i+1}" aria-pressed="${set.done}" ${blocked?'disabled':''}>${icon('check',23)}</button>
  </div>`
}
function prescription(ex) {
  if (ex.finished) return 'All bench rows complete'
  if (ex.main) {
    if (ex.row===8) return '1 × 1 @ RPE 9–9.5 · '+(ex.testRange.join('–')+' kg if ready')
    return `1 × ${ex.range[0]} @ RPE ${ex.target} + ${ex.count-1} × 5 back-offs`
  }
  return `${ex.count} × ${ex.range.join('–')}${ex.target==='Easy'?' · Easy · 3+ reps left':' @ RPE '+ex.target}`
}

function detail(ex,w) {
  const i = ex.index, slot=ex.slot
  const test = ex.main && ex.row===8
  return `<div class="body">
    ${ex.held?`<div class="notice"><b>Held due to high RPE</b><p>${ex.held}</p></div>`:''}
    ${test?`<div class="notice">Use spotters or safeties. Build with easy singles. One heavy single only if ready. Stop lighter if the next jump would exceed RPE 9.5. Skip the test if symptoms return. ${i===0 && !w.day?'Only test with a settled elbow and pain-free warm-ups.':'If fatigued, use an easy triple and stop.'}
    ${button('slot '+i+' skip',slot.skip?'Restore test':'Skip test','wide')}</div>`:''}
    ${ex.id==='rdl' && [3,7].includes(w.week) && !w.session.taper?toggle('session tired','Lower back tired from Thu?',w.session.tired):''}
    ${painControls(ex)}
    ${!ex.main&&!ex.gate&&!ex.easy&&!slot.swap&&ex.range.length>1?'<small>Add reps before load.</small>':''}
    ${slot.skip?'':`<div class="set columns"><span>Set</span><span>Weight (kg${ex.db?'/hand':''})</span><span>Reps</span><span>Done</span></div>
      ${ex.sets.map((set,j)=>setRow(ex,set,j)).join('')}
      ${ex.main && !test?`<div class="backoff ${[3,7].includes(ex.row)?'highlight':''}">
      <small>${[3,7].includes(ex.row)?'Sets of 5 feeling grindy? ':''}Back-offs · ${ex.back} kg</small>
      ${toggle('slot '+i+' relief','−12.5% Grinder Relief',slot.relief)}</div>`:''}`}
    <div class="measure">
      ${button('rpe '+i,`${ex.main?'Top RPE':'RPE'} <b>${slot.rpe??'—'}</b>${icon('down',16)}`)}
      ${button('pain '+w.key+' peak '+i,`Peak pain <b>${slot.peak??'—'}</b>${icon('down',16)}`,slot.peak>=6?'danger':slot.peak>=4?'caution':'')}
    </div>
    ${ex.action==='easy'?`<div class="notice">${!slot.decision?`Moved well — add 2.5 kg next time?
    <div class="pair">${button('decision '+i+' accept','Accept','primary')}${button('decision '+i+' dismiss','Dismiss')}</div>`:
    (slot.decision==='accept'?'+2.5 kg accepted':'Suggestion dismissed')+button('decision '+i,'Undo','plain')}</div>`:''}
    ${ex.increase?'<p class="accent">Target reached. Add the smallest increment next time.</p>':''}
    <details><summary>${icon('bulb',17)} Coaching cue ${icon('down',16)}</summary><p>${ex.cue}</p>
    ${!ex.main&&!ex.gate&&ex.range.length===1?'<p>Increase only after a comfortable session.</p>':''}</details>
  </div>`
}

function exerciseCard(ex,w,open) {
  const rest = ex.rest[0]>=120?ex.rest.map(n=>n/60).join('–')+' min':ex.rest.join('–')+' s'
  return `<article class="card exercise ${open?'expanded':''}" id="ex${ex.index}">
    ${button('expand '+ex.index,`<span class="badge">${ex.complete?icon('check'):pad(ex.index+1)}</span>
    <div><h2>${ex.name}</h2><div class="sub">${prescription(ex)} <span>${icon('time',14)}${rest}</span></div></div>
    ${icon('down')}`,'line title')}
    ${open&&!ex.finished?detail(ex,w):''}</article>`
}

export function today(state,key,open,date,now) {
  const {block,timers} = state
  const w=workout(block,key), s=w.session
  const top = hero(block,w)+reminders(block,date,key)
  if (!w.items.length) return top+`<div class="card empty">${icon('moon',36)}<h2>Time to recover</h2><p>Pick another day above to view a workout.</p></div>`
  return top+`<div class="layout"><aside>
    ${progress(block,w)}
    ${warmCard(w,timers.warm,now)}
    <div class="card compact">${button('pain '+key+' before',`<span class="symbol">${icon('pulse',23)}</span>
    <span><b>Elbow check</b><small>Before training</small></span><strong>${s.before??'—'}/10</strong>${icon('right',16)}`,'line')}</div>
    ${gateStatus(w)}
    </aside><div class="lifts">
    ${w.day===1?`<div class="card"><h3>Low-bar pre-flight</h3>${checklist.map((text,i)=>toggle('session check'+i,text,s['check'+i])).join('')}</div>`:''}
    ${w.week===7&&w.day===5?`<div class="card"><h3>Mini-Taper Before Test Week</h3>${toggle('session taper','2 easy sets for all three lifts',s.taper)}</div>`:''}
    ${w.items.map(ex=>exerciseCard(ex,w,open.has(ex.index))).join('')}
    <div class="card notes">
      <label>Session notes<textarea data-input="notes" rows="2" placeholder="How did the session feel?">${esc(s.notes??'')}</textarea></label>
      <small>Session peak · ${s.slots.some(slot=>slot.peak!=null)?peak(s):'—'}/10</small>
      ${checkIn(key,s)}
      ${!w.day?toggle('session failedCheck','Technique changed or extra stiffness',s.failedCheck):''}
    </div>
    </div></div>`
}
