import { z } from "zod";

const handleRegex = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

const optionalHandle = z
  .string()
  .trim()
  .refine((val) => val === "" || handleRegex.test(val), {
    message: "Only letters, numbers, dots, underscores, and hyphens are allowed.",
  });

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password cannot exceed 128 characters."),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const onboardingAcademicSchema = z.object({
  college: z.string().trim().min(2, "Enter your college or university name.").max(200),
  branch: z.string().trim().min(2, "Enter your branch or major.").max(120),
  graduation_year: z
    .number({ error: "Enter a valid graduation year." })
    .int()
    .min(2020, "Enter a valid graduation year.")
    .max(2035, "Enter a valid graduation year."),
  target_tier: z.enum(["tier1_product", "mid_tier", "services"]),
});

export type OnboardingAcademicValues = z.infer<typeof onboardingAcademicSchema>;

export const onboardingHandlesSchema = z.object({
  leetcode: optionalHandle,
  codeforces: optionalHandle,
  codechef: optionalHandle,
  hackerrank: optionalHandle,
  github: optionalHandle,
});

export type OnboardingHandlesValues = z.infer<typeof onboardingHandlesSchema>;
