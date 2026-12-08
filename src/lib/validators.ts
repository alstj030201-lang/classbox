import { z } from "zod";

const password = z
  .string("비밀번호를 써 주세요.")
  .min(1, "비밀번호를 써 주세요.")
  .max(200, "비밀번호가 너무 길어요.");

// schema.sql의 classes.code 규칙과 같다.
const classCode = z
  .string("반 코드를 써 주세요.")
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]{4,12}$/, "반 코드는 영어와 숫자 4~12글자예요.");

const teacherLoginSchema = z.object({
  type: z.literal("teacher"),
  email: z
    .string("이메일을 써 주세요.")
    .trim()
    .toLowerCase()
    .pipe(z.email("이메일 주소를 다시 확인해 주세요.")),
  password,
});

const studentLoginSchema = z.object({
  type: z.literal("student"),
  classCode,
  // "01"처럼 써도 1번으로 바꾼다.
  studentNo: z
    .string("번호를 써 주세요.")
    .trim()
    .regex(/^(0?[1-9]|[1-9][0-9])$/, "번호는 1부터 99까지 숫자로 써 주세요.")
    .transform(Number),
  password,
});

export const loginSchema = z.discriminatedUnion(
  "type",
  [teacherLoginSchema, studentLoginSchema],
  "선생님인지 학생인지 골라 주세요.",
);

// 주소에 들어 있는 id
export const idSchema = z.uuid();

export const createClassSchema = z.object(
  {
    name: z
      .string("반 이름을 써 주세요.")
      .trim()
      .min(1, "반 이름을 써 주세요.")
      .max(50, "반 이름은 50글자까지 쓸 수 있어요."),
    code: classCode,
  },
  "반 이름과 반 코드를 써 주세요.",
);

// 과제 수정: 제목, 설명, 마감일만 바꿀 수 있다.
export const updateAssignmentSchema = z.object(
  {
    title: z
      .string("제목을 써 주세요.")
      .trim()
      .min(1, "제목을 써 주세요.")
      .max(100, "제목은 100글자까지 쓸 수 있어요."),
    description: z
      .string("설명을 다시 확인해 주세요.")
      .trim()
      .max(2000, "설명은 2000글자까지 쓸 수 있어요."),
    dueAt: z.iso
      .datetime({ offset: true, error: "마감일을 다시 확인해 주세요." })
      // 너무 먼 날짜는 화면에서 읽지 못할 수 있어 막는다.
      .refine((value) => {
        const year = new Date(value).getUTCFullYear();
        return year >= 2000 && year <= 2100;
      }, "마감일을 다시 확인해 주세요.")
      .transform((value) => new Date(value).toISOString())
      .nullable(),
  },
  "과제 내용을 써 주세요.",
);

const questionBase = {
  prompt: z
    .string("질문을 써 주세요.")
    .trim()
    .min(1, "질문을 써 주세요.")
    .max(1000, "질문은 1000글자까지 쓸 수 있어요."),
  points: z
    .int("배점은 1부터 100까지 숫자로 써 주세요.")
    .min(1, "배점은 1부터 100까지 숫자로 써 주세요.")
    .max(100, "배점은 1부터 100까지 숫자로 써 주세요."),
};

const choiceQuestionSchema = z
  .object({
    type: z.literal("choice"),
    ...questionBase,
    options: z
      .array(
        z
          .string("보기를 모두 써 주세요.")
          .trim()
          .min(1, "보기를 모두 써 주세요.")
          .max(200, "보기는 200글자까지 쓸 수 있어요."),
        "보기를 써 주세요.",
      )
      .min(2, "보기는 2개보다 적으면 안 돼요.")
      .max(5, "보기는 5개까지 쓸 수 있어요."),
    // 정답 보기 번호 (1부터 시작)
    answer: z.int("정답을 골라 주세요.").min(1, "정답을 골라 주세요."),
  })
  .refine((q) => q.answer <= q.options.length, "정답을 골라 주세요.")
  .refine(
    (q) => new Set(q.options).size === q.options.length,
    "똑같은 보기가 있어요. 서로 다르게 써 주세요.",
  );

