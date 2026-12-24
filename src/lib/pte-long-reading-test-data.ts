export interface FillInTheBlanksRW {
  type: 'fill-in-the-blanks-rw';
  id: string;
  passage: string; // with {BLANK}
  blanks: {
    options: string[];
    correctAnswer: string;
  }[];
}

export interface ReorderParagraphs {
  type: 're-order-paragraphs';
  id: string;
  title: string;
  paragraphs: string[];
  correctOrder: string[];
}

export interface FillInTheBlanksReading {
    type: 'fill-in-the-blanks-r';
    id: string;
    passage: string; // with {BLANK}
    wordBank: string[];
    correctWords: string[];
}

export type PteQuestion = FillInTheBlanksRW | ReorderParagraphs | FillInTheBlanksReading;

export interface PteLongReadingTest {
    title: string;
    questions: PteQuestion[];
}

export const pteLongReadingTestData: PteLongReadingTest = {
    title: "PTE Reading Practice Test – Long Version (10 Questions)",
    questions: [
        {
            id: 'q1',
            type: 'fill-in-the-blanks-rw',
            passage: "A recent study at Oxford University explored how individuals anticipate happiness in their daily lives. Researchers discovered that asking someone else about their experiences is often more {BLANK} than relying solely on self-prediction. In the study, participants were asked to rate their anticipated enjoyment of a variety of activities, from reading novels to attending social gatherings. The results revealed that people often {BLANK} their future feelings badly, overestimating or underestimating their emotional responses. This discrepancy {BLANK} them to make decisions that do not align with their true preferences. Attempts at {BLANK} the accuracy of such predictions through cognitive training have largely been unsuccessful, highlighting the complexity of human decision-making.",
            blanks: [
                { options: ["accurate", "careless", "doubtful", "expensive"], correctAnswer: "accurate" },
                { options: ["avoid", "forget", "imitate", "predict"], correctAnswer: "predict" },
                { options: ["leads", "lets", "makes", "says"], correctAnswer: "leads" },
                { options: ["improving", "inventing", "repeating", "shortening"], correctAnswer: "improving" },
            ],
        },
        {
            id: 'q2',
            type: 'fill-in-the-blanks-rw',
            passage: "At the Massachusetts Institute of Technology, engineers have turned to nature to inspire new drone designs. Observing the flight of dragonflies, they noticed that these insects achieve incredible stability and maneuverability without relying on large energy inputs. Conventional drones have a {BLANK} design that makes them inefficient at low speeds, {BLANK} them to expend excessive energy simply maintaining balance. By analyzing the precise movements of dragonfly wings using high-speed cameras, the research team realized that nature {BLANK} an elegant solution. The elongated wing shape {BLANK} the insects to hover, turn rapidly, and conserve energy. Using these insights, engineers were able to {BLANK} a prototype micro-drone capable of agile flight even in confined spaces.",
            blanks: [
                { options: ["complex", "cumbersome", "intricate", "robust"], correctAnswer: "complex" },
                { options: ["denying", "forcing", "preventing", "proving"], correctAnswer: "forcing" },
                { options: ["denied", "led", "offered", "provided"], correctAnswer: "provided" },
                { options: ["allows", "enables", "hampers", "pushes"], correctAnswer: "allows" },
                { options: ["build", "construct", "fabricate", "spin"], correctAnswer: "build" },
            ],
        },
        {
            id: 'q3',
            type: 'fill-in-the-blanks-rw',
            passage: "Active learning apps and educational games are becoming increasingly popular as a method to {BLANK} student engagement and improve cognitive outcomes. A recent review of 15 studies assessed the extent to which interactive applications could increase attention spans, knowledge retention, and overall participation. Eight studies focused specifically on the apps as an {BLANK} to support classroom instruction, while others evaluated their standalone impact. Compared to traditional teaching methods, these apps were found to {BLANK} higher levels of engagement, motivation, and interest in the subject matter. Despite promising results, methodological limitations such as small sample sizes and short study durations prevent {BLANK} conclusions. Long-term research is needed to determine whether these technologies are effective in {BLANK} consistent learning habits over time.",
            blanks: [
                { options: ["enhance", "examine", "obstruct", "promote"], correctAnswer: "promote" },
                { options: ["experiment", "intervention", "resource", "tool"], correctAnswer: "intervention" },
                { options: ["consume", "elicit", "generate", "reduce"], correctAnswer: "elicit" },
                { options: ["definitive", "optimal", "positive", "reliable"], correctAnswer: "definitive" },
                { options: ["assessing", "encouraging", "promoting", "supporting"], correctAnswer: "supporting" },
            ],
        },
        {
            id: 'q4',
            type: 'fill-in-the-blanks-rw',
            passage: "A giant sculpture of a humpback whale made entirely from recycled metal will be displayed at the Beijing Science Festival. The materials were collected from local communities, and the work {BLANK} commissioned to raise awareness about the global threat of marine pollution. Plastic waste, oil spills, and climate change are {BLANK} affecting marine ecosystems, and humans have a duty to protect the species we {BLANK} our planet with. The whale sculpture is not only a {BLANK} of the environmental crisis but also a reminder that small individual actions, such as reducing plastic use, can make a difference. Organizers hope that visitors will reflect on their own behavior and consider more {BLANK} ways of living to reduce environmental harm.",
            blanks: [
                { options: ["has", "have", "was", "were"], correctAnswer: "was" },
                { options: ["already", "only", "otherwise", "yet"], correctAnswer: "already" },
                { options: ["call", "protect", "settle", "share"], correctAnswer: "share" },
                { options: ["receipt", "recognition", "reinforcement", "reminder"], correctAnswer: "reminder" },
                { options: ["expensive", "harmful", "sustainable", "wasteful"], correctAnswer: "sustainable" },
            ],
        },
        {
            id: 'q5',
            type: 'fill-in-the-blanks-rw',
            passage: "Delegation is a key management skill that involves planning, briefing, and follow-up. At each stage, it is crucial to {BLANK} potential problems and anticipate obstacles before they arise. When delegating, managers assign the {BLANK} to act, rather than removing responsibility entirely. Leaders should remain {BLANK} and open to alternative methods, as team members may have more efficient or innovative approaches to completing tasks. Despite delegation, the {BLANK} responsibility remains with the manager, and it is important to provide {BLANK} feedback to guide improvements and ensure quality outcomes. Effective delegation can improve productivity, enhance employee development, and {BLANK} organizational efficiency over time.",
            blanks: [
                { options: ["anticipate", "learn", "summarize", "think"], correctAnswer: "anticipate" },
                { options: ["action", "execution", "exercise", "task"], correctAnswer: "action" },
                { options: ["adaptable", "clever", "flexible", "smart"], correctAnswer: "flexible" },
                { options: ["complete", "final", "major", "overall"], correctAnswer: "overall" },
                { options: ["comprehensive", "constructive", "critical", "detailed"], correctAnswer: "constructive" },
                { options: ["enhance", "improve", "increase", "promote"], correctAnswer: "enhance" },
            ],
        },
        {
            id: 'q6',
            type: 're-order-paragraphs',
            title: 'Question 6: Re-Order Paragraphs',
            paragraphs: ["Eventually, he was placed with relatives who tried to provide stability.", "He faced multiple relocations that interrupted his education.", "His social relationships suffered due to constant changes.", "These early experiences resulted in academic and emotional challenges.", "This child, only 10 years old, had been adopted by several families."],
            correctOrder: [
                "This child, only 10 years old, had been adopted by several families.",
                "He faced multiple relocations that interrupted his education.",
                "Eventually, he was placed with relatives who tried to provide stability.",
                "His social relationships suffered due to constant changes.",
                "These early experiences resulted in academic and emotional challenges.",
            ],
        },
        {
            id: 'q7',
            type: 're-order-paragraphs',
            title: 'Question 7: Re-Order Paragraphs',
            paragraphs: ["Active listening in class is essential to capture important ideas.", "Finally, reviewing the organized notes before an exam consolidates knowledge.", "Once the class is over, organizing the notes in a systematic manner improves understanding.", "While listening, taking detailed notes helps students remember these ideas later."],
            correctOrder: [
                "Active listening in class is essential to capture important ideas.",
                "While listening, taking detailed notes helps students remember these ideas later.",
                "Once the class is over, organizing the notes in a systematic manner improves understanding.",
                "Finally, reviewing the organized notes before an exam consolidates knowledge.",
            ],
        },
        {
            id: 'q8',
            type: 're-order-paragraphs',
            title: 'Question 8: Re-Order Paragraphs',
            paragraphs: ["The Arctic is warming at an unprecedented rate.", "These environmental changes, in turn, affect local communities that depend on tourism and fishing.", "This warming is melting the sea ice and pushing wildlife into new areas.", "To protect these communities, the warming must therefore be slowed as soon as possible."],
            correctOrder: [
                "The Arctic is warming at an unprecedented rate.",
                "This warming is melting the sea ice and pushing wildlife into new areas.",
                "These environmental changes, in turn, affect local communities that depend on tourism and fishing.",
                "To protect these communities, the warming must therefore be slowed as soon as possible.",
            ],
        },
        {
            id: 'q9',
            type: 'fill-in-the-blanks-r',
            passage: "The poem “The Choice of Paths” explores the {BLANK} individuals face in life. The traveler comes to a {BLANK} where multiple paths meet, feeling {BLANK} that both cannot be taken simultaneously. The decision made at this point determines the {BLANK} the traveler will follow and influences future experiences. Frost uses this metaphor to show how choices shape our {BLANK} and identity over time.",
            wordBank: ["choices", "direction", "fork", "journey", "sorry"],
            correctWords: ["choices", "fork", "sorry", "direction", "journey"],
        },
        {
            id: 'q10',
            type: 'fill-in-the-blanks-r',
            passage: "Barcelona is a vibrant and {BLANK} city that attracts millions of tourists annually. Its combination of {BLANK} architecture, {BLANK} beaches, and lively cultural events makes it a top destination. The city is highly {BLANK} and becomes even more {BLANK} during festivals and summer holidays, providing visitors with an immersive experience of local life, art, and cuisine.",
            wordBank: ["bustling", "cosmopolitan", "crowded", "sandy", "stunning"],
            correctWords: ["bustling", "stunning", "sandy", "cosmopolitan", "crowded"],
        },
    ]
};
