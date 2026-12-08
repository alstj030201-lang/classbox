import { z } from "zod";

const password = z
  .string("비밀번호를 써 주세요.")
  .min(1, "비밀번호를 써 주세요.")
  .max(200, "비밀번호가 너무 길어요.");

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
  // schema.sql의 classes.code 규칙과 같다.
  classCode: z
    .string("반 코드를 써 주세요.")
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]{4,12}$/, "반 코드는 영어와 숫자 4~12글자예요."),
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
