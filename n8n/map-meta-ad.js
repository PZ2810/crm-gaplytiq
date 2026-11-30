// n8n Code node, Run Once for All Items. Replace the example ad IDs and template settings.
const ads = new Map([
  ["REPLACE_AD_A_ID", { offer: "Offer A", template: "REPLACE_TEMPLATE_A", language: "en_US" }],
  ["REPLACE_AD_B_ID", { offer: "Offer B", template: "REPLACE_TEMPLATE_B", language: "en_US" }],
]);

return $input.all().map((item, index) => {
  const lead = { ...item.json };
  const ad = ads.get(lead.meta_ad_id);
  if (ad) {
    lead.offer_label = ad.offer;
  }
  const canSend = ad && lead.whatsapp_allowed === true && /^\+[1-9][0-9]{1,14}$/.test(lead.phone);
  return {
    json: {
      lead,
      template_name: canSend ? ad.template : "",
      template_language: canSend ? ad.language : "",
    },
    pairedItem: { item: index },
  };
});
