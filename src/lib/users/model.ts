import * as z from "zod";

export const PASSWORD_MIN_LENGTH = 10;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "E-mail je príliš dlhý.")
  .pipe(z.email("Zadajte platný e-mail."));

export const LoginSchema = z.object({
  email,
  password: z.string().min(1, "Zadajte heslo.").max(200),
});

export const RegisterSchema = z
  .object({
    name: z.string().trim().min(1, "Zadajte meno.").max(100, "Meno je príliš dlhé."),
    email,
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `Heslo musí mať aspoň ${PASSWORD_MIN_LENGTH} znakov.`)
      .max(200, "Heslo je príliš dlhé."),
    passwordConfirm: z.string(),
    code: z.string().trim().min(1, "Zadajte registračný kód.").max(200),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    message: "Heslá sa nezhodujú.",
    path: ["passwordConfirm"],
  });

export type LoginInput = z.infer<typeof LoginSchema>;
export type RegisterInput = z.infer<typeof RegisterSchema>;

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Skontrolujte zadané údaje.";
}
