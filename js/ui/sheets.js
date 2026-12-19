import { button,icon,esc,ring,cap } from './shared.js'
import { plates } from '../logic/plates.js'
import { warmup,lifts } from '../logic/data.js'
import { seconds,clock } from '../logic/timers.js'
import { defaults } from '../logic/rollover.js'

export function sheet(title,body) {
  return `<div class="line sheethead"><h2 id="sheet-title">${title}</h2>${button('close',icon('close'),'plain','Close')}</div>${body}<p id="error" role="alert"></p>`
}
export function choices(action,list,current,cls='') {
  return `<div class="choices ${cls}">${list.map(v=>button(action+' '+v,v,(v===current?'selected ':'')+(cls==='pain'?v>=6?'red':v>=4?'amber':'green':''))).join('')}</div>`
}
export const numeric = (id,value,label,minimum=0) => `<label>${label}<input type="number" inputmode="decimal" id="${id}" min="${minimum}" step="any" max="9999" value="${value??''}"></label>`
export function plateInfo(kg) {
  const {side,load,remainder}=plates(kg)
  const colors={25:'#0b7a64',20:'#3b7ea6',15:'#e0a93b',10:'#58b79d',5:'#8fa3b5',2.5:'#172b40',1.25:'#c3cdd6'}
  const stack=side.map((v,i)=>`<i style="background:${colors[v]};height:${22+v*3}px;animation-delay:${Math.min(i,4)*40}ms"></i>`).join('')
  return `<div class="bar"><div>${stack}</div><span></span><div>${stack}</div></div>
    <h3>${load} kg · 20 kg bar</h3>
    <p>${kg<20?'Bar only / not loadable':side.length?'Per side · '+side.join(' + ')+' kg':'Bar only'}</p>
    ${remainder?'<p>Closest load · '+load+' kg. Remainder '+remainder+' kg.</p>':''}`
}
export function warmSheet(timer,now) {
  const step=timer?.step??0, remaining=timer?seconds(timer,now):40
  return sheet('3-minute warm-up',`
    <div class="warmring">${ring(remaining/warmup[step][0],'<span data-warm>'+clock(remaining)+'</span>')}</div>
    <div class="pair">${timer?
      button('warm '+(timer.end?'pause':'resume'),timer.end?'Pause':'Resume','primary')+button('warm skip',icon('skip')+' Skip step'):
      button('warm start',icon('play')+' Start','primary')}</div>
    ${warmup.map(([duration,title,cue],i)=>`<div class="warmstep ${step===i?'accent':''}"><b>${clock(duration)} · ${title}</b><p>${cue}</p></div>`).join('')}`)
}
export function goalSheet(goal) {
  return sheet(goal?'Edit milestone':'New milestone',`
    <label>Name<input id="name" maxlength="64" value="${esc(goal?.name??'')}" placeholder="First local meet"></label>
    ${numeric('amount',goal?.kg,'Total (kg)',1)}
    ${button('saveGoal '+(goal?.id??''),'Save milestone','primary wide')}
    ${goal?button('remove '+goal.id,'Delete milestone','wide danger'):''}`)
}
export function rollSheet(block) {
  const values=defaults(block)
  return sheet('Roll over to Block '+(block.number+1),'<p>Confirm the new tested maxes in kg. The current block will be archived and the bench gate reset.</p>'+
    lifts.map(id=>numeric(id,values[id],cap(id)+' (kg)',20)).join('')+button('confirmRoll','Confirm & start new block','primary wide'))
}
