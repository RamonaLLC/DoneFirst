'use strict';
const Lessons=(()=>{
let facts=typeof module!=='undefined'?require('./quiz-data.json'):referenceFacts;
const mix=a=>{const arr=[...a];for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}return arr};
const names='Alex Jo Kai Lina Nico Amy Zara Ravi Jay Eva Cole Bea Remy Zoe Sam Eli Nia Max Leo Rosa Maya Nina Arlo Quinn Jade Luis Ana Carl'.split(' ');
const animals={
 mammal:'cat dog sheep horse tiger zebra wolf whale dolphin otter bear lion rabbit elephant giraffe bat monkey seal camel deer',
 bird:'owl duck robin eagle falcon sparrow pigeon penguin parrot goose flamingo crow turkey hen crane puffin peacock ostrich swan stork',
 insect:'bee ant butterfly beetle wasp fly dragonfly mosquito ladybug cricket moth grasshopper flea firefly termite cicada hornet',
 reptile:'snake turtle lizard cobra crocodile tortoise alligator gecko python chameleon iguana viper boa'
};
const verbs='carried found collected packed shared checked painted counted sorted washed weighed moved stacked bought sold gathered arranged spotted traded selected stored examined'.split(' ');
const objects='shells apples rocks pencils leaves baskets stones books hats oranges boxes coins buttons bags bottles feathers stickers marbles balls flowers ribbons grapes lemons cards socks carrots seeds'.split(' ');
const adjs='shiny small bright green clean smooth colorful pretty heavy yellow soft new tiny round large flat pink red light blue dark old striped purple'.split(' ');
const habitats=['forest','pond','grassland','beach','tundra','reef','meadow','desert'];
const states=['solid','liquid','gas','plasma'];
const directions=['north','east','south','west'];
const choose=(arr,i)=>arr[i%arr.length];
const numbers=(v,n=1)=>[v+n,v+2*n,v-n>=0?v-n:v+3*n].map(String);
function bank(subject,band,grade,difficulty){
 const rows=[];
 function put(kind,prompt,correct,choices,tip,minimum=0){
    if(minimum>band)return;
    const wrong=mix([...new Set(choices.map(String))].filter(x=>x!==String(correct))).slice(0,3);
    if(wrong.length===3)rows.push({kind,prompt,correct:String(correct),wrong,tip,minimum});
 }
 const places=facts.places.map(([name,...rest])=>[name==='Egypt, Arab Rep.'?'Egypt':name,...rest]);
 if(subject==='Math'){
   const max=[5,10,18,36,70,100,150,200,300,450,500,650,800][grade];
   const size=Math.max(3,Math.round(max*(.5+difficulty/20)));
   for(let i=0;i<260;i++){
     const a=1+i%size,b=1+(Math.floor(i/size)+17*i)%size,obj=choose(objects,i),person=choose(names,i*3);
     const bigger=Math.max(a,b),smaller=Math.min(a,b);
     const unit=obj==='leaves'?'leaf':obj==='boxes'?'box':obj==='peaches'?'peach':obj.slice(0,-1);
     if(a!==b)put('compare',`Which number is greatest?`+' '+[bigger,bigger+2,smaller,bigger+1].sort((x,y)=>x%3-y%3).join(', '),bigger+2,[smaller,bigger,bigger+1],'Place the choices on a number line.');
     put('missing',`${a} + □ = ${a+b}. What goes in the box?`,b,numbers(b),'Count up from the first number until you reach the total.',1);
     const plus='Start at the first number and count forward by the second.';
     const minus='Count back or find the difference on a number line.';
     if(a+b<=Math.max(5,size*2))put('add',`${a} + ${b} = ?`,a+b,numbers(a+b),plus);
     put('sub',`${bigger} − ${smaller} = ?`,bigger-smaller,numbers(bigger-smaller),minus);
     put('total',`${person} has ${a} ${a===1?unit:obj}. A friend gives ${person} ${b} more. How many now?`,a+b,numbers(a+b),'Draw two groups and count them together.');
     put('left',`${person} picks up ${bigger} ${bigger===1?unit:obj} and puts ${smaller} away. How many are left?`,bigger-smaller,numbers(bigger-smaller),'Cross out the items that were put away.');
     const m=2+i%(5+Math.floor(difficulty*.7)),n=2+Math.floor(i/10)%11,c=2+i%13;
     put('groups',`${m} baskets have ${n} ${obj} each. How many ${obj} in all?`,m*n,numbers(m*n),'Add equal groups, or use multiplication.',2);
     put('divide',`${m*n} ÷ ${m} = ?`,n,numbers(n),'Which number times the divisor gives the total?',2);
     put('sequence',`What comes next? ${c}, ${c+m}, ${c+2*m}, ${c+3*m}, …`,c+4*m,numbers(c+4*m),'Compare each pair of neighboring numbers.',1);
     put('area',`A rectangle is ${m} cm by ${n} cm. What is its area in cm²?`,m*n,numbers(m*n),'Think of the rows and columns of unit squares.',2);
     put('fraction',`What is 1/${m} of ${n*m}?`,n,numbers(n),'Share the whole into the number of equal parts shown below the fraction bar.',3);
     put('algebra',`Find x if ${m}x + ${c} = ${m*n+c}.`,n,numbers(n),'Undo addition first. Then undo multiplication.',4);
     const percent=5+5*(i%15),cost=20*n;
     put('percent',`A ${cost} point score rises by ${percent}%. What is the new score?`,cost+cost*percent/100,numbers(cost+cost*percent/100,2),'Find the increase first, then add it to the starting value.',4);
     put('linear',`For f(x) = ${m}x² − ${c}, find f(${n}).`,m*n*n-c,numbers(m*n*n-c),'Substitute the input before applying the order of operations.',5);
   }
 }
 if(subject==='Reading'){
   for(let i=0;i<160;i++){
     const actor=choose(names,i),verb=choose(verbs,i),noun=choose(objects,i),adj=choose(adjs,i),other=choose(names,i+3);
     const sentence=`${actor} ${verb} the ${adj} ${noun}.`,tokens=[actor,verb,adj,noun];
     put('who',`${sentence} Who did this?`,actor,names,'Find the person doing the action.');
     put('what',`${sentence} What did ${actor} handle?`,noun,objects,'Look for the thing the sentence is about.');
     put('word',`${sentence} Which word tells what ${actor} did?`,verb,tokens,'Read the sentence aloud and listen for an action.');
     put('adjective',`${sentence} Which word describes the ${noun}?`,adj,tokens,'Which word answers “What kind?”',1);
     put('order',`First ${actor} read a book. Then ${actor} ${verb} some ${noun}. Last came lunch. What came second?`,
       verb+' some '+noun,['read a book','ate lunch','went to sleep','went home'],'Use the time words to put the events in order.');
     const adverb=choose(['quietly','patiently','quickly','carefully','eagerly','slowly','calmly','cheerfully','silently','confidently','happily','promptly'],i);
     put('pointOfView',`“I ${verb} the ${noun},” said ${actor}. ${other} nodded. Who does “I” refer to?`,actor,[other,'Both people','Neither person'],'Look at the words just outside the quotation marks.',1);
     put('punctuation',`${other} asks, “Where are the ${noun}” Which mark belongs just before the closing quote?`,'?',['.','!',','],'Is the speaker asking for information?',1);
     put('active',`Which sentence keeps the meaning of “The ${noun} were ${verb} by ${actor}”?`,`${actor} ${verb} the ${noun}.`,[`${other} ${verb} the ${noun}.`,`${actor} will collect the ${noun}.`,`${actor} did not touch the ${noun}.`],'Check who did the action and when it happened.',3);
     put('conjunctions',`${actor} wanted to go out, ___ the gates were locked. Which word shows a contrast?`,'but',['so','because','before'],'Think about how the second idea conflicts with the first.',2);
     const place=choose(habitats,i);
     put('setting',`${actor} and ${other} drew a picture while sitting by the ${place}. Where does the story take place?`,place,habitats,'Look for a word that names a place.');
     put('pronouns',`${actor} and ${other} ${verb} some ${noun}. Which pronoun can replace the two names?`,'They',['It','He','She'],'Decide whether the subject is one person or more than one.',1);
     put('time',`${actor} ${verb} ${noun} yesterday. Which verb fits tomorrow?`,'will '+({found:'find',carried:'carry',bought:'buy',sold:'sell',moved:'move',arranged:'arrange',traded:'trade',stored:'store',examined:'examine',shared:'share'}[verb]||verb.slice(0,-2)),[verb,'was','had'],'Look for a verb form that points to the future.',2);
     put('syntax',`“After ${actor} ${verb} the ${noun}, ${other} smiled.” Which words form the independent clause?`,other+' smiled',['After '+actor,verb+' the '+noun,'After '+actor+' '+verb+' the '+noun],'Try reading each group of words as a complete sentence.',3);
     put('vocabulary',`When ${actor} ${verb} the ${noun}, ${other} watched ${adverb}. Which word tells how ${other} watched?`,adverb,[actor,'watched',noun],'Look for a word that modifies the action.',3);
   }
   const vocab=`brisk|quick|a fast walk to school
scarce|rare|only one left on the shelf
reluctant|unwilling|holding back from trying
vivid|bright|colors that stand out
fragile|delicate|glass that breaks easily
cautious|careful|checking twice before crossing
ancient|very old|ruins built long ago
brief|short|a meeting of just two minutes
drowsy|sleepy|eyes beginning to close
enormous|huge|a building taller than all its neighbors
generous|giving|sharing a meal with others
sturdy|strong|a bridge that holds heavy trucks
precise|exact|a measurement to the last millimeter
subtle|slight|a change hard to notice
abundant|plentiful|more food than anyone needs
hesitant|unsure|pausing before answering
diligent|hardworking|practicing every single day
ambiguous|unclear|a phrase with two possible meanings
obsolete|outdated|a tool nobody uses anymore
resilient|able to recover|bouncing back after a setback`.split('\n').map(s=>s.split('|'));
   for(const [word,meaning,example] of vocab)put('meaning',`Think of ${example}. What does “${word}” mean here?`,meaning,vocab.map(x=>x[1]),'Imagine the situation first, then choose a word that fits it.',2);
 }
 if(subject==='Science'){
   for(const [group,text] of Object.entries(animals)){
     const species=text.split(' '),others=Object.entries(animals).filter(([g])=>g!==group).flatMap(([,s])=>s.split(' '));
     const article=a=>/^[aeiou]/.test(a)?'an':'a';
     const clue={bird:'has feathers',mammal:'feeds milk to its young',insect:'has six legs as an adult',reptile:'has dry, scaly skin and a backbone'}[group];
     for(const a of species){
       put('classification',`Which group does ${article(a)} ${a} belong to?`,group,Object.keys(animals),'Think about the animal’s body covering, legs and how it grows.');
       put('traits',`Which trait is typical of ${article(a)} ${a}?`,clue,['has feathers','feeds milk to its young','has six legs as an adult','has dry, scaly skin and a backbone'],'Picture its body. Think about how the animal cares for its young.');
       put('compare',`Which animal is in the same group as ${article(a)} ${a}?`,choose(species,species.indexOf(a)+1),others,'Group animals by body traits, even if they live in different places.',1);
     }
   }
   const samples=['apple juice','liquid water','milk','cooking oil','vinegar','lemonade','honey','orange juice','liquid soap','tea','coffee','rainwater','syrup','olive oil','grape juice'];
   const solid=['rock','pencil','coin','marble','wooden spoon','fork','nail','eraser','metal key','brick','glass bead','steel spoon','dry leaf','rubber ball','book','plastic block'];
   for(const item of [...samples,...solid]){
     put('material',`What state of matter is a sample of ${item} at room temperature?`,solid.includes(item)?'solid':'liquid',states,'Does it keep its own shape when moved to another cup?');
     put('properties',`Which property describes ${item} at room temperature?`,solid.includes(item)?'Keeps its shape':'Flows to fill the bottom of a cup',['Keeps its shape','Flows to fill the bottom of a cup','Expands to fill a room','Gives off its own light'],'Think of pouring or picking up the material.');
   }
   for(let i=1;i<=96;i++){
     const a=i%12+1,b=a+1+Math.floor(i/12),c=choose(names,i),d=choose(names,i+1);
     if(i%2===0)put('growth',`${c} measures a plant at ${a} cm on Monday and ${b} cm on Friday. How many centimeters did it grow?`,b-a,numbers(b-a),'Compare the final height with the starting height.',1);
     put('measure',`${c} is tracking a plant that is ${a} cm tall. Which tool measures its height?`,'Ruler',['Thermometer','Balance','Stopwatch'],'Think about what the unit cm describes.');
     put('heat',`Warm water starts at ${b+25}°C and ends at ${a+20}°C. What happened to its temperature?`,'It decreased',['It increased','It stayed the same','It fell below freezing'],'Compare the two thermometer readings.',1);
     put('observe',`${c} grew a ${a} cm plant. ${d} grew a ${b} cm plant. Whose plant was taller?`,d,[c,'Both were equal','We cannot tell'],'Compare the measurements in the same units.');
     put('experiment',`Two bean plants get the same water and soil. One gets ${a} hours of light, the other ${b}. What did the scientist change?`,'Light exposure',['Water amount','Plant type','Soil type'],'Find which condition differs between the two groups.',1);
     put('speed',`A rover travels ${a*b} meters in ${a} seconds. Find its average speed in meters per second.`,b,numbers(b),'Compare the distance traveled to the time it took.',3);
     put('density',`A block has mass ${a*b} g and volume ${a} cm³. What is its density in g/cm³?`,b,numbers(b),'Think about how much mass fits into one unit of volume.',4);
     put('force',`A net force of ${a*b} N acts on a ${a} kg cart. Find its acceleration in m/s².`,b,numbers(b),'Use the relationship between force, mass and acceleration.',5);
   }
   for(const [mag,depth] of facts.quakes){
     put('earth',`A USGS earthquake record lists magnitude ${mag} and depth ${depth} km. Which number says how far underground it began?`,depth,[mag,depth+4,depth+9,depth+22],'Look for a measurement of distance.',2);
     put('seismic',`A USGS earthquake began ${depth} km deep. How much deeper would a quake at ${depth+Math.round(mag*2)} km be?`,Math.round(mag*2),numbers(Math.round(mag*2)),'Compare the two measured depths.',3);
   }
 }
 if(subject==='Geography'){
   for(const [cityName,capital,lat,lon] of places){
     const region=cityName;
     const clue=band<3?`Map key · ${mix([region+' ★ '+capital,...mix(places.filter(p=>p[0]!==region)).slice(0,2).map(p=>p[0]+' ★ '+p[1])]).join(' / ')}. `:'';
     put('capital',`${clue}Which city is the capital of ${region}?`,capital,places.map(p=>p[1]),'A capital is the city marked with a star on many national maps.',1);
     put('nation',`${clue}${capital} is the capital of which country?`,region,places.map(p=>p[0]),'Think of which country the city belongs to.',1);
     if(lat)put('latitude',`${capital} is near ${Math.abs(lat)}° ${lat>0?'N':'S'}. Where is it relative to the equator?`,lat>0?'North':'South',['North','South','Exactly on it','At a pole'],'Latitude measures distance from the equator in degrees.',3);
     if(lon)put('longitude',`A map places ${capital} at roughly ${Math.abs(lon)}° ${lon>0?'E':'W'}. Which hemisphere is that?`,lon>0?'Eastern':'Western',['Eastern','Western','On the prime meridian','On the date line'],'Longitude starts at the prime meridian.',3);
   }
   const landmarks='park store bridge hill lake river school farm library beach town station museum forest castle playground pool airport garden tower trail pond bakery zoo harbor church'.split(' ');
   for(let i=0;i<208;i++){
     const l=choose(landmarks,i),b=choose(landmarks,i+1+Math.floor(i/26)),d=Math.floor(i/26)%4;
     put('map',`On a map with north at the top, the ${l} is ${['above','to the right of','below','to the left of'][d]} the ${b}. Which way is the ${l} from the ${b}?`,directions[d],directions,'Draw a small compass and start at the second place.');
     put('opposite',`The ${l} is ${directions[d]} of the ${b}. How do you get back from the ${l} to the ${b}?`,directions[(d+2)%4],directions,'A return trip follows the reverse direction.');
     const turn=i%2?'right':'left';
     put('turn',`At the ${l} you face ${directions[d]} and turn ${turn} a quarter turn. Which way are you facing now?`,directions[(d+(i%2?1:3))%4],directions,'Sketch the four compass points and turn one step.');
     const key=choose(['★','▲','●','■'],d);
     const symbols=['★','▲','●','■'],points=[l,b,choose(landmarks,i+10),choose(landmarks,i+12)];
     put('key',`Map key · ${symbols.map((s,j)=>s+' '+points[(j-d+4)%4]).join(' / ')}. Which symbol marks the ${l}?`,key,symbols,'Find the place name in the map key, then look at its symbol.');
     const distance=1+i%10,scale=2+Math.floor(i/10);
     put('scale',`A map uses ${scale} km per cm. The ${l} is ${distance} cm from the ${b}. How many km apart are they?`,distance*scale,numbers(distance*scale),'Each centimeter stands for an equal real-world distance.',2);
   }
 }
 return rows;
}
function test(config,k={},t={},pool){
 const difficulty=config.difficulty||({Easy:2,Medium:5,Hard:9}[config.level]||5);
 const grade=k.grade??Math.max(0,Math.min(12,(k.age||10)-5));
 const band=Math.max(0,Math.min(5,Math.floor((grade+1)/2)+Math.round((difficulty-5)/4)));
 const selected=mix(config.subjects),result=[],queues={},history=k.history??={};
 for(const subject of selected){
   const rows=bank(subject,band,grade,difficulty);
   const base=pool[subject]?.[Math.min(2,Math.floor(band/2))];
   if(base)for(const line of base.split('\n')){
     const [prompt,correct,...wrong]=line.split('|');
     rows.push({kind:'knowledge',prompt,correct,wrong,tip:{Reading:'Read each choice in context and rule out words that do not fit.',Science:'Think about the process or body part and what it does.',Geography:'Picture a map and narrow the choices by location.'}[subject],minimum:band});
   }
   // Reserve room for a fresh full-length test even if a content update shrinks a bank.
   const recent=history[subject]??[],capacity=new Set(rows.map(r=>r.prompt)).size;
   const blocked=new Set(recent.slice(Math.max(0,recent.length+config.count-capacity)));
   const kinds=new Map();
   for(const row of mix(rows)){
     if(blocked.has(row.prompt))continue;
     blocked.add(row.prompt);
     if(!kinds.has(row.kind))kinds.set(row.kind,[]);
     kinds.get(row.kind).push(row);
   }
   const queue=[];
   while(queue.length<config.count){
      const round=mix([...kinds.values()].filter(g=>g.length)).map(g=>g.pop());
      if(!round.length)throw Error('No more questions available.');
      const closeness=r=>Math.abs((r.minimum||0)-(band<=1?band:Math.max(0,band-2)+difficulty/5));
      if(band>=2)round.sort((a,b)=>closeness(a)-closeness(b));
      queue.push(...round);
   }
   queues[subject]=queue;
 }
 for(let i=0;i<config.count;i++){
   const subject=selected[i%selected.length],row=queues[subject].shift();
   const options=mix([row.correct,...row.wrong]);
   result.push({subject,prompt:row.prompt,options,answer:options.indexOf(row.correct),...((k.age||10)<13?{tip:row.tip}:{})});
   history[subject]=[...(history[subject]||[]),row.prompt].slice(-350);
 }
 return mix(result);
}
return {test,update:data=>{facts=data},get asOf(){return facts.asOf}};
})();
if(typeof module!=='undefined')module.exports=Lessons;
