import "dotenv/config";

import {
  deleteProject,
  getProjectSummary,
  type ProjectSummary,
} from "@/modules/project/remove";
import * as readline from "readline";

function displaySummary(summary: ProjectSummary): void {
  console.log("\n" + "=".repeat(70));
  console.log("PROJECT DELETION SUMMARY");
  console.log("=".repeat(70));
  console.log(`Project ID:          ${summary.projectId}`);
  console.log(`Project Name:        ${summary.projectName}`);
  console.log(`Organization:        ${summary.organizationName}`);
  console.log(`Created At:          ${summary.projectCreatedAt.toISOString()}`);
  console.log("\nDatabase Records:");
  console.log(
    `  Added Files:       ${summary.addedFilesCount.toLocaleString()}`,
  );
  console.log(
    `  Chat Sessions:     ${summary.chatSessionsCount.toLocaleString()}`,
  );
  console.log(
    `  Chat Messages:     ${summary.chatMessagesCount.toLocaleString()}`,
  );
  console.log(`  Events:            ${summary.eventsCount.toLocaleString()}`);
  console.log(
    `  Notifications:     ${summary.notificationsCount.toLocaleString()}`,
  );
  console.log("\nAutomation Jobs (Legacy):");
  console.log(
    `  Jobs in DynamoDB:  ${summary.automationJobsCount.toLocaleString()}`,
  );
  console.log("=".repeat(70));
}

async function askForConfirmation(): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(
      '\n⚠️  This action is IRREVERSIBLE. Type "DELETE" to confirm: ',
      (answer) => {
        rl.close();
        resolve(answer.trim() === "DELETE");
      },
    );
  });
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error("Usage: npm run tsx scripts/remove-project.ts <project-id>");
    console.error("\nExample:");
    console.error(
      "  npm run tsx scripts/remove-project.ts c3b10a45-7294-4ef9-a007-73c4df6deee6",
    );
    process.exit(1);
  }

  const projectId = args[0];

  console.log(`Fetching project information for ID: ${projectId}...`);

  try {
    const summary = await getProjectSummary(projectId);
    displaySummary(summary);

    const confirmed = await askForConfirmation();

    if (!confirmed) {
      console.log("\n❌ Deletion cancelled.");
      process.exit(0);
    }

    console.log("\n🗑️  Starting deletion process...");

    await deleteProject(projectId, (message) => {
      console.log(message);
    });

    console.log("\n✅ Project successfully deleted!");

    process.exit(0);
  } catch (error) {
    console.error("\n❌ Error:", error);
    process.exit(1);
  }
}

main();
