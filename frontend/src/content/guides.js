export const GUIDES = [
  {
    slug: "phones",
    sectionKey: "phones",
    title: "How to choose a phone",
    summary: "Set a budget, pick the two things you care about most, then check the details that spec sheets hide.",
    steps: [
      {
        title: "Start with the budget, not the brand",
        text: [
          "Decide the most you want to spend and keep a little aside for a case, a screen protector and possibly a charger. Then compare everything under that line, whatever the logo.",
          "Look one year back as well. Last year's upper mid-range phone often costs the same as this year's basic one and is better in most ways.",
        ],
      },
      {
        title: "Pick two priorities",
        text: [
          "No phone in a normal budget is best at everything. A big battery adds weight, and a small phone has less room for one. Choose the two things you'd notice every day and accept average results elsewhere.",
        ],
      },
      {
        title: "Match the chip to what you do",
        text: [
          "For calls, chats, maps and video, an entry or mid-range chip is enough. For long gaming sessions, or if you keep phones for four years or more, spend on the chip first.",
        ],
      },
      {
        title: "Choose the right version",
        text: [
          "The same model often comes with different RAM and storage. If there is no memory card slot, going from 128GB to 256GB is usually the upgrade people are glad they paid for.",
        ],
      },
      {
        title: "Check what the spec sheet leaves out",
        text: [
          "Look for sample photos taken at night, a tested battery time, the number of years of updates left, and whether there is a service centre near you.",
        ],
      },
    ],
    avoid: [
      "Choosing a camera by megapixels alone.",
      "Counting \"virtual RAM\" as real RAM.",
      "Buying an old flagship without checking how long its updates last.",
    ],
    terms: ["processor", "ram", "storage", "battery", "refresh-rate", "camera"],
    picks: [
      { label: "Big battery under Rs 20,000", budget: 20000, from: 2023, needs: ["battery"] },
      { label: "Plenty of RAM under Rs 30,000", budget: 30000, from: 2023, needs: ["ram"] },
      { label: "Fast phones under Rs 30,000", budget: 30000, from: 2023, needs: ["speed"] },
      { label: "Compact phones under Rs 80,000", budget: 80000, from: 2022, needs: ["compact", "ram"] },
    ],
  },
  {
    slug: "tablets",
    sectionKey: "tablets",
    title: "How to choose a tablet",
    summary: "Decide whether it's for watching, drawing or working, because each one needs a different tablet.",
    steps: [
      {
        title: "Name the main job",
        text: [
          "For video and reading, the screen and battery matter most and a modest chip is fine. For drawing, check the pen first. For work, check the keyboard and the apps you need.",
        ],
      },
      {
        title: "Choose a size you'll really hold",
        text: [
          "Around 8 inches is easy in one hand and good for reading. 10 to 11 inches suits most people. 12 inches and up is closer to a laptop and best on a table.",
        ],
      },
      {
        title: "Count the accessories",
        text: [
          "Pens and keyboards are often sold separately and can add a lot to the price. Compare the total, not just the tablet.",
        ],
      },
      {
        title: "Check your apps",
        text: [
          "Many phone apps simply stretch on a large screen. Look up the ones you rely on and see how they look on an iPad or an Android tablet.",
        ],
      },
      {
        title: "Decide about mobile data",
        text: [
          "Wi-Fi models cost less and can share your phone's connection. Pay for a SIM version only if you'll often use it away from both.",
        ],
      },
    ],
    avoid: [
      "Buying the biggest size for reading in bed.",
      "Assuming any pen works with any tablet.",
      "Expecting a tablet to run full desktop software.",
    ],
    terms: ["screen-size", "panel", "battery", "storage", "software-updates", "weight"],
    picks: [
      { label: "Big screens under Rs 40,000", budget: 40000, needs: ["screen"] },
      { label: "Plenty of RAM under Rs 60,000", budget: 60000, needs: ["ram"] },
      { label: "Light tablets under Rs 60,000", budget: 60000, needs: ["light"] },
    ],
  },
  {
    slug: "laptops",
    sectionKey: "laptops",
    title: "How to choose a laptop",
    summary: "Get the memory, screen and keyboard right first. They're the parts you can't easily change later.",
    steps: [
      {
        title: "Choose the system you need",
        text: [
          "Windows runs the widest range of software and games. macOS suits people who already use Apple devices or its creative apps. If a course or job needs certain software, check that before anything else.",
        ],
      },
      {
        title: "Don't go short on memory",
        text: [
          "16GB of RAM is a good target for a laptop you want to keep. Memory is fixed to the board on many thin models, so what you buy is what you'll have.",
        ],
      },
      {
        title: "Judge the screen and keyboard",
        text: [
          "You'll look at one and type on the other for hours. Aim for at least Full HD, and try the keyboard in a shop if you write a lot.",
        ],
      },
      {
        title: "Think about where you'll use it",
        text: [
          "If it goes in a bag every day, 13 to 14 inches is easier to live with. If it stays on a desk, 15 to 16 inches gives you more room.",
        ],
      },
      {
        title: "Buy graphics only if you'll use them",
        text: [
          "A separate graphics chip helps with 3D games, video editing and modelling. For everything else it adds cost, weight and heat.",
        ],
      },
    ],
    avoid: [
      "Comparing processors by name only. The same family covers slow and fast chips.",
      "Trusting the maker's battery hours as an everyday figure.",
      "Forgetting to count the ports you need.",
    ],
    terms: ["processor", "ram", "storage", "battery", "panel", "weight"],
    picks: [],
  },
  {
    slug: "tvs",
    sectionKey: "tvs",
    title: "How to choose a TV",
    summary: "Measure the room, think about the light in it, and pay for picture quality before smart features.",
    steps: [
      {
        title: "Size it to the sofa",
        text: [
          "Measure from where you sit to the screen. For a 4K TV, a distance of about 1.2 to 1.5 times the diagonal feels immersive. That is roughly 1.7 to 2.1 metres for a 55-inch set.",
        ],
      },
      {
        title: "Match the panel to the light",
        text: [
          "OLED gives the deepest blacks and looks best in a dim room. Mini LED and QLED sets get brighter and cope better with daytime glare.",
        ],
      },
      {
        title: "Check it for gaming",
        text: [
          "For a current console, look for a real 120Hz panel, HDMI 2.1 and a game mode. If you only stream films, you can skip the extra cost.",
        ],
      },
      {
        title: "Plan for the sound",
        text: [
          "Thin TVs have little room for speakers. A modest soundbar often improves a film night more than the next TV up.",
        ],
      },
    ],
    avoid: [
      "Judging picture quality from a shop's bright demo mode.",
      "Reading \"motion rate\" as the refresh rate.",
      "Choosing by smart system alone. A streaming stick can replace it.",
    ],
    terms: ["panel", "refresh-rate", "hdr"],
    picks: [],
  },
  {
    slug: "earbuds",
    sectionKey: "earbuds",
    title: "How to choose earbuds",
    summary: "Fit comes first. The best-sounding pair is no use if it falls out or hurts after an hour.",
    steps: [
      {
        title: "Get the fit right",
        text: [
          "Earbuds with silicone tips seal the ear, which helps bass and blocks noise. Open designs feel lighter and let you hear the street. Look for several tip sizes in the box.",
        ],
      },
      {
        title: "Decide if you need noise cancelling",
        text: [
          "It's worth paying for on buses, trains and flights. For a quiet home or outdoor runs, you can save the money.",
        ],
      },
      {
        title: "Read battery life in two parts",
        text: [
          "Makers quote the buds alone and the total with the case. The first number is how long you can listen in one go.",
        ],
      },
      {
        title: "Check your phone",
        text: [
          "Some features only work with phones from the same maker. Check that the app and sound formats you want work with yours.",
        ],
      },
    ],
    avoid: [
      "Comparing the total battery of one pair with the buds-only figure of another.",
      "Taking buds swimming because they are sweat resistant.",
      "Confusing ENC for calls with ANC for listening.",
    ],
    terms: ["noise-cancelling", "water-resistance"],
    picks: [],
  },
  {
    slug: "headphones",
    sectionKey: "headphones",
    title: "How to choose headphones",
    summary: "Comfort and noise cancelling decide how often you'll reach for them. Then compare sound.",
    steps: [
      {
        title: "Choose the style",
        text: [
          "Over-ear pairs surround the ear and are the most comfortable for long sessions. On-ear pairs are smaller but press on the ear. Closed backs keep sound in, and open backs suit quiet rooms.",
        ],
      },
      {
        title: "Put comfort before sound",
        text: [
          "Weight and clamping force matter after the first hour, especially with glasses. Buy from somewhere with easy returns if you can't try them on.",
        ],
      },
      {
        title: "Compare battery with noise cancelling on",
        text: [
          "The longest figure is often with it switched off. Look for the number that matches how you'll listen.",
        ],
      },
      {
        title: "Check the wired option",
        text: [
          "A cable lets you listen when the battery is empty, and avoids delay on a TV or console. Not every pair works both ways.",
        ],
      },
    ],
    avoid: [
      "Judging sound in the first five minutes in a noisy shop.",
      "Using wireless pairs for music recording, where delay matters.",
      "Ignoring whether the ear pads can be replaced.",
    ],
    terms: ["noise-cancelling", "charging"],
    picks: [],
  },
];

export const getGuide = (slug) => GUIDES.find((guide) => guide.slug === slug) || null;
export const getGuideForSection = (sectionKey) => GUIDES.find((guide) => guide.sectionKey === sectionKey) || null;
