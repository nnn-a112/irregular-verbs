export type CardState={s:number;d:number;reps:number;lapses:number;last:number|null;introduced:number|null;due:number|null}
export type Grade=0|1|2|3
const DAY=86400000
export function newState():CardState{return{s:0,d:5,reps:0,lapses:0,last:null,introduced:null,due:null}}
export function applyGrade(st:CardState,g:Grade,isNew:boolean):CardState{
 const now=Date.now();const n={...st,reps:st.reps+1,last:now,introduced:st.introduced??now}
 if(isNew){
   if(g===3){n.s=7;n.d=4;n.due=now+7*DAY}
   else if(g===2){n.s=3;n.d=5;n.due=now+3*DAY}
   else if(g===1){n.s=1;n.d=5;n.due=now+DAY}
   else{n.s=0.5;n.d=6;n.due=now+DAY;n.lapses++}
   return n
 }
 const s=Math.max(st.s,0.5)
 if(g===0){n.lapses++;n.d=Math.min(10,st.d+1);n.s=Math.max(0.5,s*0.4);n.due=now+DAY}
 else if(g===1){n.d=Math.min(10,st.d+0.5);n.s=s*1.2;n.due=now+Math.max(1,Math.round(n.s))*DAY}
 else if(g===2){n.s=s*Math.max(1.6,2.2-(st.d-5)*0.08);n.due=now+Math.min(180,Math.round(n.s))*DAY}
 else{n.d=Math.max(1,st.d-0.5);n.s=s*3.2;n.due=now+Math.min(180,Math.round(n.s))*DAY}
 return n
}
export function intervalLabel(st:CardState,g:Grade,isNew:boolean):string{
 const n=applyGrade(st,g,isNew);const days=Math.max(1,Math.round(((n.due??Date.now())-Date.now())/DAY))
 return days>=30?`約${Math.round(days/30)}か月後`:`${days}日後`
}
