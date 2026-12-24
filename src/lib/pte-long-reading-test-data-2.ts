
import { PteQuestion } from './pte-long-reading-test-data';

export const pteLongReadingTestData2: { title: string; questions: PteQuestion[] } = {
    title: "PTE Reading Practice Test 2",
    questions: [
        {
            id: 't2q1',
            type: 'fill-in-the-blanks-rw',
            passage: "Since the introduction of digital technology, many {BLANK} have been {BLANK} to improve the efficiency and security of online communication systems. While some innovations were widely adopted, others failed to gain public {BLANK} because they were considered too complex or unnecessary. Experts argue that the most successful systems are those that remain simple, {BLANK}, and accessible to users of all ages.",
            blanks: [
                { options: ["assumptions", "debates", "essays", "proposals"], correctAnswer: "proposals" },
                { options: ["expected", "offered", "overthrown", "rejected"], correctAnswer: "offered" },
                { options: ["accept", "acceptance", "accepted", "accepting"], correctAnswer: "acceptance" },
                { options: ["abnormal", "portable", "reliable", "strict"], correctAnswer: "reliable" },
            ],
        },
        {
            id: 't2q2',
            type: 'fill-in-the-blanks-rw',
            passage: "University libraries are designed to be quiet spaces that support learning and research. Students are {BLANK} to follow rules regarding noise levels and phone use. These policies are {BLANK} to create an environment where everyone can concentrate. Librarians also follow clear {BLANK} to ensure fair access to study rooms and resources. Anyone who disrupts others may be asked to leave to maintain a {BLANK} atmosphere.",
            blanks: [
                { options: ["allowed", "capable", "qualified", "required"], correctAnswer: "required" },
                { options: ["failed", "intended", "likely", "used"], correctAnswer: "intended" },
                { options: ["necessities", "procedures", "stages", "steps"], correctAnswer: "procedures" },
                { options: ["calm", "natural", "neutral", "supportive"], correctAnswer: "calm" },
            ],
        },
        {
            id: 't2q3',
            type: 'fill-in-the-blanks-rw',
            passage: "Early maps were often based on explorers’ stories rather than precise measurement. Over time, improvements in navigation tools {BLANK} more accurate representations of coastlines and continents. Ancient Greek scholars {BLANK} geographical knowledge into written texts, which later scholars studied and expanded. One famous map from the 2nd century still {BLANK} today as evidence of early scientific thinking. These works {BLANK} future discoveries and encouraged generations of explorers to travel further.",
            blanks: [
                { options: ["allowed", "denied", "forced", "prevented"], correctAnswer: "allowed" },
                { options: ["interpreted", "recorded", "removed", "translated"], correctAnswer: "recorded" },
                { options: ["leaves", "remains", "suffers", "survives"], correctAnswer: "survives" },
                { options: ["guided", "inspired", "simulated", "stimulated"], correctAnswer: "inspired" },
            ],
        },
        {
            id: 't2q4',
            type: 'fill-in-the-blanks-rw',
            passage: "Many people enjoy learning about the origins of words, yet they often feel {BLANK} when language changes in modern times. Linguists explain that language naturally evolves as society and technology develop. However, some critics are {BLANK} that new forms of communication, such as texting, are damaging grammar. Experts argue that English is not being destroyed but simply {BLANK} over time. These changes reflect creativity rather than decline and should be viewed as part of the language’s {BLANK} history.",
            blanks: [
                { options: ["curious", "excited", "scared", "worried"], correctAnswer: "curious" },
                { options: ["convinced", "persuaded", "reassured", "satisfied"], correctAnswer: "convinced" },
                { options: ["adapting", "disappearing", "reducing", "weakening"], correctAnswer: "adapting" },
                { options: ["damaged", "limited", "rich", "unclear"], correctAnswer: "rich" },
            ],
        },
        {
            id: 't2q5',
            type: 'fill-in-the-blanks-rw',
            passage: "A private space company successfully launched its latest rocket from a coastal site, marking a major step in commercial space travel. The rocket carried an uncrewed {BLANK} of a reusable spacecraft designed to transport astronauts in the future. Engineers described the launch as an {BLANK} achievement for the national space program. If the vehicle reached {BLANK} safely, the mission would be considered a success. The company hopes to secure a government {BLANK} to provide future transport services, especially as older spacecraft are scheduled to {BLANK} within the next decade.",
            blanks: [
                { options: ["mockup", "passenger", "signal", "ticket"], correctAnswer: "mockup" },
                { options: ["encouraging", "hopeful", "promising", "rapid"], correctAnswer: "encouraging" },
                { options: ["orbit", "path", "route", "track"], correctAnswer: "orbit" },
                { options: ["arrangement", "contract", "support", "trust"], correctAnswer: "contract" },
                { options: ["pause", "resign", "retire", "stop"], correctAnswer: "retire" },
            ],
        },
        {
            id: 't2q6',
            type: 're-order-paragraphs',
            title: 'Conservation Efforts',
            paragraphs: ["Conservation efforts often depend on public interest and emotional response.", "However, less visible organisms like insects play equally important ecological roles.", "Scientists argue that biodiversity protection should focus on ecosystem balance, not popularity.", "Some species receive more attention simply because they appear attractive or rare."],
            correctOrder: [
                "Conservation efforts often depend on public interest and emotional response.",
                "Some species receive more attention simply because they appear attractive or rare.",
                "However, less visible organisms like insects play equally important ecological roles.",
                "Scientists argue that biodiversity protection should focus on ecosystem balance, not popularity.",
            ],
        },
        {
            id: 't2q7',
            type: 're-order-paragraphs',
            title: 'Railway Development',
            paragraphs: ["Early railways were made of wood and used for transporting goods.", "Later, industrial growth led to the use of even stronger steel rails.", "Over time, metal rails replaced these wooden tracks because they lasted longer.", "Together, these developments improved safety and efficiency."],
            correctOrder: [
                "Early railways were made of wood and used for transporting goods.",
                "Over time, metal rails replaced these wooden tracks because they lasted longer.",
                "Later, industrial growth led to the use of even stronger steel rails.",
                "Together, these developments improved safety and efficiency.",
            ],
        },
        {
            id: 't2q8',
            type: 're-order-paragraphs',
            title: 'Exam Strategy',
            paragraphs: ["As a result, your responses will be more organized.", "Before answering, understand exactly what the question asks.", "Many students struggle to achieve high exam scores.", "Planning your answer ensures clarity and structure.", "This helps you focus only on relevant information."],
            correctOrder: [
                "Many students struggle to achieve high exam scores.",
                "Before answering, understand exactly what the question asks.",
                "This helps you focus only on relevant information.",
                "Planning your answer ensures clarity and structure.",
                "As a result, your responses will be more organized.",
            ],
        },
        {
            id: 't2q9',
            type: 'fill-in-the-blanks-r',
            passage: "Modern digital art installations can be enormous; {BLANK}, the ideas behind them often come from simple artistic traditions. Many artists find inspiration in animation and comics, noticing elements they share {BLANK}. Scientific training sometimes influences these artists {BLANK} traditional artistic techniques. {BLANK} Western art often focuses on realistic perspective, some Asian traditions use alternative spatial methods.",
            wordBank: ["along with", "however", "in common", "While"],
            correctWords: ["however", "in common", "along with", "While"],
        },
        {
            id: 't2q10',
            type: 'fill-in-the-blanks-r',
            passage: "Life expectancy measures how long people live rather {BLANK} their quality of life. A combined measure of lifespan and wellbeing would be more {BLANK}, but no universal system currently exists. {BLANK} the past decade, improvements have been observed in many countries. The {BLANK} between male and female life expectancy has gradually narrowed.",
            wordBank: ["desirable", "gap", "Over", "than"],
            correctWords: ["than", "desirable", "Over", "gap"],
        },
        {
            id: 't2q11',
            type: 'fill-in-the-blanks-r',
            passage: "Because scientific knowledge evolves, we must update our dietary {BLANK} regularly. Nutrition is both an art and a {BLANK}, requiring creativity and evidence-based knowledge. As researchers learn how genes and environment {BLANK}, it becomes harder to create guidelines that are {BLANK} for everyone.",
            wordBank: ["interact", "recommendations", "science", "suitable"],
            correctWords: ["recommendations", "science", "interact", "suitable"],
        },
        {
            id: 't2q12',
            type: 'fill-in-the-blanks-r',
            passage: "Voters like to believe their decisions are rational. {BLANK}, studies suggest that appearance influences voting behavior. Candidates judged as competent-looking often perform better in elections, even when there is little evidence {BLANK} looks and ability truly {BLANK}.",
            wordBank: ["correlate", "In truth", "that"],
            correctWords: ["In truth", "that", "correlate"],
        },
    ]
};
