const functions = require("@google-cloud/functions-framework");
const { GoogleAuth } = require("google-auth-library");

const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-billing"] });

/** Pure decision: disable only when spend reached the budget. */
function shouldDisable(msg) {
  return typeof msg.costAmount === "number" && msg.costAmount >= msg.budgetAmount;
}

async function disableBilling(projectId) {
  const client = await auth.getClient();
  const url = `https://cloudbilling.googleapis.com/v1/projects/${projectId}/billingInfo`;
  await client.request({ url, method: "PUT", data: { billingAccountName: "" } });
}

functions.cloudEvent("killswitch", async (event) => {
  const msg = JSON.parse(Buffer.from(event.data.message.data, "base64").toString());
  console.log(`budget update: cost=${msg.costAmount} budget=${msg.budgetAmount}`);
  if (!shouldDisable(msg)) return;
  const projectId = process.env.GOOGLE_CLOUD_PROJECT || (await auth.getProjectId());
  console.warn(`Budget reached. Disabling billing for ${projectId}`);
  await disableBilling(projectId);
});

module.exports = { shouldDisable };
