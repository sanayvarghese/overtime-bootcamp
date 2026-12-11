import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { activateParticipantAccount } from "@/server/auth-service";

const activateSchema = z.object({
  passportNumber: z.string().min(1),
  verificationValue: z.string().min(1),
  newPassword: z.string().min(8, "Password must be at least 8 characters."),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = activateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ||
            "Please fill in all fields (password min 8 chars).",
        },
        { status: 400 }
      );
    }

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

    const result = await activateParticipantAccount(
      parsed.data.passportNumber,
      parsed.data.verificationValue,
      parsed.data.newPassword,
      ip
    );

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unexpected error during account activation." },
      { status: 500 }
    );
  }
}
