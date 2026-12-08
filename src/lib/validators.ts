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
