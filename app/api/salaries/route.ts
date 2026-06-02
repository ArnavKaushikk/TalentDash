import { NextResponse } from "next/server";

import {
  buildSalariesOrderBy,
  buildSalariesWhereClause,
  serializeSalaryRecord,
  validateSalariesQuery,
} from "@/lib/salary-ingest";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = validateSalariesQuery(url.searchParams);

  if (!parsed.success) {
    return NextResponse.json(parsed.response, { status: 400 });
  }

  const query = parsed.data;
  const where = buildSalariesWhereClause(query);
  const orderBy = buildSalariesOrderBy(query.sort);
  const skip = (query.page - 1) * query.limit;

  const [total, rows] = await Promise.all([
    prisma.salary.count({ where }),
    prisma.salary.findMany({
      where,
      orderBy,
      skip,
      take: query.limit,
      include: {
        company: true,
      },
    }),
  ]);

  const response = NextResponse.json(
    {
      data: rows.map(serializeSalaryRecord),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    },
    { status: 200 },
  );

  response.headers.set("Cache-Control", "s-maxage=300, stale-while-revalidate=3600");

  return response;
}
