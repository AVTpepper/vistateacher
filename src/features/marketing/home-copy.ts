export const homeCopy = {
  title: "A staffroom beyond",
  emphasis: "your school.",
  intro:
    "You know those five minutes between classes when a colleague shows you something you can use tomorrow? Find teachers who teach what you teach and swap the ideas that worked.",
  photoAlt:
    "Two teachers folding coloured paper strips together in a classroom",
  join: "Join free",
  tryLesson: "Try a lesson",
  invitation: "Become a founding teacher",
  question: "What would you try differently?",
  closing:
    "Maybe your class used ribbon. Maybe one student found a way to explain it that made everyone else nod. Share that little breakthrough, ask for a second opinion, or pass along a worksheet another teacher can use.",
  joinCommunity: "Join VistaTeacher free",
  pricing: (month: string, year: string) =>
    `Community is free. Plus is ${month}/month or ${year}/year.`,
  compare: "Compare plans",
};

export const sampleLesson = {
  label: "Sample lesson · Grade 5 · 10 min",
  title: "Four is bigger than three. So why is ¼ smaller than ⅓?",
  intro:
    "When the numbers get in the way, reach for two strips of paper. Fold them side by side and let your students explain what they see.",
  slides: [
    {
      title: "Which would you choose?",
      text: "Two friends have identical chocolate bars. You can have a third of one or a quarter of the other.",
      diagram: "filled",
      prompt: "Which piece gives you more chocolate? Tell a partner why.",
    },
    {
      title: "Make the pieces",
      text: "Start with two equal strips. Fold one into three equal parts. Fold the other in half twice. Unfold both.",
      diagram: "empty",
    },
    {
      title: "Line up the left edges",
      diagram: "filled",
      prompt:
        "Colour the first part of each strip. Which colour reaches further? Why does the size of the whole matter?",
    },
    {
      title: "One last puzzle",
      text: "Split the same whole into more equal parts and each piece gets smaller. That’s why ⅓ is larger than ¼.",
      prompt:
        "Now draw two identical bars. Which is larger, ⅕ or ⅙? Show how you know.",
    },
  ],
  plan: {
    title: "Comparing unit fractions",
    materials: "Each pair needs two identical paper strips and a pencil.",
    steps: [
      [
        "2 min · Predict",
        "Ask which is larger, ⅓ or ¼. Listen for reasoning about the bottom number.",
      ],
      [
        "5 min · Fold",
        "Model thirds and quarters. Align the strips, shade one part of each and compare.",
      ],
      [
        "3 min · Check",
        "Ask about ⅕ and ⅙. Look for ⅕ with an explanation using equal wholes.",
      ],
    ],
  },
  worksheet: {
    title: "Which piece is bigger?",
    instruction:
      "Shade one third of the top strip and one quarter of the bottom strip.",
    questions: [
      "Which is larger? Explain how the strips helped you decide.",
      "Draw two equal strips to compare ⅕ and ⅙. Circle the larger piece.",
    ],
  },
};
