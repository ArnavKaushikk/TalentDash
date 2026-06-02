import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;

    const s1 = searchParams.get("s1");
    const s2 = searchParams.get("s2");

    // Required params
    if (!s1 || !s2) {
      return NextResponse.json(
        {
          error: true,
          message: "Both s1 and s2 are required",
        },
        { status: 400 }
      );
    }

    // Same ID check
    if (s1 === s2) {
      return NextResponse.json(
        {
          error: true,
          message: "Salary IDs must be different",
        },
        { status: 400 }
      );
    }

    const [salary1, salary2] = await Promise.all([
      prisma.salary.findUnique({
        where: { id: s1 },
        include: {
          company: true,
        },
      }),

      prisma.salary.findUnique({
        where: { id: s2 },
        include: {
          company: true,
        },
      }),
    ]);

    // Not found
    if (!salary1 || !salary2) {
      return NextResponse.json(
        {
          error: true,
          message: "Salary record not found",
        },
        { status: 404 }
      );
    }

    const delta = {
      base_delta:
        Number(salary1.baseSalary) -
        Number(salary2.baseSalary),

      bonus_delta:
        Number(salary1.bonus) -
        Number(salary2.bonus),

      stock_delta:
        Number(salary1.stock) -
        Number(salary2.stock),

      tc_delta:
        Number(salary1.totalCompensation) -
        Number(salary2.totalCompensation),

      experience_delta:
        salary1.experienceYears -
        salary2.experienceYears,
    };

return NextResponse.json(
  JSON.parse(
    JSON.stringify(
      {
        salary_1: salary1,
        salary_2: salary2,
        delta,
      },
      (_, value) =>
        typeof value === "bigint"
          ? value.toString()
          : value
    )
  )
);

} catch (error) {
  console.error(error);

  return NextResponse.json(
    {
      error: true,
      message: "Internal server error",
    },
    { status: 500 }
  );
}
} 