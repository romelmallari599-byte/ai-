// Floor plan data. Change the house here; build.js turns it into the 3D model.
export const S=0.5;            // metres per graph-paper square. All plan positions below are [column, row] in squares.
export const COLS=18, ROWS=46; // lot size in squares; row 0 = back of the lot, row 46 = road
export const GL=1.5;           // garage level above the road
export const FL=1.6, WH=2.7;   // house floor above the road, ceiling height (metres)
export const LH=4.1;           // ceiling of the living area above the floor
export const X=c=>(c-COLS/2)*S, Z=r=>(r-ROWS/2)*S;
// driveway: climbs from the road (row 46) to the garage level at the middle of the lot (row 23), eased at both ends
export const RAMP=[23,46];
export const rampY=r=>{const t=Math.min(1,Math.max(0,(RAMP[1]-r)/(RAMP[1]-RAMP[0])));return .03+(GL-.03)*(t-Math.sin(t*2*Math.PI)/(2*Math.PI)*.15)};

// where the car stands: middle of the car, [column,row]
export const CAR=[14.35,13.6];

// rects are [col0,row0,col1,row1]; "at" is where to stand and look in walk mode
export const rooms=[
 {n:'Living area',r:[[.3,30.6,11.7,35.7]],f:'wood',l:[5,33.4],at:[10.6,35,4,31.5]},
 {n:'Dining area',r:[[.3,25.4,6.2,30.6]],f:'wood',l:[4,28.6],at:[7.9,29.7,3.2,26.9]},
 {n:'Kitchen',r:[[6.2,25.4,11.7,30.6]],f:'wood',l:[9,28],at:[7,30.6,10.6,26]},
 {n:'Hallway',r:[[.3,7.7,2.5,25.4]],f:'wood',l:[1.4,17],at:[1.4,26.4,1.4,8]},
 {n:'Bedroom 01',r:[[2.7,7.7,11.7,12.9]],f:'wood',l:[7.2,10.2],at:[3.4,8.5,10.4,11.6]},
 {n:'Bedroom 02',r:[[2.7,13.1,11.7,17.7]],f:'wood',l:[7.2,15.4],at:[3.6,16.8,10.6,13.9]},
 {n:'Bedroom 03',r:[[2.7,17.9,11.7,22.5]],f:'wood',l:[7.2,20.2],at:[3.6,18.8,10.6,21.7]},
 {n:'Toilet 01',r:[[2.7,22.7,11.7,25.2]],f:'tile',l:[7.2,24],at:[3.3,24.5,9,23.2]},
 {n:'Toilet 02',r:[[7.1,4.3,11.7,7.5]],f:'tile',l:[9.4,5.9],at:[8,7,10,4.6]},
 {n:'Dirty kitchen',r:[[.3,4.3,6.9,7.5]],f:'tile',l:[3.8,5.9],at:[1.3,7.2,5.6,4.6]},
 {n:'Terrace',r:[[.5,36,11.7,40]],f:'stone',l:[5.6,38],at:[11,39.4,3,36.6]},
 {n:'Garage',r:[[12,5,17.2,23]],f:'conc',l:[14.6,14],at:[16.6,4.4,13.8,12.5],g:1},
 {n:'Ramp',r:[[12,23,17.2,46]],f:'conc',l:[14.6,36],at:[14.8,47,13.6,26],g:1},
 {n:'Back yard',r:[[.3,.3,12,4]],f:'conc',l:[6,2],at:[10.5,2.6,2,4],g:1},
];
for(const o of rooms){
  o.a=o.r.reduce((s,q)=>s+(q[2]-q[0])*(q[3]-q[1]),0)*S*S;
  const g=i=>o.r.map(q=>q[i]); o.b=[Math.min(...g(0)),Math.min(...g(1)),Math.max(...g(2)),Math.max(...g(3))];
  o.w=(o.b[2]-o.b[0])*S;o.h=(o.b[3]-o.b[1])*S;
}
export const fm=v=>v.toFixed(2).replace(/0$/,'');

// walls: dir 'h' runs along columns at a fixed row, 'v' runs along rows at a fixed column.
// openings: [from,to,sill,head,panes]; doors start at 0
export const D=2.1, ext=.15, int=.1;
export const walls=[ // centre lines. The left wall is the firewall: it sits on the property line and has no openings.
 ['h',4.15,.15,11.85,ext,[[1,2.7,0,D],[3.5,6.5,1.1,D],[8.9,10.1,1.5,D]]],
 ['v',.15,4.15,35.85,ext,[]],
 ['v',11.85,4.15,35.85,ext,[[5.3,6.5,1.5,D],[8.8,11.8,.9,D],[13.9,16.9,.9,D],[18.7,21.7,.9,D],[23.3,24.5,1.5,D],[26.9,29.9,1.05,D],[31.4,34.8,.6,2.4,2]]],
 ['h',35.85,.15,11.85,ext,[[1,7.4,.04,2.5,3],[8.7,11,0,2.5]]],
 ['h',7.6,.15,11.85,int,[[.6,2.2,0,D],[7.5,9,0,D]]],
 ['v',7,4.15,7.6,int,[]],
 ['v',2.6,7.6,25.3,int,[[8,9.6,0,D],[15.9,17.5,0,D],[18.1,19.7,0,D],[23.5,25,0,D]]],
 ['h',13,2.6,11.85,int,[]],
 ['h',17.8,2.6,11.85,int,[]],
 ['h',22.6,2.6,11.85,int,[]],
 ['h',25.3,2.6,11.85,int,[]],
];
// door leaves standing open: [hinge col,row, end col,row, material]
// doors, drawn open: [hinge col,row, end col,row, finish, direction when closed]
export const doors=[[.68,7.4,.68,5.9,'veneer',1,0],[1.08,4.4,1.08,5.85,'trim',1,0],[7.58,7.4,7.58,6,'veneer',1,0],[2.74,8.08,4.25,8.08,'veneer',0,1],[2.74,17.42,4.25,17.42,'veneer',0,-1],[2.74,18.18,4.25,18.18,'veneer',0,1],[2.74,24.92,4.15,24.92,'veneer',0,-1],[10.9,35.6,10.9,33.45,'walnut',-1,0]];
// plants: [col,row,kind,scale,level]
const line=(a,b,d,f)=>Array.from({length:Math.floor((b-a)/d)+1},(_,i)=>f(a+i*d,i));
export const plants=[[1.7,43.5,'fig',1.9,0],[3.6,42.7,'phil',1.75,0],[1.15,42.1,'phil',1.15,0],[5.1,43.7,'phil',1.45,0],[6.7,42.5,'phil',1.6,0],[7.6,44.2,'phil',1.1,0],[2.9,44.6,'phil',1.1,0],[.95,44.7,'phil',.95,0],
 ...line(3.7,8,.55,c=>[c,45.15,'grass',1,0]),...line(1,8,.62,(c,i)=>[c,40.62,i%3===1?'phil':'grass',i%3===1?.85:.9,.9]),
 ...line(1.5,45.2,.72,(r,i)=>[17.48,r,i%3?'grass':'phil',i%3?.8:.56,-1]),
 [1.5,1.4,'fig',1.5,GL],[3.1,1.3,'phil',1.25,GL],[5.4,1.3,'phil',1.4,GL],[7.9,1.3,'phil',1.2,GL],[10.1,1.4,'fig',1.35,GL],...line(1,11.4,.8,c=>[c,.75,'grass',.9,GL])];
