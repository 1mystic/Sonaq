/* Generated from the user's Sunleaf Keys data.js (static text conversion; HTML bodies converted to markdown-ish strings).
   Notes use "C4"; sequences are space separated, "+" joins chord notes, ":n" = beats. A paragraph starting with "> " is a callout. */
import type { KeysModule, KeysSong } from './types'

export const KEYS_MODULES: KeysModule[] = [
{ id:'m1', title:'Meet the Keyboard', blurb:'Find your way around all 61 keys before you play a single tune.', lessons:[
  { id:'l1-1', title:'Posture & finger numbers', mins:5,
    body: "Good habits on day one save months of fixing later. Sit on the front half of a chair or stool, centred in front of **Middle C** (the C nearest the middle of the keyboard). Your elbows should be roughly level with the keys and slightly in front of your body.\n\nCurve your fingers as if you are holding a small ball. Play with the **pads** of your fingertips, not the flat of the finger, and keep your wrist level, neither drooping nor raised.\n\nPianists number the fingers the same way on both hands: **thumb = 1**, index = 2, middle = 3, ring = 4, little finger = 5. Lesson books and this site print these numbers above notes to tell you which finger to use.",
    visual:{type:'fingers'},
    task:{type:'play', prompt:'Place your right thumb on Middle C. Play one key with each finger going up, then come back down.', seq:'C4 D4 E4 F4 G4 F4 E4 D4 C4', fingers:'1 2 3 4 5 4 3 2 1'} },

  { id:'l1-2', title:'White keys, black keys', mins:4,
    body: "Look at the black keys. They are not spread evenly: they come in a repeating pattern of a **group of two**, then a **group of three**. This pattern is your map. Every landmark on the keyboard is found from it.\n\nYour PSR-I300 has **61 keys**: 36 white and 25 black. The two-and-three pattern repeats five times across it.\n\nThe white key just to the **left of every group of two** black keys is always a **C**. Find them all below.",
    visual:{type:'keys', start:'C3', end:'C5', hl:'C3 C4 C5', labels:'none'},
    task:{type:'play', prompt:'Find and play the C left of each two-black-key group, from low to high.', seq:'C3 C4 C5'} },

  { id:'l1-3', title:'The musical alphabet', mins:6,
    body: "Western music names notes with just seven letters: **A B C D E F G**. After G the alphabet starts again at A. Keyboards are usually learned starting from C, so the white keys run **C D E F G A B**, then C again.\n\nTwo landmarks make every note easy to find:\n\n- **C** is left of the group of **two** black keys. D is in the middle of the two, E is on the right.\n\n- **F** is left of the group of **three** black keys. G and A sit between them, B is on the right.\n\nSay each note name out loud as you play it. Connecting the sound, the shape and the name is what makes it stick.",
    visual:{type:'keys', start:'C4', end:'C5', hl:'C4 D4 E4 F4 G4 A4 B4 C5', labels:'names'},
    task:{type:'play', prompt:'Play the white keys from Middle C up to the next C, naming each one.', seq:'C4 D4 E4 F4 G4 A4 B4 C5'} },

  { id:'l1-4', title:'Octaves & Middle C', mins:6,
    body: "Play a C, then the next C up. They sound like the *same* note, only higher. That distance is an **octave**: eight white keys, or twelve keys counting black ones. Physically, the higher note vibrates exactly twice as fast. The tuning note A4 is 440 Hz; A5 is 880 Hz.\n\nTo tell octaves apart we add a number: **C3, C4, C5**. Middle C is **C4** in this system, which is what this site uses.\n\n> Heads-up: some Yamaha manuals and keyboard displays number octaves one lower and call Middle C **C3**. It is the same key, just a different label. When the PSR-I300 screen shows a split point or a note name, keep this in mind.",
    visual:{type:'keys', start:'C3', end:'C6', hl:'C3 C4 C5 C6', labels:'names'},
    task:{type:'play', prompt:'Jump between octaves: play C3, C4, C5, then G3, G4, G5. Listen for the "same but higher" sound.', seq:'C3 C4 C5 G3 G4 G5'} },

  { id:'l1-5', title:'Sharps, flats & semitones', mins:7,
    body: "The smallest step on a keyboard is a **semitone** (half step): from any key to the very next key, black or white.\n\nBlack keys take their names from their neighbours. The black key just right of C is **C♯** (\"C sharp\", one semitone up from C). The same key is also **D♭** (\"D flat\", one semitone down from D). Two names for one key are called *enharmonic* spellings.\n\nNotice that **E–F** and **B–C** have no black key between them. Those pairs are already a semitone apart.\n\nPlaying every key in order, white and black, is the **chromatic scale**: 12 different notes, then the octave.",
    visual:{type:'keys', start:'C4', end:'C5', hl:'C#4 D#4 F#4 G#4 A#4', labels:'names'},
    task:{type:'play', prompt:'Play the chromatic scale: every key, white and black, from C4 to C5. Use fingers 1-3 and let the thumb take the white keys E-F and B-C.', seq:'C4 C#4 D4 D#4 E4 F4 F#4 G4 G#4 A4 A#4 B4 C5'} },

  { id:'l1-6', title:'Sargam on the keyboard', mins:6,
    body: "Indian classical music names the seven notes **Sa Re Ga Ma Pa Dha Ni**. Unlike letter names, Sa is *movable*: you choose any key as Sa, and the other notes follow from it. With **Sa on C** the shuddh (natural) notes fall on the white keys: Sa=C, Re=D, Ga=E, Ma=F, Pa=G, Dha=A, Ni=B.\n\nThe black keys are the altered notes: **komal** (flat) re, ga, dha, ni and **tivra** (sharp) Ma on F♯. This site writes komal notes in lower case (re, ga, dha, ni) and tivra Ma as Ma′.\n\nA dot under a note means the lower octave (mandra saptak); a dot above means the higher octave (taar saptak). The PSR-I300's Raga songs and Riyaz practice use this vocabulary, so it is worth knowing both systems.\n\n> Tip: switch the key labels to **Sa Re** using the label control at the top of the page.",
    visual:{type:'keys', start:'C4', end:'C5', hl:'C4 D4 E4 F4 G4 A4 B4 C5', labels:'sargam'},
    task:{type:'play', prompt:'Sing or say the sargam as you play Sa up to taar Sa and back down.', seq:'C4 D4 E4 F4 G4 A4 B4 C5 B4 A4 G4 F4 E4 D4 C4'} }
]},

{ id:'m2', title:'Rhythm & Reading Music', blurb:'Count time, read the staff, and understand what the symbols mean.', lessons:[
  { id:'l2-1', title:'Beat, tempo & the metronome', mins:5,
    body: "The **beat** is the steady pulse you tap your foot to. **Tempo** is how fast the beat goes, measured in **BPM** (beats per minute). 60 BPM is one beat per second; 120 BPM is two.\n\nA **metronome** clicks the beat for you. Practising slowly with a metronome is the single most effective habit you can build. Speed comes later on its own.\n\nOn the PSR-I300, press the **Metronome** button to start the click and use **Tempo/Tap** to change speed. You can also tap the Tempo button in time to set the speed you want.\n\nPress **Start count** below and count \"1 – 2 – 3 – 4\" out loud with the clicks. The first beat of each group is accented.",
    visual:{type:'beats'},
    task:{type:'mcq', items:[
      {q:'A metronome is set to 60 BPM. How many clicks do you hear in 10 seconds?', options:['6','10','60'], answer:1, explain:'60 BPM is one beat per second, so 10 seconds gives 10 clicks.'},
      {q:'You are learning a new piece. What tempo should you start at?', options:['The full performance tempo','Slow enough to play every note correctly','As fast as you can manage'], answer:1, explain:'Accuracy first. Raise the tempo a few BPM at a time once it is clean.'}]} },

  { id:'l2-2', title:'Note values & rests', mins:7,
    body: "The **shape** of a note tells you how long to hold it, counted in beats. In most music the quarter note gets one beat.\n\nEach value is half the one before it: a whole note equals two half notes, a half note equals two quarters, and so on. A **dot** after a note adds half its value again, so a dotted half note lasts 3 beats.\n\nEvery note value has a matching **rest**, a silence of the same length. Rests are counted just as carefully as notes.",
    visual:{type:'values'},
    task:{type:'mcq', items:[
      {q:'How many quarter notes fit in one half note?', options:['1','2','4'], answer:1, explain:'A half note is 2 beats; each quarter is 1 beat.'},
      {q:'How long is a dotted half note in 4/4 time?', options:['2 beats','3 beats','4 beats'], answer:1, explain:'2 beats plus half of 2 (1 beat) = 3 beats.'},
      {q:'How many eighth notes make one whole note?', options:['4','6','8'], answer:2, explain:'A whole note is 4 beats and each eighth is half a beat.'}]} },

  { id:'l2-3', title:'Bars & time signatures', mins:6,
    body: "Music is grouped into **bars** (also called measures), separated by vertical **bar lines**. The **time signature** at the start tells you how each bar is filled.\n\n- The **top number**: how many beats in each bar.\n- The **bottom number**: which note gets one beat (4 = quarter note, 8 = eighth note).\n\n**4/4** (common time) is the most used: four quarter-note beats per bar. **3/4** is the waltz feel, counted 1-2-3. **6/8** has six eighth notes grouped in two sets of three, giving a lilting feel. In Indian music, the 8-beat **Keherwa** and 6-beat **Dadra** taals fit 4/4 and 6/8 closely, which is why so many PSR-I300 Indian styles feel familiar.",
    visual:{type:'staff', clef:'treble', time:[4,4], seq:'C4 D4 E4 F4 G4:2 G4:2 A4 A4 A4 A4 G4:4'},
    task:{type:'mcq', items:[
      {q:'In 3/4 time, how many quarter-note beats are in each bar?', options:['3','4','6'], answer:0, explain:'The top number gives the beats per bar.'},
      {q:'Which time signature is the "waltz" feel?', options:['4/4','3/4','2/4'], answer:1, explain:'Waltzes count ONE-two-three, one bar of 3/4.'},
      {q:'A bar in 4/4 contains a half note and a quarter note. What is still needed?', options:['A quarter note or rest','A half note','Nothing'], answer:0, explain:'2 + 1 = 3 beats, so one more beat is needed.'}]} },

  { id:'l2-4', title:'The treble clef', mins:8,
    body: "Notes are written on the **staff**: five lines and the four spaces between them. Higher on the staff means higher in pitch. Each line and each space is the next letter of the musical alphabet.\n\nThe **treble clef** (𝄞) is used for the right hand and higher notes. Its curl wraps around the second line, which is **G** above Middle C, which is why it is also called the G clef.\n\n- **Lines**, bottom to top: **E G B D F** (\"Every Good Boy Deserves Fruit\").\n\n- **Spaces**, bottom to top: **F A C E** (spells \"face\").\n\nThe quiz below shows one note at a time. Read it, then press that key. Accuracy matters more than speed.",
    visual:{type:'staff', clef:'treble', seq:'E4:2 G4:2 B4:2 D5:2 F5:2 R:1 F4:2 A4:2 C5:2 E5:2'},
    task:{type:'quiz', clef:'treble', pool:'C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5', count:10} },

  { id:'l2-5', title:'The bass clef', mins:8,
    body: "The **bass clef** (𝄢) is used for the left hand and lower notes. Its two dots surround the fourth line, which is **F** below Middle C, so it is also called the F clef.\n\n- **Lines**, bottom to top: **G B D F A** (\"Good Boys Deserve Fudge Always\").\n\n- **Spaces**, bottom to top: **A C E G** (\"All Cows Eat Grass\").\n\nBass clef feels backwards at first because the same positions mean different notes than in treble. Give it a week of short daily quizzes and it becomes automatic.",
    visual:{type:'staff', clef:'bass', seq:'G2:2 B2:2 D3:2 F3:2 A3:2 R:1 A2:2 C3:2 E3:2 G3:2'},
    task:{type:'quiz', clef:'bass', pool:'E2 F2 G2 A2 B2 C3 D3 E3 F3 G3 A3 B3 C4', count:10} },

  { id:'l2-6', title:'Grand staff & ledger lines', mins:6,
    body: "Keyboard music joins a treble and a bass staff with a brace. This is the **grand staff**: right hand on top, left hand below.\n\nNotes beyond the five lines get short extra lines called **ledger lines**. **Middle C** sits on one ledger line: just below the treble staff, or just above the bass staff. It is the same key either way, which is how the two staves connect.\n\nBelow, the treble staff walks down to Middle C on its ledger line, then the bass staff carries on below it.",
    visual:{type:'grand', treble:'G4 F4 E4 D4 C4', bass:'C4 B3 A3 G3 F3'},
    task:{type:'play', prompt:'Play the notes written above: from G4 down to Middle C, then on down to F3.', seq:'G4 F4 E4 D4 C4 B3 A3 G3 F3'} },

  { id:'l2-7', title:'Dynamics & touch', mins:5,
    body: "**Dynamics** are how loud or soft you play. They are written as Italian abbreviations under the staff:\n\n- **pp** pianissimo, very soft · **p** piano, soft · **mp** mezzo-piano, moderately soft\n\n- **mf** mezzo-forte, moderately loud · **f** forte, loud · **ff** fortissimo, very loud\n\n- A widening hairpin (**<**) or *cresc.* means get gradually louder; a closing one (**>**) or *dim.* means get softer.\n\nThe PSR-I300 keys are **touch sensitive**: strike faster for louder, slower for softer, just like a piano. You can change the touch response (soft, medium, hard or fixed) in the Function settings. Leave it on while learning so you develop control.",
    visual:{type:'dynamics'},
    task:{type:'mcq', items:[
      {q:'What does "mf" mean?', options:['Very soft','Moderately loud','Very loud'], answer:1, explain:'Mezzo-forte: medium loud.'},
      {q:'How do you play louder on a touch-sensitive keyboard?', options:['Press the key harder and faster','Hold the key longer','Press the key slowly'], answer:0, explain:'Key speed controls volume on a touch-sensitive keyboard.'}]} }
]},

{ id:'m3', title:'First Melodies', blurb:'Right-hand tunes in C position, then the full C major scale.', lessons:[
  { id:'l3-1', title:'C position', mins:5,
    body: "In **C position** your right hand rests on five white keys: thumb (1) on C4, then D, E, F, G under fingers 2 to 5. Each finger owns one key, so you can play melodies without looking.\n\nKeep each finger touching its key even when it is not playing. Let the fingers move; keep the hand still.",
    visual:{type:'keys', start:'C4', end:'C5', hl:'C4 D4 E4 F4 G4', labels:'names'},
    task:{type:'play', prompt:'Up and down in C position, then a broken chord C-E-G.', seq:'C4 D4 E4 F4 G4 G4 F4 E4 D4 C4 C4 E4 G4 E4 C4', fingers:'1 2 3 4 5 5 4 3 2 1 1 3 5 3 1'} },

  { id:'l3-2', title:'Steps & skips', mins:6,
    body: "Good readers don't name every note. They read the **shape** of the melody.\n\n- A **step** moves from a line to the next space, or a space to the next line: the next key.\n\n- A **skip** moves from line to line, or space to space: it jumps over one key.\n\n- A **repeat** stays on the same line or space.\n\nRead the staff below by direction: step up, step up, skip down, skip up... and let your fingers follow.",
    visual:{type:'staff', clef:'treble', time:[4,4], seq:'C4 D4 E4 C4 E4 F4 G4:2 G4 E4 F4 D4 C4:4'},
    task:{type:'play', prompt:'Play the line written above, reading steps and skips.', seq:'C4 D4 E4 C4 E4 F4 G4 G4 E4 F4 D4 C4'} },

  { id:'l3-3', title:'Your first song', mins:8,
    body: "Time to play a real tune: **Mary Had a Little Lamb**. It uses only three notes, E, D and C, plus G for one bar. Stay in C position.\n\nFirst listen to it, then play along. In the Songs section you can open the full score and use **Wait mode**, which waits for you to find each note, like the lesson function on your PSR-I300.",
    song:'mary',
    task:{type:'play', prompt:'Play the first line of Mary Had a Little Lamb.', seq:'E4 D4 C4 D4 E4 E4 E4 D4 D4 D4 E4 G4 G4', fingers:'3 2 1 2 3 3 3 2 2 2 3 5 5'} },

  { id:'l3-4', title:'Thumb under: the C major scale', mins:8,
    body: "Five fingers cover five keys, but a scale has eight. The trick is the **thumb tuck**. Going up, play C-D-E with fingers 1-2-3, then slide your thumb **under** your hand to play F. Carry on with 2-3-4-5 for G-A-B-C.\n\nComing down, reverse it: 5-4-3-2-1 from C to F, then cross finger 3 **over** your thumb onto E, and finish 2-1 on D and C.\n\nRight hand fingering: **1 2 3 1 2 3 4 5** up, **5 4 3 2 1 3 2 1** down. Keep the movement smooth with no bump in the sound when the thumb passes.",
    visual:{type:'keys', start:'C4', end:'C5', hl:'C4 D4 E4 F4 G4 A4 B4 C5', labels:'names', fingers:'1 2 3 1 2 3 4 5'},
    task:{type:'play', prompt:'Play the C major scale up and down with the fingering shown.', seq:'C4 D4 E4 F4 G4 A4 B4 C5 B4 A4 G4 F4 E4 D4 C4', fingers:'1 2 3 1 2 3 4 5 4 3 2 1 3 2 1'} },

  { id:'l3-5', title:'Ode to Joy', mins:10,
    body: "Beethoven's **Ode to Joy** (from his 9th Symphony, 1824) sits entirely inside C position, apart from one low G. Watch for the dotted rhythm at the end of each line: *long*-short-long.\n\nCount it: the dotted quarter takes 1½ beats and the eighth after it takes ½.",
    song:'ode',
    task:{type:'play', prompt:'Play the first line of Ode to Joy.', seq:'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4', fingers:'3 3 4 5 5 4 3 2 1 1 2 3 3 2 2'} }
]},

{ id:'m4', title:'Scales, Keys & Ragas', blurb:'The patterns behind every melody, Western and Indian.', lessons:[
  { id:'l4-1', title:'Whole & half steps', mins:6,
    body: "A **whole step** (tone) is two semitones: it skips one key. A **half step** (semitone) is the very next key.\n\nEvery **major scale** follows the same pattern of steps:\n\nW – W – H – W – W – W – H\n\nStart on C and the pattern lands only on white keys. Start on any other note and you need some black keys to keep the pattern. Start on G: the 7th step must be **F♯**, not F, to keep the final half step.",
    visual:{type:'keys', start:'G4', end:'G5', hl:'G4 A4 B4 C5 D5 E5 F#5 G5', labels:'names'},
    task:{type:'play', prompt:'Build G major from the pattern: W-W-H-W-W-W-H.', seq:'G4 A4 B4 C5 D5 E5 F#5 G5'} },

  { id:'l4-2', title:'Major scales with flats', mins:6,
    body: "Start the pattern on F and the 4th note must be a half step above A. That is **B♭**, not B. So **F major** has one flat.\n\nScales are named by their first note, the **tonic**. It feels like \"home\": melodies tend to end there. In sargam terms, the tonic is **Sa**.",
    visual:{type:'keys', start:'F4', end:'F5', hl:'F4 G4 A4 Bb4 C5 D5 E5 F5', labels:'names'},
    task:{type:'play', prompt:'Play F major up and down. Right-hand fingering: 1 2 3 4 1 2 3 4 (thumb tucks after B♭).', seq:'F4 G4 A4 Bb4 C5 D5 E5 F5 E5 D5 C5 Bb4 A4 G4 F4'} },

  { id:'l4-3', title:'Minor scales', mins:7,
    body: "The **natural minor** scale uses the pattern **W–H–W–W–H–W–W**. Starting on A it uses only white keys, so **A minor** is the *relative minor* of C major: same notes, different home.\n\nMinor music often raises the 7th note to pull more strongly back home. That gives the **harmonic minor**: in A minor, G becomes **G♯**. Listen for its slightly exotic leap from F to G♯. It is close to the sound of several ragas.",
    visual:{type:'keys', start:'A3', end:'A4', hl:'A3 B3 C4 D4 E4 F4 G#4 A4', labels:'names'},
    task:{type:'play', prompt:'Play A harmonic minor (with G♯) up and down.', seq:'A3 B3 C4 D4 E4 F4 G#4 A4 G#4 F4 E4 D4 C4 B3 A3'} },

  { id:'l4-4', title:'Keys & the circle of fifths', mins:8,
    body: "Instead of writing a ♯ or ♭ beside every note, music puts them once at the start of each line: the **key signature**. Two sharps (F♯ and C♯) means D major or B minor.\n\nThe **circle of fifths** arranges all 12 keys. Going clockwise, each key is a fifth higher and adds one sharp. Going anticlockwise, each adds one flat. The inner ring shows each key's relative minor.\n\nTap any key on the circle to hear its major chord. Neighbours on the circle share most of their notes, which is why songs move easily between them.\n\n> On the PSR-I300, the **Transpose** function shifts the whole keyboard into another key. You can keep playing in C while the instrument sounds in, say, D, which is handy for accompanying a singer.",
    visual:{type:'circle'},
    task:{type:'mcq', items:[
      {q:'How many sharps does G major have?', options:['None','One (F♯)','Two (F♯, C♯)'], answer:1, explain:'G is one step clockwise from C on the circle.'},
      {q:'What is the relative minor of C major?', options:['A minor','E minor','C minor'], answer:0, explain:'A minor shares all its notes with C major.'},
      {q:'Which key has one flat?', options:['F major','B♭ major','D major'], answer:0, explain:'F major has B♭.'}]} },

  { id:'l4-5', title:'Intervals', mins:7,
    body: "An **interval** is the distance between two notes, counted in letter names including both ends. C up to E is a **3rd** (C-D-E). C up to G is a **5th**.\n\nLearning how intervals *sound* trains your ear. Many people remember them through famous openings, for example the perfect 5th sounds like the first two notes of \"Twinkle Twinkle\" (C to G).\n\nTap the buttons to hear each interval from C.",
    visual:{type:'intervals'},
    task:{type:'play', prompt:'Play these intervals from C: a major 3rd, a perfect 5th, then an octave.', seq:'C4 E4 C4 G4 C4 C5'} },

  { id:'l4-6', title:'Thaats & Raga Yaman', mins:10,
    body: "Hindustani music groups its scales into ten parent scales called **thaats**. Bilawal thaat uses all shuddh notes, the same as the Western major scale. The others change one or more notes to komal or tivra.\n\nA **raga** is more than a scale: it has rules for ascent (**aaroh**), descent (**avaroh**), important notes and characteristic phrases. **Raga Yaman** comes from **Kalyan thaat** and uses tivra Ma (F♯ when Sa is C). It is usually the first raga students learn.\n\nAaroh: **N̤i Re Ga Ma′ Dha Ni Sȧ** (Sa and Pa are often skipped going up). Avaroh: **Sȧ Ni Dha Pa Ma′ Ga Re Sa**.\n\nYour PSR-I300 includes Raga scale songs and the **Riyaz Lite** feature (tabla and tanpura backing) for exactly this kind of practice.",
    visual:{type:'thaats'},
    task:{type:'play', prompt:'Play the aaroh of Raga Yaman, then the avaroh.', seq:'B3 D4 E4 F#4 A4 B4 C5 C5 B4 A4 G4 F#4 E4 D4 C4'} }
]},

{ id:'m5', title:'Chords & Accompaniment', blurb:'Build chords, then let the PSR-I300 band follow your left hand.', lessons:[
  { id:'l5-1', title:'Major & minor triads', mins:8,
    body: "A **chord** is three or more notes played together. The basic chord is the **triad**: a root, the 3rd above it and the 5th above it. Skip a white key, play one, skip one, play one.\n\n- **Major triad**: root, up 4 semitones, up 3 more. C major = C-E-G. Bright and stable.\n\n- **Minor triad**: root, up 3 semitones, up 4 more. A minor = A-C-E. Softer, darker.\n\nPlay chords with fingers **1-3-5** in either hand. Press all three keys at exactly the same time.",
    visual:{type:'keys', start:'C4', end:'C5', hl:'C4 E4 G4', labels:'names'},
    task:{type:'play', prompt:'Play each chord (press all its keys): C major, A minor, F major, G major.', seq:'C4+E4+G4 A3+C4+E4 F3+A3+C4 G3+B3+D4'} },

  { id:'l5-2', title:'The three primary chords', mins:7,
    body: "Number the notes of a scale 1 to 7 (Roman numerals I to VII). Chords built on the 1st, 4th and 5th notes are the **primary chords**: **I, IV and V**. In C major they are **C, F and G**.\n\nTogether, these three chords contain every note of the scale, so they can harmonise thousands of folk songs, hymns, film songs and pop tunes. The V chord pulls strongly back to I; that pull is what makes music sound \"finished\".",
    visual:{type:'keys', start:'C3', end:'C5', hl:'C3 E3 G3 F3 A3 C4 G3 B3 D4', labels:'names'},
    task:{type:'play', prompt:'Play the progression I – IV – V – I in C.', seq:'C3+E3+G3 F3+A3+C4 G3+B3+D4 C3+E3+G3'} },

  { id:'l5-3', title:'Inversions', mins:8,
    body: "Jumping your hand from C to F to G is clumsy. **Inversions** rearrange the same chord notes so a different note is at the bottom, letting your hand barely move.\n\n- C major root position: C-E-G\n- F major 2nd inversion: **C-F-A** (keep C, move two fingers up)\n- G major 1st inversion: **B-D-G** (move down a little)\n\nThis smooth movement between chords is called **voice leading**. Your keyboard's auto-accompaniment does it for you automatically, but understanding it helps you play chords by hand.",
    visual:{type:'keys', start:'B3', end:'C5', hl:'C4 E4 G4', labels:'names'},
    task:{type:'play', prompt:'Play C (C-E-G), F (C-F-A), G (B-D-G), C (C-E-G).', seq:'C4+E4+G4 C4+F4+A4 B3+D4+G4 C4+E4+G4'} },

  { id:'l5-4', title:'Seventh chords', mins:7,
    body: "Add one more 3rd on top of a triad and you get a **seventh chord**, with four notes and a richer colour.\n\n- **G7** (dominant 7th): G-B-D-F. It wants to resolve to C.\n\n- **Cmaj7**: C-E-G-B. Soft and dreamy.\n\n- **Am7**: A-C-E-G. Mellow.\n\nThe PSR-I300's **Chord Dictionary** shows you how to finger any chord: choose a root and type and the keyboard shows the notes.",
    visual:{type:'keys', start:'G3', end:'G4', hl:'G3 B3 D4 F4', labels:'names'},
    task:{type:'play', prompt:'Play G7 resolving to C, then Am7 and Cmaj7.', seq:'G3+B3+D4+F4 C4+E4+G4 A3+C4+E4+G4 C4+E4+G4+B4'} },

  { id:'l5-5', title:'Auto-accompaniment & Smart Chord', mins:8,
    body: "This is where an arranger keyboard like the PSR-I300 shines. Press **ACMP On/Off** to turn on auto-accompaniment. The keyboard divides at the **split point**: the keys to the left become the **chord section**.\n\nChoose a **Style** (8-beat, waltz, Bhangra, Garba, Keherwa and many more), press **Start/Stop** or turn on **Sync Start**, and play a chord with your left hand. Drums, bass and backing instruments play along in that chord. Change the chord and the band follows.\n\nWith **Smart Chord**, one finger is enough: press a single key in the chord section and the keyboard picks a chord that fits the song's key. Try it in the **Studio**: switch on *Smart Chord* and a Style, then play roots below the split.",
    visual:{type:'keys', start:'C3', end:'C5', hl:'C3 F3 G3', labels:'names'},
    task:{type:'play', prompt:'Practise one-finger chord roots, the way you would with Smart Chord: C, F, G, C.', seq:'C3 F3 G3 C3', studio:true} }
]},

{ id:'m6', title:'Two Hands Together', blurb:'Coordinate a melody in one hand with bass and chords in the other.', lessons:[
  { id:'l6-1', title:'Left hand in C position', mins:6,
    body: "Put your **left little finger (5) on C3**, an octave below Middle C. Fingers 4-3-2-1 fall on D, E, F, G. Note that on the left hand the thumb is on the *highest* note.\n\nThe left hand usually reads from the bass clef. Practise it alone until it feels as confident as the right.",
    visual:{type:'staff', clef:'bass', time:[4,4], seq:'C3 D3 E3 F3 G3 F3 E3 D3 C3:4'},
    task:{type:'play', prompt:'Left hand alone: C up to G and back.', seq:'C3 D3 E3 F3 G3 F3 E3 D3 C3', fingers:'5 4 3 2 1 2 3 4 5'} },

  { id:'l6-2', title:'Melody with bass notes', mins:10,
    body: "The simplest way to add the left hand: play a single **bass note** (the chord's root) on the first beat of each bar, and hold it while the right hand plays the melody.\n\nPractise each hand alone first, then together **very slowly**. When the hands land together, press both keys at the same moment.",
    visual:{type:'grand', treble:'E4 E4 F4 G4 G4 F4 E4 D4', bass:'C3:4 G2:4'},
    task:{type:'play', prompt:'Ode to Joy with left-hand bass notes. Steps with "+" are played together.', seq:'C3+E4 E4 F4 G4 G2+G4 F4 E4 D4 C3+C4 C4 D4 E4 G2+E4 D4 D4'} },

  { id:'l6-3', title:'Broken chords & Alberti bass', mins:8,
    body: "Instead of holding a chord, play its notes one at a time. The pattern **low – high – middle – high** is called **Alberti bass**, after Domenico Alberti. Mozart used it constantly.\n\nFor C major: C-G-E-G. Keep it even and quiet so the melody sings over it.",
    visual:{type:'staff', clef:'bass', time:[4,4], seq:'C3:0.5 G3:0.5 E3:0.5 G3:0.5 C3:0.5 G3:0.5 E3:0.5 G3:0.5 B2:0.5 G3:0.5 D3:0.5 G3:0.5 C3:0.5 G3:0.5 E3:0.5 G3:0.5'},
    task:{type:'play', prompt:'Left hand Alberti bass: C chord, then G chord (B-G-D-G), then C.', seq:'C3 G3 E3 G3 C3 G3 E3 G3 B2 G3 D3 G3 C3 G3 E3 G3'} },

  { id:'l6-4', title:'Arpeggios', mins:7,
    body: "An **arpeggio** spreads a chord's notes up the keyboard across octaves. The PSR-I300 even has an **Arpeggio** function that plays patterns automatically from the chord you hold, but learning them by hand builds reach and smoothness.\n\nRight-hand fingering for C major over two octaves: **1 2 3 1 2 3 5**.",
    visual:{type:'keys', start:'C4', end:'C6', hl:'C4 E4 G4 C5 E5 G5 C6', labels:'names'},
    task:{type:'play', prompt:'Two-octave C major arpeggio, up and down.', seq:'C4 E4 G4 C5 E5 G5 C6 G5 E5 C5 G4 E4 C4', fingers:'1 2 3 1 2 3 5 3 2 1 3 2 1'} }
]},

{ id:'m7', title:'Expression & Performance', blurb:'Pedal, pitch bend, Indian ornaments and playing with the band.', lessons:[
  { id:'l7-1', title:'Legato, staccato & sustain', mins:7,
    body: "**Legato** (smooth) means each note connects to the next with no gap. It is shown by a curved slur over the notes. **Staccato** (short) is shown with a dot above or below the note: release quickly.\n\nThe **sustain pedal** holds notes after you lift your fingers. The PSR-I300 has a SUSTAIN jack for an optional footswitch (Yamaha FC4A or FC5). The key skill is **changing the pedal**: lift it at the exact moment you play the new chord, then press it down again just after, so harmonies don't blur.\n\nIn the Studio, hold the **space bar** (or tap Sustain) to try it.",
    visual:{type:'keys', start:'C3', end:'C5', hl:'C3 E3 G3 F3 A3 C4', labels:'names'},
    task:{type:'play', prompt:'Play these chords slowly, imagining a pedal change on each one.', seq:'C3+E3+G3 F3+A3+C4 G3+B3+D4 C3+E3+G3'} },

  { id:'l7-2', title:'Pitch bend & Indian ornaments', mins:8,
    body: "The **Pitch Bend wheel** on the left of the keyboard slides the pitch up or down while you play, then springs back to centre. Indian instruments glide between notes all the time. This glide is called **meend**, and the wheel is how you recreate it on a keyboard.\n\nTry this: choose a Sitar, Shehnai or Bansuri voice, play a note, and roll the wheel up a little, then back. Small, slow movements sound most natural. **Super Articulation Lite** voices add realistic playing noises and slides automatically, depending on how you play.\n\nOther ornaments: **kan** (a quick grace note before the main note) and **andolan** (a gentle swing on one note). Use them sparingly; one meend in the right place says more than ten.",
    visual:{type:'bendDemo'},
    task:{type:'play', prompt:'Play the Yaman phrase Ni Re Ga, Ma′ Ga Re Sa. Then open the Studio and add a meend with the wheel on Ga.', seq:'B3 D4 E4 F#4 E4 D4 C4', studio:true} },

  { id:'l7-3', title:'Playing with a Style', mins:7,
    body: "A Style is a whole band with sections you control from the panel:\n\n- **Intro**: a short opening before you start.\n- **Main A / Main B**: the main groove. A is simpler, B is fuller. Switch for the chorus.\n- **Fill-in**: a short drum fill that plays as you change section.\n- **Ending**: a proper finish that slows (rit.) and stops.\n\nA typical performance: Sync Start on → left hand chord starts the Intro → Main A for the verse → Main B (with fill) for the chorus → Ending.\n\nUse **One Touch Setting** to instantly load a right-hand voice that suits the chosen Style, and **Music Database** to recall complete setups by song genre.",
    visual:{type:'styleFlow'},
    task:{type:'mcq', items:[
      {q:'Which section do you press to finish a song neatly?', options:['Intro','Fill-in','Ending'], answer:2, explain:'Ending plays a closing phrase and stops the Style.'},
      {q:'What does Sync Start do?', options:['Starts the Style the moment you play a chord','Syncs the keyboard to your phone','Starts recording'], answer:0, explain:'The Style waits and starts in time with your first left-hand chord.'},
      {q:'Main B compared with Main A is usually...', options:['Slower','Fuller and busier','Silent'], answer:1, explain:'Use Main B to lift a chorus.'}]} },

  { id:'l7-4', title:'A daily practice routine', mins:5,
    body: "Twenty focused minutes a day beats two hours on Sunday. Here is a balanced plan:\n\n1. **Warm-up, 3 min**: C position up and down, then a scale with each hand.\n\n2. **Reading, 4 min**: one round of the Note Reading quiz in treble and bass.\n\n3. **Technique, 4 min**: the current scale, chord or arpeggio with a metronome. Raise it 4 BPM when clean.\n\n4. **Piece, 7 min**: your current song. Work on the hardest two bars first, hands separately, then together.\n\n5. **Fun, 2 min**: play anything with a Style, or improvise with a raga scale.\n\nRecord yourself once a week with the PSR-I300's song recorder (two tracks, five user songs) and listen back. You will hear progress you can't feel while playing.",
    visual:null,
    task:{type:'done', prompt:'Mark this lesson complete when you have planned your first week of practice.'} }
]}
]

