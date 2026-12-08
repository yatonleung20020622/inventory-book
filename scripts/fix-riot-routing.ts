import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../lib/generated/prisma/client";

const adapter = new PrismaMariaDb({
  host: process.env.DATABASE_HOST ?? "127.0.0.1",
  port: Number(process.env.DATABASE_PORT ?? 3306),
  user: process.env.DATABASE_USER ?? "root",
  password: process.env.DATABASE_PASSWORD ?? "",
  database: process.env.DATABASE_NAME ?? "inventory_book",
  connectionLimit: 2,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const result = await prisma.riotId.updateMany({
    where: {
      platformRegion: { in: ["tw2", "sg2", "vn2"] },
      routingRegion: "sea",
    },
    data: { routingRegion: "asia" },
  });
  console.log("reverted", result.count);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
