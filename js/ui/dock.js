import { button,icon,fmt } from './shared.js'
import { seconds,clock } from '../logic/timers.js'

export function header(tab,week,date) {
  return `<div class="brand"><svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><path fill="currentColor" d="M6 3h29l-4 7H11l-1 3h18l-4 7H0zM4 23h19l1-2h8l-4 12H0l3-7h18l1-2H4z"/></svg>Strength Block</div>
  <div class="line"><span class="saved">${icon('shield',16)} Saved locally</span>
  ${tab==='Today'?button('picker',icon('program',18)+' Week '+week+icon('down',16)):fmt(date)}</div>`
}
export function footer(tab,rest,show,now) {
  return `${show||rest?`<div class="dock"><div class="dockrow">
    <div class="restlabel">${icon('timer',22)} <span>Rest timer</span><strong data-rest>${rest?clock(seconds(rest,now)):'0:00'}</strong></div>
    <div class="presets">${[60,90,120,180,240,300].map(t=>button('rest '+t,t<120?t+'s':t/60+'m',rest?.duration===t?'selected':'')).join('')}</div>
    <div class="restbuttons">${button('rest add','+30s')}${button('rest stop',icon('stop',15)+'<span>Stop</span>','','Stop rest timer')}</div>
    </div></div>`:''}
    <nav>${['Today','Program','Dashboard','Settings'].map(name=>button('tab '+name,icon(name.toLowerCase(),22)+name,tab===name?'active':'')).join('')}</nav>`
}