const essayQuestionSchema = z.object({
  type: z.literal("essay"),
  ...questionBase,
});

export const createAssignmentSchema = updateAssignmentSchema.extend({
  classId: z.uuid("반을 찾을 수 없어요."),
  questions: z
    .array(
      z.discriminatedUnion(
        "type",
        [choiceQuestionSchema, essayQuestionSchema],
        "문항 종류를 골라 주세요.",
      ),
      "문항을 만들어 주세요.",
    )
    .min(1, "문항을 1개 이상 만들어 주세요.")
    .max(30, "문항은 30개까지 만들 수 있어요."),
});

// DB(text)가 저장하지 못하는 글자가 없는지 확인한다.
function isStorable(value: string) {
  return !value.includes("\u0000") && value.isWellFormed();
}
const UNSTORABLE_MESSAGE = "쓸 수 없는 글자가 있어요. 지우고 다시 써 주세요.";

// 서술형 채점: 점수가 null이면 아직 채점하지 않은 것이다. 배점을 넘는지는 API에서 확인한다.
export const gradeSchema = z.object(
  {
    grades: z
      .array(
        z.object({
          questionId: z.uuid("문항을 다시 확인해 주세요."),
          score: z
            .int("점수는 0부터 숫자로 써 주세요.")
            .min(0, "점수는 0부터 숫자로 써 주세요.")
            .nullable(),
          feedback: z
            .string("피드백을 다시 확인해 주세요.")
            .trim()
            .max(1000, "피드백은 1000글자까지 쓸 수 있어요.")
            .refine(isStorable, UNSTORABLE_MESSAGE),
        }),
        "점수를 써 주세요.",
      )
      .max(100, "문항이 너무 많아요."),
  },
  "점수를 써 주세요.",
);

// 과제 제출: 문항 id와 답만 받는다. 점수나 정오를 보내도 버려진다.
export const submitSchema = z.object(
  {
    answers: z
      .array(
        z.object({
          questionId: z.uuid("문항을 다시 확인해 주세요."),
          // 객관식은 보기 번호("1"~"5"), 서술형은 글
          response: z
            .string("모든 문항에 답을 해 주세요.")
            .trim()
            .min(1, "모든 문항에 답을 해 주세요.")
            .max(3000, "글은 3000글자까지 쓸 수 있어요.")
            // 일부러 저장을 실패시키지 못하게 막는다.
            .refine(isStorable, UNSTORABLE_MESSAGE),
        }),
        "답을 써 주세요.",
      )
      .min(1, "답을 써 주세요.")
      .max(100, "답이 너무 많아요."),
  },
  "답을 써 주세요.",
);

export const MAX_STUDENTS_PER_REQUEST = 40;

const studentNumber = z
  .int("번호는 1부터 99까지 숫자로 써 주세요.")
  .min(1, "번호는 1부터 99까지 숫자로 써 주세요.")
  .max(99, "번호는 1부터 99까지 숫자로 써 주세요.");

export const createStudentsSchema = z
  .object(
    {
      startNo: studentNumber,
      endNo: studentNumber,
      password: z
        .string("처음 비밀번호를 써 주세요.")
        .min(6, "처음 비밀번호는 6글자보다 짧으면 안 돼요.")
        .max(72, "처음 비밀번호는 72글자까지 쓸 수 있어요."),
    },
    "번호와 처음 비밀번호를 써 주세요.",
  )
  .refine((v) => v.endNo >= v.startNo, "끝 번호는 시작 번호보다 작을 수 없어요.")
  .refine(
    (v) => v.endNo - v.startNo < MAX_STUDENTS_PER_REQUEST,
    `한 번에 ${MAX_STUDENTS_PER_REQUEST}명까지 만들 수 있어요.`,
  );
