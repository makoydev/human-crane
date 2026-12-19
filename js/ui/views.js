import { days,waves,lifts,titles } from '../logic/data.js'
import { dateFor,canRoll } from '../logic/calendar.js'
import { countLogged } from '../logic/backup.js'
import { timeline,peak } from '../logic/gate.js'
import { workout,keys,mainPlan } from '../logic/program.js'
import { milestones,scores,points,record,recordTotal } from '../logic/scores.js'
import { icon,button,num,esc,heading,fmt,toggle,cap,count } from './shared.js'
import { reminders } from './workout.js'

export function weeks(block,week) {
  return `<div class="weeks">${Array.from({length:block.weeks},(_,i)=>button('week '+(i+1),i+1,week===i+1?'selected':'','Week '+(i+1))).join('')}</div>`
}

function plannedTable(block) {
  return `<details class="planned"><summary>${icon('list')} All eight main-lift rows ${icon('down',16)}</summary>
    <small>Planned top / back-off in kg. Monday bench follows its own row.</small>
    <div class="scroll"><table><thead><tr><th>Row</th><th>Bench</th><th>Squat</th><th>Deadlift</th></tr></thead>
    <tbody>${waves.map((label,i)=>`<tr><th scope="row">${i+1}</th>${lifts.map(id=>{
      const p=mainPlan(block,id,i+1)
      return `<td>${p.testRange?p.testRange.join('–'):p.weight+' / '+p.back}</td>`
    }).join('')}</tr>`).join('')}</tbody></table></div>
  </details>`
}

export function program(block,week,history=false) {
  const bench=timeline(block)
  const last=bench.at(-1)
  const sessions=keys(block).filter(key=>key.startsWith(week+'-')).map(key=>workout(block,key,bench))
  return heading(history?'Block '+block.number:'Program',history?'History · Read only':'Block '+block.number+' · '+block.weeks+' weeks')+
    (history?button('backHistory',icon('left')+' Back to settings','plain'):'')+
    `<div class="card">${weeks(block,week)}
    <h2>Week ${week} · ${waves[week-1]??'Bench catch-up'}</h2>
    <p>${fmt(dateFor(block,week+'-0'))} – ${fmt(dateFor(block,week+'-6'))} · ${sessions.length} sessions</p>
    ${plannedTable(block)}
    </div><div class="overview">${sessions.map(w=>{
      const {day,info,session}=w
      const title = `${days[day]} · ${week>8?'Bench catch-up':titles[day]}`
      return `<article class="card">
      ${history?'<h3>'+title+'</h3>':button('go '+w.key,`<h3>${title}</h3>${icon(w.complete?'check':'right')}`,'line plain')}
      ${!day?'<small>'+ (info.mode==='gate'?'Gate · '+info.clean+'/2':'Bench week '+Math.min(info.row,8))+' · '+info.reason+'</small>':''}
      ${w.items.map(ex=>`<div class="summary"><b>${ex.name}</b>
        <small>${ex.slot.skip?'Skipped':ex.finished?'Complete':ex.main?
        ex.row===8?(ex.testRange.join('–')+' kg if ready'):ex.weight+' kg × '+ex.range[0]+' + '+(ex.count-1)+' × 5 at '+ex.back+' kg':
        ex.count+' × '+ex.range.join('–')+' · '+(ex.weight!=null?ex.weight+' kg · ':'')+'RPE '+ex.target}</small>
        ${ex.held?'<small>Held due to high RPE · '+ex.held+'</small>':''}
        ${history?`<p>${ex.sets.filter(s=>s.done).map(s=>s.kg+' kg × '+s.reps).join(', ')||'No sets logged'}<br>RPE ${ex.slot.rpe??'—'} · Peak ${ex.slot.peak??'—'}</p>`:''}
      </div>`).join('')}
      ${history?`<p>Before ${session.before??'—'} · Next AM ${session.am??'—'}</p><p>${esc(session.notes??'')}</p>`:''}
      </article>`
    }).join('')}</div>
    ${!history && week===block.weeks && (last.nextRow<=8 || last.active)?button('extra','Add bench catch-up week','wide'):''}`
}

