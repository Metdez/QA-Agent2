/**
 * Provisions a new organization: creates it in Clerk, inserts it into the DB,
 * and seeds the default RBS categories.
 *
 * Usage:
 *   npx tsx --env-file=.env.prd-<region> scripts/create-org.ts --name <name> --region <us|ca|eu>
 *
 * Examples:
 *   npx tsx --env-file=.env.prd-us scripts/create-org.ts --name "Acme Corp" --region us
 *
 * The env file must contain DATABASE_URL, DATABASE_CONNECTOR, and CLERK_SECRET_KEY.
 * After running, add the org's users via the Clerk dashboard.
 */
import "dotenv/config";

import { createClerkClient } from "@clerk/backend";
import { db, organization } from "@/db";
import { config } from "@/lib/config";

const VALID_REGIONS = ["us", "ca", "eu"] as const;
type Region = (typeof VALID_REGIONS)[number];

async function main() {
  const args = Object.fromEntries(
    process.argv
      .slice(2)
      .flatMap((arg, i, arr) =>
        arg.startsWith("--") ? [[arg.slice(2), arr[i + 1]]] : [],
      ),
  );

  const name = args["name"];
  const region = (args["region"]?.toLowerCase() ?? "us") as Region;

  if (!name || !VALID_REGIONS.includes(region)) {
    console.error(
      "Usage: npx tsx --env-file=.env.prd-<region> scripts/create-org.ts --name <name> [--region <us|ca|eu>]",
    );
    console.error("\nExample:");
    console.error(
      '  npx tsx --env-file=.env.prd-us scripts/create-org.ts --name "Acme Corp"',
    );
    process.exit(1);
  }
  const clerk = createClerkClient({ secretKey: config.CLERK_SECRET_KEY });

  console.log(`Creating Clerk org "${name}" (region: ${region})...`);
  const clerkOrg = await clerk.organizations.createOrganization({
    name,
    privateMetadata: { region },
  });
  console.log(`Clerk org created: ${clerkOrg.id}`);

  const [created] = await db
    .insert(organization)
    .values({ clerkId: clerkOrg.id, name })
    .returning({ id: organization.id });

  console.log(`DB org created: ${created.id}`);

  console.log("\nDone.");
  console.log(`Clerk ID: ${clerkOrg.id}`);
  console.log(`Org ID:   ${created.id}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
