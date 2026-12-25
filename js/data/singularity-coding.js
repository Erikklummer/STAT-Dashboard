/*
 * "OpenAI ECI v1.3.1 over time", supplied with the dashboard update.
 * The two gains are printed in the figure. The selected blue dots below
 * are approximate readings, independent of the coding examples.
 */
window.Dash = window.Dash || {};
Dash.SINGULARITY_CODING = {
  gains: [9.4, 22.3],
  // Horizontal position in months since Dec 2024, OECI score, model.
  models: [
    [0.5, 145.3, "OpenAI o1"],
    [4.2, 149.8, "OpenAI o3"],
    [7.75, 152.7, "GPT-5"],
    [11.8, 154.7, "GPT-5.2"],
    [16.2, 160.2, "GPT-5.5"],
    [20.6, 170.0, "GPT-6 Astra"],
    [22.7, 171.7, "GPT-6.2 Astra"],
    [23.7, 176.9, "GPT-Ada"],
    [24, 174.7, "GPT-6.3 Astra"],
  ],
  // A pair per quarter. Dates refer to documentation or project snapshots,
  // not when a task first became possible or when a model was released.
  examples: [
    [
      {
        date: "Mar 2025", title: "Describe a bug in your own words",
        text: "You could tell Aider what went wrong, ask it to change the code and add a check to catch the same mistake next time.",
        source: "Aider guide", url: "https://github.com/Aider-AI/aider/blob/10d599f26a9b844d8982570838454f1c07a7e017/README.md",
      },
      {
        date: "Feb 2026", title: "Build a tool that translates code",
        text: "Claude wrote a compiler, a program that turns code into instructions a computer can run. A person supplied tests, and the team warned that the result still needed checking.",
        source: "Anthropic project", url: "https://github.com/anthropics/claudes-c-compiler",
      },
    ],
    [
      {
        date: "Apr 2025", title: "Make a small app from a request",
        text: "OpenAI showed how to ask Codex for a to-do list. It could create the files, install what the app needed and run it so you could try it.",
        source: "Codex guide", url: "https://github.com/openai/codex/blob/24e86da575fd3c975f23f4c17b6c7fd0c1c62c52/README.md#quickstart",
      },
      {
        date: "May 2026", title: "Repair broken examples and try again",
        text: "In an OpenAI demonstration, Codex ran outdated code examples, read the errors and tried fixes. If a check still failed, it used that result to decide what to change next.",
        source: "OpenAI example", url: "https://github.com/openai/openai-cookbook/blob/98a492bdea11f86b40bdb81aeafac7e4fbcb917e/examples/codex/Build_iterative_repair_loops_with_Codex.ipynb",
      },
    ],
    [
      {
        date: "Aug 2025", title: "Match an existing website",
        text: "OpenAI gave GPT-5 an image of a dashboard and asked for a sign-in page in the same style. The image showed the model which colors and layout to use.",
        source: "GPT-5 example", url: "https://github.com/openai/openai-cookbook/blob/0775befedd87d9659d708f30f6adc5a99ae6cd0b/examples/gpt-5/gpt-5_frontend.ipynb",
      },
      {
        date: "Aug 2026", title: "Carry a plan across several work sessions",
        text: "OpenAI revisited the to-do app. This time Codex could follow a written plan, record completed steps and pick up the next feature with a checklist for testing it.",
        source: "Codex project guide", url: "https://github.com/openai/openai-cookbook/blob/41fc688c711955530e8dcc832c22d97a5da6d679/examples/codex/iterating-development-workflows-with-codex.md",
      },
    ],
    [
      {
        date: "Nov 2025", title: "Get a second opinion before publishing",
        text: "Codex could read the changes you had just made and point out possible mistakes. You decided which suggestions to use.",
        source: "Codex review guide", url: "https://github.com/openai/codex/blob/8ddae8cde36443716e7db1e8fa57ef2b5e77882f/docs/slash_commands.md",
      },
      {
        date: "Dec 2026", title: "Explore housing prices in 3D",
        text: "Claude helped build this dashboard’s interactive housing chart. You can turn the landscape, pick a purchase year and follow a family’s gains in the charts below.",
        source: "Dashboard change", url: "https://github.com/Erikklummer/STAT-Dashboard/pull/146",
        demo: "#topic=housing-appreciation",
      },
    ],
  ],
};
