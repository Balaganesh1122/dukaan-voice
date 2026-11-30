const CREDIT_WORDS = ["credit", "udhaar", "udhar", "బాకీ", "అప్పు", "उधार"];
const CASH_WORDS = ["cash", "paid", "upi", "పెయిడ్", "నగదు", "नकद", "भुगतान"];

function findAmount(text) {
  const cleaned = text.replace(/,/g, "");
  const patterns = [
    /(?:₹|rs\.?|rupees?|రూపాయలు?|रुपये?)\s*(\d+(?:\.\d{1,2})?)/i,
    /(\d+(?:\.\d{1,2})?)\s*(?:rupees?|rs\.?| రూపాయలు|రూపాయలు|रुपये?)/i,
    /(?:total|amount|మొత్తం|कुल)\s*(?:of)?\s*(\d+(?:\.\d{1,2})?)/i,
    /(\d{2,6})(?!\s*(?:kg|kilo|litre|liter|packet|packets))/i
  ];
  for (const pattern of patterns) {
    const match = cleaned.match(pattern);
    if (match) return Number(match[1]);
  }
  return null;
}

function findCustomer(text) {
  const patterns = [
    /(?:for|customer|to)\s+([a-z][a-z ]{1,24}?)(?=\s+(?:bought|purchase|paid|credit|cash|udhaar|udhar|for|total|₹|rs)|$)/i,
    /([A-Z][a-z]{2,})(?=\s+(?:bought|ki|has|ಗೆ|को))/,
    /([A-Z][a-z]{2,})/
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) return match[1].trim();
  }
  const teluguName = text.match(/([అ-హ][అ-హా-ౌ్]{1,8})/);
  return teluguName?.[1] || "";
}

function findPaymentType(text) {
  const lower = text.toLowerCase();
  if (CREDIT_WORDS.some((word) => lower.includes(word.toLowerCase()))) return "Credit";
  if (CASH_WORDS.some((word) => lower.includes(word.toLowerCase()))) return "Paid";
  return "";
}

function findItems(text) {
  const lower = text.toLowerCase();
  const known = [
    ["rice", "Rice"], ["biyyam", "Rice"], ["బియ్యం", "Rice"], ["चावल", "Rice"],
    ["oil", "Cooking oil"], ["నూనె", "Cooking oil"], ["तेल", "Cooking oil"],
    ["sugar", "Sugar"], ["చక్కెర", "Sugar"], ["चीनी", "Sugar"],
    ["dal", "Dal"], ["పప్పు", "Dal"], ["दाल", "Dal"],
    ["milk", "Milk"], ["పాలు", "Milk"], ["दूध", "Milk"],
    ["soap", "Soap"], ["సబ్బు", "Soap"], ["साबुन", "Soap"]
  ];
  const found = [];
  for (const [word, label] of known) {
    if (lower.includes(word.toLowerCase()) && !found.some((item) => item.name === label)) {
      const before = text.slice(0, lower.indexOf(word.toLowerCase()));
      const qtyMatch = before.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo|కిలో|కిలోలు|litre|liter|లీటర్|లీటర్లు|packet|packets|ప్యాకెట్|ప్యాకెట్లు)?\s*$/i);
      found.push({ name: label, quantity: qtyMatch ? Number(qtyMatch[1]) : 1 });
    }
  }
  return found;
}

export function parseTransaction(text) {
  const amount = findAmount(text);
  const customer = findCustomer(text);
  const paymentType = findPaymentType(text);
  const items = findItems(text);
  const missing = [];
  if (!customer) missing.push("customer name");
  if (!amount || amount <= 0) missing.push("total amount");
  if (!paymentType) missing.push("whether it is credit or already paid");
  return {
    customer,
    amount: amount || "",
    paymentType,
    items,
    originalText: text,
    missing
  };
}

export function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(Number(value || 0));
}

export function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function calculateSummary(transactions) {
  return transactions.reduce((summary, transaction) => {
    summary.sales += Number(transaction.amount || 0);
    if (transaction.paymentType === "Credit") summary.credit += Number(transaction.amount || 0);
    else summary.paid += Number(transaction.amount || 0);
    return summary;
  }, { sales: 0, credit: 0, paid: 0 });
}

export function customerBalances(transactions) {
  const balances = {};
  for (const transaction of transactions) {
    const name = transaction.customer || "Unknown";
    balances[name] = (balances[name] || 0) +
      (transaction.paymentType === "Credit" ? Number(transaction.amount) : 0);
  }
  return Object.entries(balances)
    .filter(([, balance]) => balance > 0)
    .map(([name, balance]) => ({ name, balance }))
    .sort((a, b) => b.balance - a.balance);
}