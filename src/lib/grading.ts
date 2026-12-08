import "server-only";

export type GradingQuestion = {
  id: string;
  order_no: number;
  type: "choice" | "essay";
  options: string[] | null;
  points: number;
};

type StudentAnswer = { questionId: string; response: string };

function isOptionNumber(question: GradingQuestion, value: string | undefined) {
  return (question.options ?? []).some((_, index) => String(index + 1) === value);
}

// 답이 이 과제의 문항과 하나씩 맞는지 확인한다. 문제가 있으면 안내 문구를 돌려준다.
export function findAnswerProblem(
  questions: GradingQuestion[],
  answers: StudentAnswer[],
): string | null {
  const responses = new Map(answers.map((a) => [a.questionId, a.response]));
  const ids = new Set(questions.map((q) => q.id));
  if (responses.size !== answers.length || answers.some((a) => !ids.has(a.questionId))) {
    return "이 과제의 문항이 아닌 답이 있어요. 화면을 새로 고쳐 주세요.";
  }
  for (const question of questions) {
    const response = responses.get(question.id);
    if (response === undefined) return `${question.order_no}번 문항에 답을 해 주세요.`;
    if (question.type === "choice" && !isOptionNumber(question, response)) {
      return `${question.order_no}번 문항의 보기를 다시 골라 주세요.`;
    }
  }
  return null;
}

// 객관식을 채점한다. 정답이 없는 객관식이 있으면 0점으로 처리하지 않고 null을 돌려준다.
// findAnswerProblem으로 확인한 답만 넣는다.
export function gradeAnswers(
  questions: GradingQuestion[],
  answers: StudentAnswer[],
  answerKeys: Map<string, string>,
) {
  const responses = new Map(answers.map((a) => [a.questionId, a.response]));
  const rows = [];
  let autoScore = 0;

  for (const question of questions) {
    const response = responses.get(question.id) ?? "";
    if (question.type === "essay") {
      rows.push({ question_id: question.id, response, is_correct: null, score: null });
      continue;
    }
    const key = answerKeys.get(question.id);
    if (!isOptionNumber(question, key)) return null;
    const isCorrect = response === key;
    const score = isCorrect ? question.points : 0;
    autoScore += score;
    rows.push({ question_id: question.id, response, is_correct: isCorrect, score });
  }

  return { autoScore, rows, hasEssay: questions.some((q) => q.type === "essay") };
}
