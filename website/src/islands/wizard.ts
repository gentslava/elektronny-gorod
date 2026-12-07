// Один вопрос за раз; вопросы и план берём из единого движка data/wizard.
import {
  QUESTIONS,
  buildPlan,
  isComplete,
  progressQuestions,
  visibleQuestions,
  type WizardAnswers,
} from "../data/wizard";
import { track } from "../lib/track";

export function initWizard(): void {
  const qRoot = document.getElementById("wiz-questions");
  const planRoot = document.getElementById("wiz-plan");
  if (!qRoot || !planRoot) return;
  qRoot.classList.add("quiz");
  qRoot.setAttribute("aria-live", "polite");
  planRoot.setAttribute("aria-live", "polite");

  const answers: WizardAnswers = {};
  let current = 0;
  let started = false;

  const backButton = (label: string, action: () => void): HTMLButtonElement => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "back";
    button.textContent = label;
    button.addEventListener("click", action);
    return button;
  };

  const render = (focus = false): void => {
    const questions = visibleQuestions(answers);
    const complete = current >= questions.length && isComplete(answers);
    qRoot.hidden = complete;
    planRoot.hidden = !complete;
    qRoot.replaceChildren();
    planRoot.replaceChildren();
    if (complete) {
      renderPlan();
      if (focus) planRoot.querySelector<HTMLElement>("h3")?.focus();
      return;
    }
    current = Math.min(current, questions.length - 1);
    const question = questions[current];
    if (!question) return;

    const top = document.createElement("div");
    top.className = "quiz-top";
    const route = progressQuestions(answers);
    const counter = document.createElement("span");
    counter.textContent = `Вопрос ${current + 1} из ${route.length}`;
    const dots = document.createElement("div");
    dots.className = "dots";
    dots.setAttribute("aria-hidden", "true");
    route.forEach((_, index) => {
      const dot = document.createElement("i");
      dot.classList.toggle("on", index <= current);
      dots.appendChild(dot);
    });
    top.append(counter, dots);
    const title = document.createElement("h3");
    title.className = "quiz-q";
    title.id = "wizard-question";
    title.tabIndex = -1;
    title.textContent = question.title;
    const choices = document.createElement("div");
    choices.className = "quiz-b";
    choices.setAttribute("role", "group");
    choices.setAttribute("aria-labelledby", title.id);

    for (const option of question.options) {
      const button = document.createElement("button");
      button.type = "button";
      if (option.value === "yes") button.className = "yes";
      button.textContent = option.label;
      button.setAttribute("aria-pressed", String(answers[question.id] === option.value));
      button.addEventListener("click", () => {
        if (!started) {
          track("wizard_start");
          started = true;
        }
        (answers as Record<string, string>)[question.id] = option.value;
        // Возврат к прошлому вопросу может выключить условную ветку.
        const visible = new Set(visibleQuestions(answers).map((q) => q.id));
        for (const q of QUESTIONS) if (!visible.has(q.id)) delete answers[q.id];
        current += 1;
        if (current >= visibleQuestions(answers).length && isComplete(answers)) {
          track("wizard_complete");
        }
        render(true);
      });
      choices.appendChild(button);
    }
    qRoot.append(top, title);
    if (question.hint) {
      const hint = document.createElement("p");
      hint.className = "quiz-hint";
      hint.textContent = question.hint;
      qRoot.appendChild(hint);
    }
    qRoot.appendChild(choices);
    if (current > 0) {
      qRoot.appendChild(backButton("← Назад", () => {
        current -= 1;
        render(true);
      }));
    }
    if (focus) title.focus();
  };

  const renderPlan = (): void => {
    const plan = buildPlan(answers);
    const heading = document.createElement("h3");
    heading.textContent = "Что сделать";
    heading.tabIndex = -1;
    const ol = document.createElement("ol");
    ol.className = "plan-steps";
    for (const step of plan.steps) {
      const li = document.createElement("li");
      const body = document.createElement("div");
      const title = document.createElement("b");
      title.textContent = step.title;
      const detail = document.createElement("p");
      detail.textContent = step.detail;
      body.append(title, detail);
      if (step.optional) {
        const optional = document.createElement("span");
        optional.className = "opt";
        optional.textContent = " · по желанию";
        title.appendChild(optional);
      }
      if (step.link) {
        const link = document.createElement("a");
        link.href = step.link.href;
        link.textContent = `${step.link.label} →`;
        if (step.link.href.startsWith("http")) link.rel = "noopener";
        if (step.link.track) link.dataset.track = step.link.track;
        body.appendChild(link);
      }
      li.appendChild(body);
      ol.appendChild(li);
    }
    planRoot.append(heading, ol);
    const extra = document.createElement("details");
    extra.className = "plan-extra row";
    const summary = document.createElement("summary");
    summary.textContent = "Что станет доступно и что можно пропустить";
    const body = document.createElement("div");
    body.className = "body";
    for (const [title, lines] of [
      ["Станет доступно", plan.unlocks],
      ["Можно пропустить", plan.skipped],
      ["Ещё полезно знать", plan.notes],
    ] as const) {
      if (!lines.length) continue;
      const h = document.createElement("h4");
      h.textContent = title;
      const ul = document.createElement("ul");
      for (const line of lines) {
        const li = document.createElement("li");
        li.textContent = line;
        ul.appendChild(li);
      }
      body.append(h, ul);
    }
    extra.append(summary, body);
    planRoot.append(
      extra,
      backButton("← Назад", () => {
        current = visibleQuestions(answers).length - 1;
        render(true);
      }),
      backButton("Пройти заново", () => {
        for (const question of QUESTIONS) delete answers[question.id];
        current = 0;
        started = false;
        render(true);
      }),
    );
  };

  render();
}