export const KEYS_SONGS: KeysSong[] = [
  { id:'mary', title:'Mary Had a Little Lamb', composer:'American folk tune', level:1, key:'C major', time:[4,4], bpm:100, labels:'names',
    tip:'Voice: a Piano voice. Turn on a gentle Style such as a Country or 8-beat and add C and G chords with your left hand.',
    notes:'E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 G4 G4:2 E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4:4',
    chords:['C','G C','C','C G','C','C','G','C'] },
  { id:'twinkle', title:'Twinkle Twinkle Little Star', composer:'French melody, 18th century', level:1, key:'C major', time:[4,4], bpm:90, labels:'names',
    tip:'Try the Music Box or Celesta voice. The opening leap C to G is a perfect 5th.',
    notes:'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2',
    chords:['C','F C','F C','G C','C F','C G','C F','C G','C','F C','F C','G C'] },
  { id:'alankar', title:'Alankar: Sa Re Ga', composer:'Traditional riyaz exercise', level:1, key:'Sa = C', time:[3,4], bpm:90, labels:'sargam',
    tip:'Turn on Riyaz Lite with a tanpura drone on Sa (C) and play along slowly. Groups of three: Sa Re Ga, Re Ga Ma, and so on.',
    notes:'C4 D4 E4 D4 E4 F4 E4 F4 G4 F4 G4 A4 G4 A4 B4 A4 B4 C5 C5:3 C5 B4 A4 B4 A4 G4 A4 G4 F4 G4 F4 E4 F4 E4 D4 E4 D4 C4 C4:3' },
  { id:'ode', title:'Ode to Joy', composer:'Ludwig van Beethoven, 1824', level:1, key:'C major', time:[4,4], bpm:100, labels:'names',
    tip:'A Strings or Brass voice suits this anthem. Use Dual to layer Piano with Strings.',
    notes:'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2',
    chords:['C','G','C','C G','C','G','C','G C'] },
  { id:'birthday', title:'Happy Birthday', composer:'Mildred & Patty Hill, 1893', level:2, key:'C major', time:[3,4], pickup:1, bpm:110, labels:'names',
    tip:'Starts on a pickup beat before the first bar. Use a Waltz style: it is in 3/4. The big leap to G4 needs a hand shift.',
    notes:'G3:0.75 G3:0.25 A3 G3 C4 B3:2 G3:0.75 G3:0.25 A3 G3 D4 C4:2 G3:0.75 G3:0.25 G4 E4 C4 B3 A3 F4:0.75 F4:0.25 E4 C4 D4 C4:2',
    chords:['C','G','G','C','C','F','C G','C'] },
  { id:'jingle', title:'Jingle Bells', composer:'James Lord Pierpont, 1857', level:2, key:'C major', time:[4,4], bpm:120, labels:'names',
    tip:'Lots of repeated notes: keep them light and bouncy. A Christmas or Swing style with Sleigh Bells is perfect.',
    notes:'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 F4 F4 F4:1.5 F4:0.5 F4 E4 E4 E4:0.5 E4:0.5 E4 D4 D4 E4 D4:2 G4:2 E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 F4 F4 F4:1.5 F4:0.5 F4 E4 E4 E4:0.5 E4:0.5 G4 G4 F4 D4 C4:4',
    chords:['C','C','C','C','F','C','G7','G7','C','C','C','C','F','C','G7','C'] },
  { id:'yaman', title:'Raga Yaman: aaroh & avaroh', composer:'Hindustani, Kalyan thaat', level:2, key:'Sa = C', time:[4,4], bpm:70, labels:'sargam',
    tip:'Choose a Sitar or Bansuri voice and turn on Riyaz Lite. Linger on Ga and Ni, the important notes of Yaman. Add a small meend from Ma′ to Ga with the pitch wheel.',
    notes:'B3 D4 E4 F#4 A4 B4 C5:2 C5 B4 A4 G4 F#4 E4 D4 C4:1 B3 D4 E4 F#4 E4 D4 C4:2' },
  { id:'amazing', title:'Amazing Grace', composer:'Hymn tune "New Britain", 1829', level:2, key:'G major', time:[3,4], pickup:1, bpm:80, labels:'names',
    tip:'In G major: watch for the F♯ (not used here, but in the key signature). An Organ or Harmonium voice with a slow 3/4 style fits beautifully.',
    notes:'D4 G4:2 B4:0.5 G4:0.5 B4:2 A4 G4:2 E4 D4:2 D4 G4:2 B4:0.5 G4:0.5 B4:2 A4 D5:3 D5:2 B4 D5:1.5 B4:0.5 D5:0.5 B4:0.5 G4:2 D4 E4:1.5 G4:0.5 G4:0.5 E4:0.5 D4:2 D4 G4:2 B4:0.5 G4:0.5 B4:2 A4 G4:3',
    chords:['G','G','C G','G','G','G','D','D','G','G','C','G','G','D','G'] },
  { id:'greensleeves', title:'Greensleeves', composer:'English folk song, 16th century', level:2, key:'A minor', time:[3,4], pickup:1, bpm:110, labels:'names',
    tip:'A Nylon Guitar or Recorder voice gives it a Renaissance feel. Watch the G♯, borrowed from A harmonic minor.',
    notes:'A4 C5:2 D5 E5:1.5 F5:0.5 E5 D5:2 B4 G4:1.5 A4:0.5 B4 C5:2 A4 A4:1.5 G#4:0.5 A4 B4:2 G#4 E4:2 A4 C5:2 D5 E5:1.5 F5:0.5 E5 D5:2 B4 G4:1.5 A4:0.5 B4 C5:1.5 B4:0.5 A4 G#4:1.5 F#4:0.5 G#4 A4:3',
    chords:['Am','G','G','Em','Am','E','E','Am','Am','G','G','Em','Am','E','Am'] },
  { id:'minuet', title:'Minuet in G', composer:'Christian Petzold (once credited to J. S. Bach)', level:3, key:'G major', time:[3,4], bpm:100, labels:'names',
    tip:'One of the most famous first classical pieces. Keep the eighth notes even. F♯ is in the key signature: play it every time you see F.',
    notes:'D5 G4:0.5 A4:0.5 B4:0.5 C5:0.5 D5 G4 G4 E5 C5:0.5 D5:0.5 E5:0.5 F#5:0.5 G5 G4 G4 C5 D5:0.5 C5:0.5 B4:0.5 A4:0.5 B4 C5:0.5 B4:0.5 A4:0.5 G4:0.5 F#4 G4:0.5 A4:0.5 B4:0.5 G4:0.5 A4:3 D5 G4:0.5 A4:0.5 B4:0.5 C5:0.5 D5 G4 G4 E5 C5:0.5 D5:0.5 E5:0.5 F#5:0.5 G5 G4 G4 C5 D5:0.5 C5:0.5 B4:0.5 A4:0.5 B4 C5:0.5 B4:0.5 A4:0.5 G4:0.5 A4 B4:0.5 A4:0.5 G4:0.5 F#4:0.5 G4:3',
    chords:['G','G','C','G','C','G','D','D','G','G','C','G','C','G','D','G'] },
  { id:'furelise', title:'Für Elise (opening)', composer:'Ludwig van Beethoven, 1810', level:3, key:'A minor', time:[3,8], pickup:0.5, bpm:60, labels:'names',
    tip:'Rock gently between E and D♯ with fingers 5 and 4. In the original, the left hand plays low A and E notes in the rests. Start in Wait mode until the shape is in your fingers.',
    notes:'E5:0.25 D#5:0.25 E5:0.25 D#5:0.25 E5:0.25 B4:0.25 D5:0.25 C5:0.25 A4:0.5 R:0.25 C4:0.25 E4:0.25 A4:0.25 B4:0.5 R:0.25 E4:0.25 G#4:0.25 B4:0.25 C5:0.5 R:0.25 E4:0.25 E5:0.25 D#5:0.25 E5:0.25 D#5:0.25 E5:0.25 B4:0.25 D5:0.25 C5:0.25 A4:0.5 R:0.25 C4:0.25 E4:0.25 A4:0.25 B4:0.5 R:0.25 E4:0.25 C5:0.25 B4:0.25 A4:1.5' },
  { id:'canon', title:'Canon in D (theme)', composer:'Johann Pachelbel, c. 1700', level:3, key:'D major', time:[4,4], bpm:70, labels:'names',
    tip:'The famous descending line over eight chords that repeat forever. Left hand: play the chord roots D A B F♯ G D G A as long notes. A Strings voice with Reverb makes it glow.',
    notes:'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2',
    chords:['D A','Bm F#m','G D','G A','D A','Bm F#m','G D','G A'] },
  { id:'morning', title:'Morning Mood', composer:'Edvard Grieg, Peer Gynt, 1875', level:3, key:'C major (orig. E)', time:[6,8], bpm:120, labels:'names',
    tip:'Originally a flute melody: pick a Flute or Bansuri voice. Six flowing eighth notes per bar; let it rise and fall like a sunrise.',
    notes:'G5:0.5 E5:0.5 D5:0.5 C5:0.5 D5:0.5 E5:0.5 G5:0.5 E5:0.5 D5:0.5 C5:0.5 D5:0.5 E5:0.5 D5:0.5 E5:0.5 G5:0.5 E5:0.5 G5:0.5 A5:0.5 E5:0.5 A5:0.5 G5:0.5 E5:0.5 D5:0.5 C5:0.5 C5:3' }
]
