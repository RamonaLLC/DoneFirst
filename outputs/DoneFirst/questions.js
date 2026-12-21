'use strict';
const questions=(()=>{
const pool={
Science:[
`Which body part helps you hear?|Ears|Lungs|Hands|Knees
What do bees collect from flowers to make honey?|Nectar|Bark|Sand|Grass
Which is a liquid at room temperature?|Water|Salt|Iron|Ice
Which animal usually has feathers?|Owl|Bat|Snake|Frog
What gives Earth most of its light?|The Sun|The Moon|Mars|Clouds
What does a caterpillar become after forming a chrysalis?|Butterfly|Ant|Spider|Beetle
How many legs does a spider have?|8|4|6|10
Which sense lets you tell sweet from sour?|Taste|Sight|Touch|Hearing
What grows underground on most plants?|Roots|Leaves|Flowers|Fruit
What happens to water when it freezes?|It turns to ice|It turns to steam|It disappears|It boils`,
`What gas do plants absorb during photosynthesis?|Carbon dioxide|Helium|Oxygen|Hydrogen
Which organ pumps blood?|Heart|Liver|Kidney|Stomach
What force pulls objects toward Earth?|Gravity|Friction|Tension|Magnetism
Which planet is closest to the Sun?|Mercury|Venus|Mars|Earth
Which material conducts electricity best?|Copper|Rubber|Wood|Glass
What is liquid turning to gas called?|Vaporization|Condensation|Melting|Freezing
What group of animals includes frogs?|Amphibians|Reptiles|Mammals|Fish
Which layer forms Earth’s solid outer surface?|Crust|Mantle|Outer core|Inner core
What protects the brain?|Skull|Ribs|Spine|Pelvis
Which rock group forms as lava cools?|Igneous|Sedimentary|Metamorphic|None of these`,
`Which particle has a negative electric charge?|Electron|Proton|Neutron|Photon
What is the SI unit of force?|Newton|Watt|Joule|Volt
Which organelle produces most ATP in animal cells?|Mitochondrion|Nucleus|Ribosome|Golgi apparatus
Which pH value is most acidic?|2|7|9|12
Which blood cells carry most of the oxygen?|Red cells|White cells|Platelets|Stem cells
What is the chemical symbol for potassium?|K|P|Pt|Po
Which part of a wave is measured in hertz?|Frequency|Amplitude|Wavelength|Speed
Which type of energy is stored in a stretched spring?|Elastic potential|Kinetic|Chemical|Nuclear
Which process makes gametes in humans?|Meiosis|Mitosis|Osmosis|Diffusion
Which layer of Earth is mostly liquid iron and nickel?|Outer core|Inner core|Mantle|Crust`],
Reading:[
`Which word rhymes with tree?|Bee|Try|Toy|Ten
Which word names an animal?|Cat|Red|Run|Fast
What is the opposite of small?|Big|Soft|Short|Thin
Which word starts with the same sound as fish?|Fan|Van|Pig|Ship
Which word means more than one dog?|Dogs|Dog|Doggy|Dog’s
Which word is a color?|Green|Apple|Tall|Sing
What comes at the end of a question?|Question mark|Comma|Apostrophe|Colon
What is the past tense of jump?|Jumped|Jumping|Jumps|Jumper
Which word is spelled correctly?|Friend|Freind|Frend|Freiend
Which word means the same as happy?|Glad|Cold|Tired|Angry`,
`Which word is a synonym for silent?|Quiet|Bright|Loud|Late
Which is an adjective in “A small bird sings”?|Small|Bird|Sings|A
Which prefix means “again”?|re-|pre-|un-|mis-
What is the past tense of teach?|Taught|Teached|Teaching|Teaches
Which word is a pronoun?|They|Jump|Green|Always
Which word means the opposite of ancient?|Modern|Old|Historic|Rare
What does “fragile” mean?|Easily broken|Very heavy|Well hidden|Hard to see
Which word is a conjunction?|But|Run|This|Happy
Which is a complete sentence?|The dog slept.|A blue bird.|Next to the house.|After dinner.
Which is a contraction of “they are”?|They’re|Their|There|Theirs`,
`Which figure of speech gives human traits to objects?|Personification|Alliteration|Irony|Simile
What is a synonym for “meticulous”?|Thorough|Hurried|Careless|Confused
Which word signals contrast?|However|Similarly|Furthermore|Consequently
What is an author’s attitude toward a subject called?|Tone|Plot|Setting|Climax
Which is a metaphor?|Time is a thief.|Time passes quickly.|Time is like water.|The clock struck noon.
What is a claim supported by evidence and reasoning called?|Argument|Setting|Rhyme|Dialogue
What does “ambiguous” mean?|Open to several meanings|Totally certain|Extremely brief|Quick to solve
Which sentence uses the passive voice?|The ball was caught by Ali.|Ali caught the ball.|Ali runs home.|The ball bounced twice.
What does a semicolon often join?|Related independent clauses|Two syllables|Parts of a word|An adjective and its noun
What is a recurring central idea in a story called?|Theme|Setting|Character|Dialogue`],
Geography:[
`What color often shows water on a map?|Blue|Pink|Yellow|Red
What do we call land surrounded by water?|Island|Valley|Hill|River
Which is the largest ocean?|Pacific|Atlantic|Indian|Arctic
Where do polar bears live in the wild?|Arctic|Antarctica|Sahara|Amazon
Which tool shows which way is north?|Compass|Ruler|Clock|Scale
Which is a planet we live on?|Earth|Mars|Venus|Saturn
What is a very dry region called?|Desert|Jungle|Lake|Swamp
Which direction is opposite east?|West|North|South|Northeast
What is a model of Earth shaped like a ball?|Globe|Atlas|Chart|Compass
Which is a flowing body of water?|River|Hill|Mountain|Desert`,
`Which country has Tokyo as its capital?|Japan|China|India|Vietnam
Which continent contains the Sahara?|Africa|Asia|Europe|Australia
What line divides the northern and southern hemispheres?|Equator|Prime meridian|Tropic of Cancer|Arctic Circle
Which country is home to the Eiffel Tower?|France|Spain|Italy|Germany
Which is the largest continent by land area?|Asia|Europe|South America|Africa
Which ocean is east of the United States mainland?|Atlantic|Pacific|Indian|Southern
What is the capital of Canada?|Ottawa|Toronto|Vancouver|Montreal
Which continent contains most of the Amazon rainforest?|South America|Africa|Asia|North America
Which mountain range includes Everest?|Himalayas|Andes|Rockies|Alps
Which country has a boot shape on a map?|Italy|Mexico|Russia|Greece`,
`Which strait separates Asia and North America?|Bering|Gibraltar|Malacca|Hormuz
What is the capital of New Zealand?|Wellington|Auckland|Christchurch|Dunedin
Which river runs through Budapest?|Danube|Rhine|Seine|Thames
Which is the largest hot desert by area?|Sahara|Gobi|Kalahari|Atacama
What is the capital of Kenya?|Nairobi|Kampala|Accra|Lagos
Which country is landlocked?|Bolivia|Peru|Ecuador|Chile
Which island is the largest by area, excluding continents?|Greenland|Borneo|Madagascar|New Guinea
Which body of water borders both Europe and Africa?|Mediterranean Sea|Baltic Sea|Caribbean Sea|Caspian Sea
Which country lies on both the Atlantic and Indian oceans?|South Africa|China|Japan|Argentina
Which parallel is near 23.5 degrees south?|Tropic of Capricorn|Tropic of Cancer|Arctic Circle|Equator`]
};
const engine=typeof module!=='undefined'?require('./lessons'):Lessons;
const create=(config,k,t)=>engine.test(config,k,t,pool);
create.update=engine.update;
Object.defineProperty(create,'asOf',{get:()=>engine.asOf});
return create;
})();
if(typeof module!=='undefined')module.exports=questions;