function spark(values) {
  if (!values.length) return '<small>No top sets yet</small>'
  const min=Math.min(...values), range=Math.max(1,Math.max(...values)-min)
  const coords=values.map((v,i)=>[4+88*i/Math.max(1,values.length-1),26-20*(v-min)/range])
  return `<svg width="96" height="32" aria-label="Estimated max trend"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${coords.join(' ')}"/>${coords.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="currentColor"/>`).join('')}</svg>`
}
function trend(block) {
  const bench=timeline(block)
  const colors=['#8fa3b5','#172b40','#0b7a64']
  const data=bench.map((info,i)=>{
    const s=block.sessions[(i+1)+'-0']
    return [s?.before,s?.slots.some(x=>x.peak!=null)?peak(s):null,s?.am]
  })
  const x=i=>28+i*32, y=v=>132-12*v, width=x(data.length)
  return `<h2>Monday elbow pain</h2>
  <p>${['Before','Peak','Next AM'].map((s,i)=>`<span style="color:${colors[i]}">● ${s}　</span>`).join('')}</p>
  <div class="scroll"><svg viewBox="0 0 ${width} 162" style="min-width:${data.length*30}px" role="img" aria-label="Monday pain scores, dashed threshold at 3">
    ${bench.map((b,i)=>`${b.mode==='gate'?`<rect x="${x(i)-12}" y="4" width="24" height="136" rx="4" fill="#fff3da"/>`:''}<text x="${x(i)}" y="155">W${i+1}</text>`).join('')}
    ${[0,3,5,10].map(v=>`<text x="7" y="${y(v)+4}">${v}</text><path d="M16 ${y(v)}H${width}" stroke="${v===3?'#c98a1b':'#e1e8e6'}" stroke-dasharray="${v===3?'4 3':'0'}"/>`).join('')}
    ${colors.map((color,j)=>data.map((row,i)=>{
      const prev=data[i-1]?.[j], v=row[j]
      if(v==null)return ''
      return `${prev==null?'':`<path d="M${x(i-1)} ${y(prev)}L${x(i)} ${y(v)}" stroke="${color}" stroke-width="2"/>`}<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="${color}"/>`
    }).join('')).join('')}</svg></div>
    <small>${data.flat().some(x=>x!=null)?'Dashed line · 3/10 threshold. Shaded weeks · Gate Mode.':'Log a Monday pain score to start your trend.'}</small>`
}

// Progress bar as a share of the highest milestone (the record), one tick per milestone.
function road(total,list) {
  const at=kg=>Math.min(100,100*kg/list.at(-1).kg)
  const next=list.find(m=>m.kg>total)
  return `<div class="road"><div class="roadbar"><i style="width:${at(total)}%"></i>
    ${list.slice(0,-1).map(m=>`<span style="left:${at(m.kg)}%"></span>`).join('')}</div>
    <div class="line"><b>${num(total)} kg</b><small>${next?'Next · '+(next.name?esc(next.name)+' · ':'')+next.kg+' kg · '+num(next.kg-total)+' kg to go':'Record reached'}</small></div></div>`
}

export function dashboard(state,date) {
  const {block,settings}=state
  const {total,results}=scores(block)
  const {dots,gl}=points(total,settings.bw,settings.sex)
  return heading('Dashboard','Block '+block.number+' · '+count(countLogged(block),'session')+' logged')+reminders(block,date)+`
    <div class="overview">
    <div class="card stats"><h3>Current Total</h3><strong>${num(total)} <small>kg</small></strong>
      <p>Higher of tested max or best estimated 1RM per lift this block.</p>
      <div class="pair"><div>DOTS <b>${dots.toFixed(1)}</b></div><div>IPF GL <b>${gl.toFixed(1)}</b></div></div>
      ${button('setting bw',settings.bw+' kg · '+cap(settings.sex)+'’s scoring '+icon('edit',16),'plain')}
    </div>
    <div class="card"><h2>Lifts</h2>${lifts.map(id=>{
      const {tested,latest,estimates}=results[id]
      return `<div class="line lift"><div><b>${cap(id)}</b><small>Tested ${tested} kg · e1RM ${num(latest)}</small></div>${spark(estimates)}</div>`
    }).join('')}</div>
    <div class="card">${trend(block)}</div>
    <div class="card"><h2>Road to Austin Perkins (−74 kg)</h2>
      <p>${recordTotal} kg · ${record.squat} squat / ${record.bench} bench / ${record.deadlift} deadlift</p>
      ${road(total,milestones(state.milestones))}
      <div class="track">${milestones(state.milestones).map(m=>`<div class="line ${total>=m.kg?'hit':''}">
      <i>${total>=m.kg?icon('check',15):''}</i>${m.name?button('goal '+m.id,esc(m.name)+' · '+m.kg+' kg '+icon('edit',16),'plain'):m.kg+' kg'}</div>`).join('')}</div>
      ${button('goal',icon('plus')+' Add milestone','wide')}</div></div>`
}

export function settings(state,date,canShare) {
  const {settings:s,block:b}=state
  const value=(action,name,v)=>button(action,`${name} <span>${v} ${icon('right',16)}</span>`,'line plain')
  return heading('Settings','Block '+b.number)+`<div class="overview">
    <div class="card"><h2>Lifter</h2>
    ${value('setting bw','Bodyweight',s.bw+' kg')}${value('sex','Scoring (DOTS / IPF GL)',cap(s.sex))}
    ${value('date','Block starts',b.start)}
    <h3>Current maxes</h3>
    ${lifts.map(id=>value('max '+id,cap(id),scores(b).results[id].tested+' kg')).join('')}
    <small>Training loads change on rollover. A heavier logged single takes precedence.</small></div>
    <div class="card"><h2>Timers & feedback</h2>
    ${toggle('toggle auto','Auto-start rest timer',s.auto)}
    ${toggle('toggle sound','Sound',s.sound)}
    ${toggle('toggle vibrate','Vibration',s.vibrate)}
    <h2>Backup</h2><p>Stored in this browser on this device. Export regularly and before clearing browser data.</p>
    ${button('export',icon('download')+' Export Backup (JSON)','wide')}
    ${canShare?button('share',icon('share')+' Share backup','wide'):''}
    ${button('import','Import Backup (JSON)','wide')}
    <input type="file" accept=".json,application/json" id="file" hidden></div>
    <div class="card"><h2>Training blocks</h2>
    <button class="primary wide" data-act="roll" ${canRoll(b,date)?'':'disabled'}>Roll Over to Block ${b.number+1}</button>
    ${canRoll(b,date)?'<p>Archive this block and scale the next eight weeks.</p>':'<p>Available after week 8 or when its Saturday session is complete.</p>'}
    <h3>History</h3>${state.history.map((old,i)=>value('history '+i,'Block '+old.number,count(countLogged(old),'session'))).join('')||'<p>Completed blocks will appear here.</p>'}</div>
    <div class="card"><h2>When to get help</h2><p>Recurring heavy-bench pain deserves a sports physiotherapy or sports medicine assessment. Seek urgent care for new numbness, sudden weakness, a snap with loss of function, severe pain with difficulty moving, or a hot swollen elbow with fever.</p>
    ${button('reset','Reset all data','danger wide')}</div></div>`
}
