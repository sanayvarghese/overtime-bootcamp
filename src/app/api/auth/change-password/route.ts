import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { changeCurrentPassword, getSessionContext } from "@/server/auth-service";
import { getDefaultRouteForRole } from "@/lib/types";

const schema = z.object({
  newPassword: z.string().min(8, "Password must be at least 8 characters."),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ||
            "Password must be at least 8 characters.",
        },
        { status: 400 }
      );
    }

    const result = await changeCurrentPassword(parsed.data.newPassword);
    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }

    const session = await getSessionContext();
    const redirectTo = session
      ? getDefaultRouteForRole(session.role)
      : "/login";

    return NextResponse.json({ ok: true, redirectTo });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Failed to update password." },
      { status: 500 }
    );
  }
}
