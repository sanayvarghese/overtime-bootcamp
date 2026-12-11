import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { loginStaff, loginWithPassport } from "@/server/auth-service";

const participantSchema = z.object({
  mode: z.literal("participant"),
  passportNumber: z.string().min(1),
  password: z.string().min(1),
});

const staffSchema = z.object({
  mode: z.literal("staff"),
  email: z.string().email(),
  password: z.string().min(1),
});

const loginSchema = z.discriminatedUnion("mode", [
  participantSchema,
  staffSchema,
]);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Please provide valid login credentials." },
        { status: 400 }
      );
    }

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

    if (parsed.data.mode === "participant") {
      const result = await loginWithPassport(
        parsed.data.passportNumber,
        parsed.data.password,
        ip
      );
      return NextResponse.json(result, { status: result.ok ? 200 : 401 });
    }

    const result = await loginStaff(
      parsed.data.email,
      parsed.data.password,
      ip
    );
    return NextResponse.json(result, { status: result.ok ? 200 : 401 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unexpected error during login." },
      { status: 500 }
    );
  }
}
