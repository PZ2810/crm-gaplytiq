const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function runNode(filename, inputs) {
  const code = fs.readFileSync(path.join(__dirname, filename), "utf8");
  const $input = { all: () => inputs.map((json) => ({ json })) };
  const result = vm.runInNewContext(`(function () { ${code}\n})()`, { $input });
  return JSON.parse(JSON.stringify(result)).map((item) => item.json);
}

const sharedForm = { meta_form_id: "same-form", phone: "+12025550123", whatsapp_allowed: true };
const adA = { ...sharedForm, meta_ad_id: "REPLACE_AD_A_ID" };
const adB = { ...sharedForm, meta_ad_id: "REPLACE_AD_B_ID" };
const routed = runNode("map-meta-ad.js", [
  adA, adB, sharedForm, { ...adA, meta_ad_id: "unmapped" },
  { ...adB, whatsapp_allowed: false }, { ...adA, phone: "" },
]);
assert.deepEqual(routed.map((result) => result.template_name), [
  "REPLACE_TEMPLATE_A", "REPLACE_TEMPLATE_B", "", "", "", "",
]);
assert.deepEqual(routed.slice(0, 2).map((result) => result.lead.offer_label), ["Offer A", "Offer B"]);

const status = { statuses: [{ id: "wamid.delivered", status: "delivered" }] };
const inbound = {
  metadata: { phone_number_id: "test-business-number" },
  messages: [
    { id: "wamid.hi", from: "12025550123", type: "text", text: { body: "Hi" } },
    { id: "wamid.image", from: "12025550123", type: "image" },
  ],
};
const messages = runNode("extract-whatsapp-text.js", [
  status,
  { body: { entry: [{ changes: [{ field: "messages", value: status }, { field: "messages", value: inbound }] }] } },
  inbound,
]);
const expected = {
  message_id: "wamid.hi", whatsapp_number: "+12025550123", phone_number_id: "test-business-number", text: "Hi",
};
assert.deepEqual(messages, [expected, expected]);

const timestamp = "1796025600";
const pivotEvents = runNode("pivot-normalize-events.js", [
  { source: "whatsapp", body: { entry: [{ changes: [{ field: "messages", value: {
    metadata: { phone_number_id: "100" },
    messages: [
      { id: "wamid.chat", from: "919876543210", timestamp, type: "button", button: { text: "Chat now" } },
      { id: "wamid.details", from: "919876543210", timestamp, type: "interactive",
        interactive: { button_reply: { id: "pivot_details", title: "कार्यक्रम की जानकारी" } } },
    ],
    statuses: [
      { id: "wamid.sent", status: "delivered", timestamp },
      { id: "wamid.sent", status: "read", timestamp },
    ],
  } }] }] } },
  { source: "meta_lead", event: { leadgen_id: "lead-1", ad_id: "ad-1", form_id: "form-1" },
    lead: { platform: "ig", created_time: timestamp, field_data: [
      { name: "full_name", values: ["Mock Lead"] },
      { name: "phone_number", values: ["+919876543210"] },
      { name: "whatsapp_consent", values: ["Yes"] },
      { name: "automated_call_consent", values: ["No"] },
    ] } },
  { kind: "voice_request", event_id: "retry-2", attempt: 2, crm_lead_id: 1 },
]);
assert.deepEqual(pivotEvents.map((event) => event.kind), [
  "message", "message", "receipt", "receipt", "lead", "voice_request",
]);
assert.equal(pivotEvents[0].text, "Chat now");
assert.equal(pivotEvents[1].text, "कार्यक्रम की जानकारी");
assert.equal(pivotEvents[0].whatsapp_number, "+919876543210");
assert.equal(pivotEvents[2].status, "delivered");
assert.equal(pivotEvents[3].status, "read");
assert.equal(pivotEvents[4].source, "instagram");
assert.equal(pivotEvents[4].meta_ad_id, "ad-1");
assert.equal(pivotEvents[4].whatsapp_allowed, true);
assert.equal(pivotEvents[4].ai_call_allowed, false);
console.log("Mock n8n Code nodes passed.");
