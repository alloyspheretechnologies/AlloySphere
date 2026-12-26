export interface InsightArticle {
  slug: string;
  title: string;
  description: string;
  category: string;
  readingTime: string;
  publishedAt: string;
  updatedAt: string;
  authorName: string;
  authorRole: string;
  keywords: string[];
  sections: Array<{
    heading: string;
    paragraphs: string[];
    /** Points shown as a list under the paragraphs. */
    list?: string[];
    /** Text the reader can copy, such as a message template. */
    copy?: string;
  }>;
  /** Pages the facts came from, shown at the end of the guide. */
  sources?: Array<{
    label: string;
    href: string;
  }>;
  relatedLinks: Array<{
    label: string;
    href: string;
  }>;
}

export const INSIGHT_ARTICLES: InsightArticle[] = [
  {
    slug: "find-teammates-for-college-project-or-startup",
    title: "How to find teammates for a college project or startup",
    description:
      "Seven places to look for a project teammate on campus, a message you can copy, and a two-week trial that shows whether it will work.",
    category: "Team building",
    readingTime: "5 min read",
    publishedAt: "2026-12-28",
    updatedAt: "2026-12-28",
    authorName: "AlloySphere",
    authorRole: "Guides for student builders",
    keywords: [
      "how to find teammates for a project",
      "find teammates for startup",
      "hackathon teammates India",
      "college startup team",
    ],
    sections: [
      {
        heading: "The short answer",
        paragraphs: [
          "Decide on the one job your project is missing. Look for people who already do that work, not for people who are free. Then ask for two weeks on one small piece, not for a co-founder. Most of this guide is about doing those three things well.",
        ],
      },
      {
        heading: "Start with where the project is stuck",
        paragraphs: [
          "Five open roles tell a stranger that nobody has started. One role tells them where they would fit. Look at what stops the project today and pick from there.",
        ],
        list: [
          "It works, but other people can't use it: look for a designer who will watch three people try it.",
          "It works on a breadboard: look for someone who has made a circuit board or a casing.",
          "People try it once and don't come back: look for someone who will talk to ten users.",
          "You do everything yourself: look for a second builder who can own one whole part.",
        ],
      },
      {
        heading: "Seven places to look on campus",
        paragraphs: [
          "Your class group is the obvious place, and usually the weakest one. Everybody there has the same skills and the same exam timetable as you.",
        ],
        list: [
          "The lab assistant, who knows which students stay late and finish things.",
          "Technical and design clubs, where the work is already on show.",
          "The list of teams from last year's project expo.",
          "Hackathon teams that broke up after the event. The people are still there.",
          "Your E-Cell or incubation office, which often hears from people who want to join something.",
          "The department next door. A software team that needs hardware won't find it in its own class.",
          "One public page with your project and the role on it, so that all of the people above have something to forward.",
        ],
      },
      {
        heading: "A message you can copy",
        paragraphs: [
          "Send this to one person at a time. It works better than a group post because it shows something real, asks for one thing and has an end date.",
        ],
        copy: "I built [what it is]. It can already [what works today]. I need someone who can [one job], about [number] hours a week, until [date]. It's [paid, unpaid, or shares to be agreed in writing]. Want to see it?",
      },
      {
        heading: "Say what they get, even if it's nothing yet",
        paragraphs: [
          "Early projects often have no money. That is normal, and people do join because they want to build the thing. Write “unpaid” in the first message if it's unpaid. “Great exposure” and “we'll discuss it later” lose you the careful people, and those are the ones you want.",
          "Agree one more thing on the first day: they can show this work in their portfolio, whatever happens next.",
        ],
      },
      {
        heading: "Try two weeks before you decide anything",
        paragraphs: [
          "Pick one piece of work that is small enough to finish and real enough to matter. Have two short calls in the first week. In the second week, show the result to three people who aren't friends. On the last day, each of you answers three questions alone, then you compare.",
        ],
        list: [
          "Did they do what they said they would?",
          "Was I glad to get their messages?",
          "Would I do four more weeks?",
        ],
      },
    ],
    relatedLinks: [
      { label: "Make a page for your project", href: "/role-selection" },
      { label: "Find a technical co-founder as a student", href: "/insights/find-technical-co-founder-india-student" },
    ],
  },
  {
    slug: "find-technical-co-founder-india-student",
    title: "How to find a technical co-founder in India as a student",
    description:
      "What to prepare before you ask, how to write the role, where to look in and around a college in India, and how to test the fit before you share equity.",
    category: "Team building",
    readingTime: "5 min read",
    publishedAt: "2026-12-28",
    updatedAt: "2026-12-28",
    authorName: "AlloySphere",
    authorRole: "Guides for student builders",
    keywords: [
      "how to find a technical co-founder",
      "technical co-founder India",
      "co-founder for startup India",
      "student co-founder",
    ],
    sections: [
      {
        heading: "The short answer",
        paragraphs: [
          "People who can build have plenty of ideas of their own. They join you because you have done work they can't or won't do: talked to users, found the first customer, or made a first version. Do that first. Then describe the job clearly, and work together for a few weeks before anyone says “co-founder”.",
        ],
      },
      {
        heading: "Do you need a co-founder or a teammate?",
        paragraphs: [
          "A co-founder shares the risk, the decisions and the ownership for years. A teammate does a clear piece of work. If you need an Android screen by February, you need a teammate, and that is far easier to find. Many good co-founders start as one.",
        ],
      },
      {
        heading: "Bring something before you ask",
        paragraphs: [
          "New York University's Entrepreneurial Institute gives its own students similar advice: build credibility and test the idea before looking for a technical partner. You don't need code for that.",
        ],
        list: [
          "Notes from ten conversations with people who have the problem.",
          "A rough version made with paper, a spreadsheet or a no-code tool.",
          "A list of people who asked to be told when it's ready.",
          "One person who has paid, even a small amount.",
        ],
      },
      {
        heading: "Write the role so a builder can say yes or no",
        paragraphs: [
          "“Looking for a passionate CTO” gives a developer nothing to judge. Say what exists, what the first month's work is, how many hours you expect, and what they get. If it's equity only, say so in the title.",
        ],
        copy: "We log hostel water use for two floors, on a spreadsheet and one sensor. First month: turn it into an Android app the warden can open. About eight hours a week. Unpaid for the first month, then we agree shares in writing if we both want to continue. (Example)",
      },
      {
        heading: "Where to look",
        paragraphs: [
          "Look where people show their work: hackathons, project expos, open-source groups, robotics and coding clubs, and your college's incubation centre. Look at what somebody has finished, not at their job title. Then share one link with your progress and the role, so they can check you before you talk.",
        ],
      },
      {
        heading: "Test the fit with a small project",
        paragraphs: [
          "The same NYU guide suggests a small, clearly defined project of four to six weeks before you commit. If exams make that hard, start with two. Watch how each of you handles a missed deadline and a bad review from a user. Skill is easy to check. This isn't.",
          "Only then talk about shares, and do it in writing. Our guide on splitting equity covers that step.",
        ],
      },
    ],
    sources: [
      { label: "NYU Entrepreneurial Institute: How do I find a technical co-founder? (January 2026)", href: "https://entrepreneur.nyu.edu/blog/2026/01/26/faq-series-7-how-do-i-find-a-technical-co-founder/" },
    ],
    relatedLinks: [
      { label: "Split equity between student co-founders", href: "/insights/split-equity-student-cofounders-india" },
      { label: "See open roles", href: "/opportunities" },
    ],
  },
  {
    slug: "split-equity-student-cofounders-india",
    title: "How to split equity between student co-founders in India",
    description:
      "When an equal split is fair, how a four-year vesting schedule works with real numbers, and which papers matter once you have a company in India.",
    category: "Equity and agreements",
    readingTime: "6 min read",
    publishedAt: "2026-12-28",
    updatedAt: "2026-12-28",
    authorName: "AlloySphere",
    authorRole: "Guides for student builders",
    keywords: [
      "co-founder equity split India",
      "founder vesting India",
      "student startup equity",
      "founders agreement India",
    ],
    sections: [
      {
        heading: "The short answer",
        paragraphs: [
          "Split close to equally if everyone starts together, gives the same hours and takes the same risk. Whatever the split is, let people earn their shares over time, and write it down. This is general information, not legal advice. See a lawyer before you sign anything.",
        ],
      },
      {
        heading: "Settle four things before you say a number",
        paragraphs: ["Do this in one sitting, with everyone in the room."],
        list: [
          "What has each person already done, and what will each do from now on?",
          "Who will still work on this after graduation, and who plans to take a job?",
          "Has anyone put in money, and is it a loan or a share?",
          "Who decides when you disagree?",
        ],
      },
      {
        heading: "Equal is fine when the commitment is equal",
        paragraphs: [
          "Moving away from equal makes sense when there is a real difference: one person started a year earlier, one is part-time, one paid for the parts. “It was my idea” is a small difference. “I'm leaving my job offer for this” is a large one.",
        ],
      },
      {
        heading: "Vesting, with numbers",
        paragraphs: [
          "Vesting means you earn your shares by staying. A common schedule is four years with a one-year cliff: nothing is earned in the first year, a quarter is earned when the year ends, and the rest builds up monthly or quarterly over the next three.",
          "Take three founders with a third each. If one leaves after 11 months, they keep nothing. If they leave after two years, they keep half of their third. Without vesting, somebody who leaves in month three can still own a third of the company, and everyone who stays works for them too.",
        ],
        list: [
          "Leaves after 11 months: keeps 0% of their share",
          "Leaves after 1 year: keeps 25%",
          "Leaves after 2 years: keeps 50%",
          "Stays 4 years: keeps 100%",
        ],
      },
      {
        heading: "Before you have a company",
        paragraphs: [
          "There are no shares to split until a company exists. Write one page now: what you're making, who owns which part, the hours, the split you intend, how it is earned, who owns the work, and what happens if someone leaves. It isn't a full contract, but it shows you where you disagree while that is still cheap to fix.",
        ],
      },
      {
        heading: "Once you have a company",
        paragraphs: [
          "In India, founders usually hold their shares from the start, and the vesting terms give the company the right to buy back what hasn't been earned. The Indian law and tax firm Treelife advises putting that right in the company's articles of association as well as in the founders' or shareholders' agreement, because an agreement alone may not be enforceable against the shares.",
          "Ask the lawyer about one more clause: assigning the code, designs and inventions to the company. Until that is signed, the company may not own what you built. If you made it in a college lab, check who owns it first.",
        ],
      },
    ],
    sources: [
      { label: "Treelife: Co-founder equity structure in India", href: "https://treelife.in/legal/co-founder-equity-structure-in-india/" },
      { label: "EquityList: Co-founder equity split in India", href: "https://www.equitylist.co/blog-post/co-founder-equity-split-india" },
      { label: "eChai Ventures: How should co-founders split equity fairly?", href: "https://echai.ventures/startingup/equity-splits/how-should-co-founders-split-equity-fairly" },
    ],
    relatedLinks: [
      { label: "Who owns your college project?", href: "/insights/who-owns-your-college-project-india" },
      { label: "Find teammates for your project", href: "/insights/find-teammates-for-college-project-or-startup" },
    ],
  },
  {
    slug: "who-owns-your-college-project-india",
    title: "Who owns your college project in India: you or the college?",
    description:
      "What the national startup policy says about student projects, why your college's own rule decides, and what to get in writing before you build a startup on it.",
    category: "Equity and agreements",
    readingTime: "5 min read",
    publishedAt: "2026-12-28",
    updatedAt: "2026-12-28",
    authorName: "AlloySphere",
    authorRole: "Guides for student builders",
    keywords: [
      "who owns college project India",
      "student project intellectual property",
      "patent college project India",
      "NOC from college for startup",
    ],
    sections: [
      {
        heading: "The short answer",
        paragraphs: [
          "It depends on how you made it and on your college's policy. The government's 2019 National Innovation and Startup Policy says work made as part of the course, or with substantial use of college money or labs, should be owned jointly by the inventors and the college. Work made outside the course and without college facilities should belong to the inventors. Your college's own rule is what applies to you, so ask for it in writing. This is general information, not legal advice.",
        ],
      },
      {
        heading: "What the national policy says",
        paragraphs: ["The policy guides colleges. It isn't a law that overrides what your college has adopted. Its main points for students are these."],
        list: [
          "Made with substantial use of the institute's facilities or funds, or as part of the curriculum: jointly owned by the inventors and the institute.",
          "Made without institute facilities and not as part of the curriculum: owned entirely by the inventors, in proportion to what each contributed.",
          "Students may be allowed to work on a startup in place of a mini project, major project, seminar or summer training.",
          "Colleges should allow a semester or year break to work on a startup.",
        ],
      },
      {
        heading: "Find your college's rule",
        paragraphs: [
          "Search your college website for “IPR policy”, “startup policy” or “NISP”. If nothing comes up, write to the innovation cell, the incubation centre or the dean of research. Policies differ a lot from one college to another.",
        ],
        copy: "Hello. We are [names, year, department]. We built [project] as [final-year project / a personal project], using [list any labs, funds or guidance]. We'd like to develop it into a startup. Could you share the college's IP and startup policy, and tell us in writing who owns this work and what permission we need?",
      },
      {
        heading: "Don't show an invention before you ask about a patent",
        paragraphs: [
          "Patents need something new. According to the patent firm Intepat, India has no general grace period, so a seminar, a public code repository or a published paper before you file can count against you. The exceptions are narrow. If your project has a new mechanism or process that could be patented, talk to a patent professional before the project expo, not after.",
          "Most student apps don't depend on a patent. For those, this step can be skipped.",
        ],
      },
      {
        heading: "Why the letter matters later",
        paragraphs: [
          "Grants, incubators and investors ask who owns the work. The NIDHI PRAYAS prototype grant, for example, asks full-time students for a no-objection certificate from their institution that lets them work on the project and confirms the IP will belong to the innovator or the startup. It's easier to get that letter while your guide still remembers you.",
        ],
      },
    ],
    sources: [
      { label: "National Innovation and Startup Policy 2019 (copy hosted by MIT-ADT University, PDF)", href: "https://mituniversity.ac.in/assets_web/pdf/research/NISP%20Policy%202019.pdf" },
      { label: "Intepat: Can you patent your college project in India?", href: "https://www.intepat.com/blog/patent-your-college-project" },
      { label: "NIDHI PRAYAS 2.0 guidelines, March 2026 (PDF)", href: "https://nidhi-prayas.org/documents/dst-nidhi-prayas-2.0-program-guidelines-2026.pdf" },
    ],
    relatedLinks: [
      { label: "Prototype grants for students in India", href: "/insights/prototype-grants-students-india" },
      { label: "Split equity between student co-founders", href: "/insights/split-equity-student-cofounders-india" },
    ],
  },
  {
    slug: "hackathon-project-to-startup",
    title: "How to turn a hackathon project into a startup in 30 days",
    description:
      "A day-by-day plan that fits around classes: cut the demo down, watch three people use it, fix what stops them, then ask ten people to use it for real.",
    category: "First users",
    readingTime: "5 min read",
    publishedAt: "2026-12-28",
    updatedAt: "2026-12-28",
    authorName: "AlloySphere",
    authorRole: "Guides for student builders",
    keywords: [
      "hackathon project to startup",
      "what to do after a hackathon",
      "Smart India Hackathon project startup",
      "student startup first users",
    ],
    sections: [
      {
        heading: "The short answer",
        paragraphs: [
          "Don't register a company, design a logo or write a pitch deck yet. Spend 30 days finding out whether anyone will use the thing twice. Ten people using it for real is the target. If three come back without a reminder, keep going.",
        ],
      },
      {
        heading: "Day 0: find out who is still in",
        paragraphs: [
          "A hackathon team is formed for a weekend. Ask each person alone how many hours a week they have until the end of next month. Thank the ones who say none, and agree in writing that the others can continue with the work. Then check the hackathon's rules on who owns the entry.",
        ],
      },
      {
        heading: "Days 1 to 5: remove",
        paragraphs: [
          "The demo has parts that only worked on stage. Hide them. Keep the one thing it does well and make sure a stranger can open it without you in the room.",
        ],
      },
      {
        heading: "Days 6 to 12: watch three people",
        paragraphs: [
          "Choose three people who have the problem and aren't your friends. Sit beside them. Give them one task and don't explain. Write down where they stop, what they say, and what they use today instead.",
        ],
      },
      {
        heading: "Days 13 to 20: fix, and notice the gap",
        paragraphs: [
          "Fix the three problems you saw most. If there is one that nobody on the team can fix, you have found your next teammate. Write that job down with the hours, an end date and the pay, or say it's unpaid.",
        ],
      },
      {
        heading: "Days 21 to 30: ask ten people to use it for real",
        paragraphs: [
          "“What do you think of it?” gets you compliments. “Can you use this on Monday?” gets you the truth. Keep a simple count.",
        ],
        list: [
          "How many said yes?",
          "How many used it?",
          "How many came back without a reminder?",
          "What did the ones who stopped use instead?",
        ],
      },
      {
        heading: "On day 30, choose one of three",
        paragraphs: [
          "If people came back, set the next 30 days and talk about the team properly, including shares. If they liked it but didn't return, change what it does or who it's for and run the month again. If nobody cared, write down what you learned and keep the team. That is a good result for one month.",
          "Post a short update each week as you go: what changed, what you learned, what you need next. It becomes the record that future teammates, incubators and investors can check.",
        ],
      },
    ],
    relatedLinks: [
      { label: "Make a page for your project", href: "/role-selection" },
      { label: "Find teammates for your project", href: "/insights/find-teammates-for-college-project-or-startup" },
    ],
  },
  {
    slug: "prototype-grants-students-india",
    title: "Prototype grants for students in India: what's open and who fits",
    description:
      "NIDHI PRAYAS 2.0, NIDHI EIR, BIRAC BIG and the Startup India Seed Fund compared for students, with amounts, who qualifies and what to prepare first.",
    category: "Funding",
    readingTime: "6 min read",
    publishedAt: "2026-12-28",
    updatedAt: "2026-12-28",
    authorName: "AlloySphere",
    authorRole: "Guides for student builders",
    keywords: [
      "startup funding for students in India",
      "NIDHI PRAYAS 2.0 students",
      "prototype grant India",
      "Startup India Seed Fund status",
    ],
    sections: [
      {
        heading: "The short answer",
        paragraphs: [
          "If you're building hardware, look at NIDHI PRAYAS first: up to ₹20 lakh through a PRAYAS Centre, and individual students can apply. If you're building only software, PRAYAS won't fit. The Startup India Seed Fund stopped taking new applications on 31 May 2026. We checked these facts on 26 December 2026. Rules change, so read the official page before you apply. AlloySphere isn't connected to any of these schemes.",
        ],
      },
      {
        heading: "NIDHI PRAYAS 2.0: hardware prototypes",
        paragraphs: [
          "This government grant helps you turn an idea into a working prototype over about 15 months. Level 1 centres give up to ₹20 lakh. Advanced centres can give up to ₹40 lakh in total.",
        ],
        list: [
          "You must be at least 18 and an Indian citizen.",
          "You must own the idea or have the right to use it.",
          "Full-time students need a no-objection certificate from their institution.",
          "Software-only, app-only, e-commerce and service projects don't qualify. Software that is part of a hardware product can.",
          "Products that are already past the first working version don't qualify.",
        ],
      },
      {
        heading: "NIDHI Entrepreneur in Residence: a monthly allowance",
        paragraphs: [
          "The government's June 2026 schemes playbook lists ₹10,000 to ₹30,000 a month for up to 12 months, for graduate students and individual innovators who have a technology idea and haven't formed a company yet. You apply through a host incubator. PRAYAS won't support you for the same idea if you take this one, so choose.",
        ],
      },
      {
        heading: "BIRAC Biotechnology Ignition Grant: biotech only",
        paragraphs: [
          "Up to ₹50 lakh over up to 18 months for a biotech proof of concept. The same playbook says calls usually open around 1 January and 1 July and stay open for 30 to 45 days. Applicants need to be linked to an incubator.",
        ],
      },
      {
        heading: "Startup India Seed Fund: closed to new applications",
        paragraphs: [
          "Many websites still tell students to apply. The last date for startups was 31 May 2026, and we found no new call as of 26 December 2026. It also needed a registered company recognised by DPIIT, so it never fitted a student project without one.",
        ],
      },
      {
        heading: "Do these four things this month",
        paragraphs: ["They help with every scheme, and with incubators too."],
        list: [
          "Ask your college in writing who owns the work, and request the no-objection letter.",
          "Record the prototype working, in one minute, with no music.",
          "Write a one-page budget: parts, testing, fabrication, travel.",
          "Call the nearest PRAYAS Centre or incubator and ask when it next reviews applications.",
        ],
      },
      {
        heading: "A grant is slow money",
        paragraphs: [
          "Nobody can promise you one, and decisions take time. Keep building and testing with what you have while you wait. Never pay an agent who guarantees a grant.",
        ],
      },
    ],
    sources: [
      { label: "NIDHI PRAYAS: information for innovators", href: "https://nidhi-prayas.org/innovators/" },
      { label: "NIDHI PRAYAS 2.0 guidelines, March 2026 (PDF)", href: "https://nidhi-prayas.org/documents/dst-nidhi-prayas-2.0-program-guidelines-2026.pdf" },
      { label: "Startup India: Startup Schemes Playbook, June 2026 (PDF)", href: "https://www.startupindia.gov.in/content/dam/startupindia/homebanners/Startup-Schemes-Playbook-June-2026.pdf" },
      { label: "Startup Grants India: status of the Seed Fund Scheme (October 2026)", href: "https://www.startupgrantsindia.com/blog/startup-india-seed-fund-scheme-how-to-apply" },
    ],
    relatedLinks: [
      { label: "Who owns your college project?", href: "/insights/who-owns-your-college-project-india" },
      { label: "From hackathon project to startup", href: "/insights/hackathon-project-to-startup" },
    ],
  },
  {
    slug: "how-early-stage-startups-build-execution-first-teams",
    title: "How Early-Stage Startups Build Execution-First Founding Teams",
    description:
      "A practical framework for early-stage founders to define roles, align equity and milestones, and recruit high-ownership builders without agency overhead.",
    category: "Team Building",
    readingTime: "6 min read",
    publishedAt: "2026-10-12",
    updatedAt: "2026-11-18",
    authorName: "AlloySphere Editorial Team",
    authorRole: "Startup Operations Research",
    keywords: [
      "founding team recruitment",
      "early stage startup hiring",
      "startup talent matching",
      "equity compensation",
    ],
    sections: [
      {
        heading: "Start With Concrete Milestones Instead of Generic Job Titles",
        paragraphs: [
          "Early-stage startups rarely fail because they lacked an abstract title on an org chart. They stall when the first three to five builders do not share clarity on the next 90 days of shipping milestones.",
          "Before publishing an opportunity, define the exact product surface, engineering bottleneck, or customer workflow the incoming builder will own. Clear scope attracts builders who want real ownership and filters out mismatched applicants early.",
        ],
      },
      {
        heading: "Evaluate Proof of Execution Over Polished Resumes",
        paragraphs: [
          "Traditional resumes emphasize years at large organizations, which correlates poorly with 0-to-1 adaptability. Founders consistently get stronger signal by reviewing shipped products, technical writing, open-source contributions, and structured problem-solving.",
          "On AlloySphere, public startup pages link directly to active roles and startup journeys so candidates understand the stage, team size, and operational context before applying.",
        ],
      },
      {
        heading: "Pair Transparent Equity Ranges With Clear Cadence",
        paragraphs: [
          "Ambiguity around commitment type—full-time, part-time, contract, or co-founder—creates unnecessary drop-off during interviews. Publishing realistic equity ranges and commitment expectations upfront speeds up alignment and builds trust from day one.",
        ],
      },
    ],
    relatedLinks: [
      { label: "Explore Open Startup Opportunities", href: "/opportunities" },
      { label: "Discover Active Startups", href: "/discover" },
    ],
  },
  {
    slug: "transparent-milestone-tracking-for-seed-investors",
    title: "Why progress updates matter more than pitch decks at pre-seed",
    description:
      "How transparent startup journeys, product updates, and verifiable shipping velocity help early-stage founders earn conviction from seed investors.",
    category: "Fundraising & Strategy",
    readingTime: "5 min read",
    publishedAt: "2026-10-28",
    updatedAt: "2026-11-20",
    authorName: "AlloySphere Editorial Team",
    authorRole: "Ecosystem Insights",
    keywords: [
      "pre-seed fundraising",
      "startup milestone tracking",
      "investor readiness",
      "startup journey",
    ],
    sections: [
      {
        heading: "Pitch Decks Capture a Snapshot; Journeys Show Trajectory",
        paragraphs: [
          "A static slide deck tells an investor what a team believes today. A chronological log of product launches, roadmap milestones, and team growth demonstrates how fast a founding team learns and executes over time.",
          "Founders who document meaningful progress publicly build compounding credibility long before they open a formal fundraising round.",
        ],
      },
      {
        heading: "Keeping Sensitive Data Rooms Separate From Public Discovery",
        paragraphs: [
          "Transparency does not mean exposing confidential cap tables, private investor discussions, or internal documents. High-trust platforms separate public discovery profiles—name, industry, stage, mission, and public updates—from permissioned workspace data rooms.",
          "This dual model lets startups stay discoverable to talent and aligned partners while preserving strict access controls over private operational records.",
        ],
      },
    ],
    relatedLinks: [
      { label: "Browse Public Startups", href: "/discover" },
      { label: "About AlloySphere Architecture", href: "/about" },
    ],
  },
  {
    slug: "evaluating-startup-roles-as-an-early-builder",
    title: "Evaluating Early-Stage Startup Opportunities: A Checklist for Builders",
    description:
      "Key questions engineers, designers, and operators should ask when assessing startup stage, product traction, equity structure, and founder alignment.",
    category: "Career & Talent",
    readingTime: "5 min read",
    publishedAt: "2026-11-05",
    updatedAt: "2026-11-24",
    authorName: "AlloySphere Editorial Team",
    authorRole: "Talent & Builder Network",
    keywords: [
      "startup career guide",
      "evaluating startup equity",
      "joining early stage startup",
      "startup opportunities",
    ],
    sections: [
      {
        heading: "Understand Stage Risk and Operational Maturity",
        paragraphs: [
          "Joining an idea-stage venture is fundamentally different from joining a Series A team. At the idea or MVP stage, your daily work shapes product-market fit directly; at growth stages, systems and repeatability become the primary challenge.",
          "Reviewing a startup's public profile and recent journey updates gives you grounded context on where the company sits today.",
        ],
      },
      {
        heading: "Assess Skill Fit and Cross-Functional Ownership",
        paragraphs: [
          "Look closely at required skills alongside team size. Smaller teams reward T-shaped builders who combine deep craft in one domain—such as full-stack engineering or product design—with willingness to collaborate across user research and launches.",
        ],
      },
    ],
    relatedLinks: [
      { label: "See open roles", href: "/opportunities" },
      { label: "Contact us", href: "/contact" },
    ],
  },
];

export function getInsightBySlug(slug: string): InsightArticle | undefined {
  return INSIGHT_ARTICLES.find((article) => article.slug === slug);
}
