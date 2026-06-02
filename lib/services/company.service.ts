import { prisma } from "@/lib/prisma";

export async function getCompanyBySlug(slug: string) {
  return prisma.company.findUnique({
    where: { slug },
    include: {
      salaries: {
        orderBy: {
          totalCompensation: "desc",
        },
      },
    },
  });
}