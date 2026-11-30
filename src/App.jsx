import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, ArrowDownLeft, ArrowUpRight, BadgeIndianRupee, Check,
  ChevronDown, CircleHelp, Clock3, CreditCard, History, Languages,
  Mic, MicOff, Plus, Search, ShoppingBag, Store, Volume2, Wallet,
  X, Users, Package
} from "lucide-react";
import { VOICE_LANGUAGES, getSpeechRecognition, listenOnce, speak } from "./voice";
import { calculateSummary, customerBalances, formatCurrency, makeId, parseTransaction } from "./transactions";

const STORAGE_KEY = "dukaan-voice-transactions-v1";

const starterTransactions = [
  {
    id: "sample-1", customer: "Ramesh", amount: 250, paymentType: "Credit",
    items: [{ name: "Rice", quantity: 2 }, { name: "Cooking oil", quantity: 1 }],
    originalText: "Ramesh bought rice and oil for 250 rupees on credit",
    createdAt: new Date(Date.now() - 1000 * 60 * 35).toISOString()
  },
  {
    id: "sample-2", customer: "Sita", amount: 180, paymentType: "Paid",
    items: [{ name: "Sugar", quantity: 2 }],
    originalText: "Sita paid 180 rupees cash",
    createdAt: new Date(Date.now() - 1000 * 60 * 80).toISOString()
  },
  {
    id: "sample-3", customer: "Ramesh", amount: 120, paymentType: "Credit",
    items: [{ name: "Milk", quantity: 2 }],
    originalText: "Ramesh bought milk for 120 rupees on credit",
    createdAt: new Date(Date.now() - 1000 * 60 * 150).toISOString()
  }
];

function readTransactions() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : starterTransactions;
  } catch {
    return starterTransactions;
  }
}

function timeLabel(value) {
  return new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function App() {
  const [transactions, setTransactions] = useState(readTransactions);
  const [language, setLanguage] = useState("Telugu");
  const [activeTab, setActiveTab] = useState("Overview");
  const [transcript, setTranscript] = useState("");
  const [draft, setDraft] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [showManual, setShowManual] = useState(false);
  const [manual, setManual] = useState({ customer: "", amount: "", paymentType: "Credit", items: "" });
  const recognitionRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => () => recognitionRef.current?.stop(), []);

  const summary = useMemo(() => calculateSummary(transactions), [transactions]);
  const balances = useMemo(() => customerBalances(transactions), [transactions]);
  const today = new Date().toDateString();
  const todayTransactions = transactions.filter((item) => new Date(item.createdAt || Date.now()).toDateString() === today);
  const filteredTransactions = transactions.filter((item) =>
    `${item.customer} ${item.paymentType} ${item.originalText}`.toLowerCase().includes(search.toLowerCase())
  );

  function showNotice(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 4500);
  }

  function startListening() {
    setDraft(null);
    setTranscript("");
    setNotice("");
    setIsListening(true);
    recognitionRef.current = listenOnce(
      VOICE_LANGUAGES[language],
      (text, isFinal) => {
        setTranscript(text);
        if (isFinal) {
          setDraft(parseTransaction(text));
          setIsListening(false);
        }
      },
      (message) => {
        setIsListening(false);
        showNotice(message);
      },
      () => setIsListening(false)
    );
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setIsListening(false);
  }

  function prepareDraft() {
    if (!transcript.trim()) {
      showNotice("Please speak or type a transaction first.");
      return;
    }
    setDraft(parseTransaction(transcript));
  }

  function updateDraft(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function confirmTransaction() {
    if (!draft?.customer.trim() || !Number(draft.amount) || Number(draft.amount) <= 0 || !draft.paymentType) {
      showNotice("Please enter a customer, valid amount, and payment type before saving.");
      return;
    }
    const transaction = {
      ...draft,
      id: makeId(),
      amount: Number(draft.amount),
      items: draft.items || [],
      createdAt: new Date().toISOString()
    };
    setTransactions((current) => [transaction, ...current]);
    setDraft(null);
    setTranscript("");
    setActiveTab("Transactions");
    const message = `${transaction.customer}, ${formatCurrency(transaction.amount)} ${transaction.paymentType === "Credit" ? "credit" : "paid"} transaction saved.`;
    speak(message, VOICE_LANGUAGES[language]);
    showNotice("Transaction saved successfully.");
  }

  function saveManualTransaction(event) {
    event.preventDefault();
    const transaction = {
      id: makeId(),
      customer: manual.customer.trim(),
      amount: Number(manual.amount),
      paymentType: manual.paymentType,
      items: manual.items ? manual.items.split(",").map((name) => ({ name: name.trim(), quantity: 1 })) : [],
      originalText: "Manually entered transaction",
      createdAt: new Date().toISOString()
    };
    if (!transaction.customer || transaction.amount <= 0) {
      showNotice("Enter a customer name and a valid amount.");
      return;
    }
    setTransactions((current) => [transaction, ...current]);
    setManual({ customer: "", amount: "", paymentType: "Credit", items: "" });
    setShowManual(false);
    setActiveTab("Transactions");
    showNotice("Transaction saved.");
  }

  function answerQuestion(question) {
    const lower = question.toLowerCase();
    if (lower.includes("pending") || lower.includes("udhaar") || lower.includes("udhar")) {
      const answer = balances.length
        ? balances.map((entry) => `${entry.name} owes ${formatCurrency(entry.balance)}`).join(". ")
        : "There are no pending credit balances.";
      speak(answer, VOICE_LANGUAGES[language]);
      showNotice(answer);
      return;
    }
    if (lower.includes("ramesh") || lower.includes("owes") || lower.includes("owe")) {
      const name = balances.find((entry) => lower.includes(entry.name.toLowerCase()));
      const answer = name
        ? `${name.name} owes ${formatCurrency(name.balance)}.`
        : "I could not find that customer in the credit records.";
      speak(answer, VOICE_LANGUAGES[language]);
      showNotice(answer);
      return;
    }
    const answer = `Today's recorded sales are ${formatCurrency(summary.sales)}. Credit sales are ${formatCurrency(summary.credit)} and paid sales are ${formatCurrency(summary.paid)}.`;
    speak(answer, VOICE_LANGUAGES[language]);
    showNotice(answer);
  }

  const speechSupported = Boolean(getSpeechRecognition());

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Store size={22} /></div>
          <div><strong>Dukaan Voice</strong><span>Shop made simple</span></div>
        </div>
        <div className="shop-switcher"><div className="shop-avatar">DV</div><div><b>My Kirana Store</b><small>Village shop</small></div><ChevronDown size={16} /></div>
        <nav className="nav-list">
          {[
            ["Overview", Activity], ["Transactions", History], ["Customers", Users]
          ].map(([label, Icon]) => (
            <button key={label} className={`nav-item ${activeTab === label ? "active" : ""}`} onClick={() => setActiveTab(label)}>
              <Icon size={18} /> {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><CircleHelp size={18} /><div><b>Need help?</b><span>Try saying a transaction</span></div></div>
          <div className="profile"><div className="profile-avatar">G</div><div><b>Shop owner</b><small>Local demo account</small></div></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div><span className="eyebrow">YOUR SHOP AT A GLANCE</span><h1>{activeTab === "Overview" ? "Good day, Shopkeeper" : activeTab}</h1><p>Here is what is happening at your shop today.</p></div>
          <label className="language-select"><Languages size={17} /><select value={language} onChange={(event) => setLanguage(event.target.value)}><option>Telugu</option><option>Hindi</option><option>English</option></select></label>
        </header>

        {notice && <div className="toast" role="status"><span>{notice}</span><button onClick={() => setNotice("")}><X size={16} /></button></div>}

        {activeTab === "Overview" && (
          <>
            <section className="stats-grid">
              <StatCard label="Today's sales" value={formatCurrency(summary.sales)} icon={BadgeIndianRupee} tone="green" detail={`${todayTransactions.length} transactions recorded`} />
              <StatCard label="Credit sales" value={formatCurrency(summary.credit)} icon={CreditCard} tone="amber" detail="Recorded as udhaar" />
              <StatCard label="Payments received" value={formatCurrency(summary.paid)} icon={Wallet} tone="blue" detail="Cash and UPI payments" />
              <StatCard label="Pending customers" value={balances.length} icon={Users} tone="purple" detail="With outstanding credit" />
            </section>

            <section className="content-grid">
              <div className="panel voice-panel">
                <div className="panel-heading"><div><span className="eyebrow">QUICK ENTRY</span><h2>Record a transaction</h2><p>Just say what the customer bought.</p></div><span className="live-pill"><span /> Voice ready</span></div>
                <div className={`mic-orbit ${isListening ? "listening" : ""}`}><div className="mic-core"><Mic size={32} /></div></div>
                <button className={`record-button ${isListening ? "recording" : ""}`} onClick={isListening ? stopListening : startListening}>
                  {isListening ? <><MicOff size={18} /> Stop listening</> : <><Mic size={18} /> Start speaking</>}
                </button>
                <p className="voice-hint">{isListening ? "Listening… speak clearly, then pause." : `Speak in ${language}, Hindi or English. You can edit the transcript before saving.`}</p>
                {!speechSupported && <div className="inline-warning">Speech recognition is not available here. Type a sample transaction below.</div>}
                <div className="transcript-box">
                  <label htmlFor="transcript">What I heard</label>
                  <textarea id="transcript" value={transcript} onChange={(event) => setTranscript(event.target.value)} placeholder="Your spoken words will appear here. You can also type, for example: Ramesh bought rice for 250 rupees on credit." />
                  <button className="text-button" onClick={prepareDraft}>Review transaction <ArrowUpRight size={15} /></button>
                </div>
                <div className="example-row"><span>Try:</span><button onClick={() => { setTranscript("Ramesh bought 2 kg rice and 1 litre oil for 250 rupees on credit"); setDraft(null); }}>Credit sale</button><button onClick={() => { setTranscript("Sita paid 180 rupees cash for sugar"); setDraft(null); }}>Paid sale</button></div>
              </div>

              <div className="right-column">
                {draft ? (
                  <div className="panel review-panel">
                    <div className="panel-heading"><div><span className="eyebrow">PLEASE CHECK</span><h2>Review transaction</h2><p>Correct anything before saving.</p></div><button className="icon-button" onClick={() => setDraft(null)}><X size={17} /></button></div>
                    <div className="review-fields">
                      <Field label="Customer name"><input value={draft.customer} onChange={(event) => updateDraft("customer", event.target.value)} placeholder="Customer name" /></Field>
                      <Field label="Total amount (₹)"><input type="number" min="1" value={draft.amount} onChange={(event) => updateDraft("amount", event.target.value)} placeholder="Amount" /></Field>
                      <Field label="Payment type"><select value={draft.paymentType} onChange={(event) => updateDraft("paymentType", event.target.value)}><option value="">Choose payment type</option><option>Credit</option><option>Paid</option></select></Field>
                    </div>
                    <div className="detected-items"><b>Items detected</b>{draft.items?.length ? draft.items.map((item, index) => <span key={`${item.name}-${index}`}>{item.name} · {item.quantity}</span>) : <small>No items detected. You can still save the transaction.</small>}</div>
                    {draft.missing?.length > 0 && <div className="inline-warning">Please check: {draft.missing.join(", ")}.</div>}
                    <button className="primary-button full" onClick={confirmTransaction}><Check size={17} /> Confirm and save</button>
                  </div>
                ) : (
                  <div className="panel how-panel">
                    <div className="panel-heading"><div><span className="eyebrow">SIMPLE AS TALKING</span><h2>How it works</h2></div><Volume2 size={20} className="muted-icon" /></div>
                    <Step number="1" title="Tap the microphone" text="Speak naturally in your preferred language." />
                    <Step number="2" title="Check the details" text="Dukaan Voice picks up the customer, amount and payment type." />
                    <Step number="3" title="Confirm and save" text="Your transaction is added to the customer's record." />
                    <div className="sample-speech"><span>EXAMPLE</span><p>“Ramesh bought rice for 250 rupees on credit.”</p></div>
                  </div>
                )}

                <div className="panel quick-panel">
                  <div className="panel-heading"><div><span className="eyebrow">ASK YOUR SHOP</span><h2>Quick questions</h2></div></div>
                  <button className="question-button" onClick={() => answerQuestion("How much sales today?")}><span><BadgeIndianRupee size={16} /></span> How much did I sell today? <ArrowUpRight size={15} /></button>
                  <button className="question-button" onClick={() => answerQuestion("Who has pending udhaar?")}><span><CreditCard size={16} /></span> Who has pending payments? <ArrowUpRight size={15} /></button>
                  <button className="question-button" onClick={() => answerQuestion("How much does Ramesh owe?")}><span><Users size={16} /></span> How much does Ramesh owe? <ArrowUpRight size={15} /></button>
                </div>
              </div>
            </section>

            <section className="panel recent-panel">
              <div className="panel-heading"><div><span className="eyebrow">LATEST ACTIVITY</span><h2>Recent transactions</h2></div><button className="text-button" onClick={() => setActiveTab("Transactions")}>View all <ArrowUpRight size={15} /></button></div>
              <TransactionTable transactions={transactions.slice(0, 5)} />
            </section>
          </>
        )}

        {activeTab === "Transactions" && (
          <section className="panel page-panel">
            <div className="panel-heading"><div><span className="eyebrow">SHOP LEDGER</span><h2>All transactions</h2><p>Every saved transaction in one place.</p></div><button className="primary-button" onClick={() => setShowManual(true)}><Plus size={17} /> Add manually</button></div>
            <div className="search-box"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search customer or transaction..." /></div>
            <TransactionTable transactions={filteredTransactions} />
          </section>
        )}

        {activeTab === "Customers" && (
          <section className="panel page-panel">
            <div className="panel-heading"><div><span className="eyebrow">CUSTOMER ACCOUNTS</span><h2>Pending payments</h2><p>Credit balances calculated from saved transactions.</p></div></div>
            <div className="customer-list">
              {balances.length ? balances.map((customer) => (
                <div className="customer-row" key={customer.name}><div className="customer-avatar">{customer.name.slice(0, 1).toUpperCase()}</div><div className="customer-info"><b>{customer.name}</b><small>Outstanding balance</small></div><strong>{formatCurrency(customer.balance)}</strong></div>
              )) : <EmptyState text="No pending customer balances yet." />}
            </div>
          </section>
        )}
      </main>

      {showManual && <div className="modal-backdrop" onClick={() => setShowManual(false)}><form className="modal" onSubmit={saveManualTransaction} onClick={(event) => event.stopPropagation()}>
        <div className="panel-heading"><div><span className="eyebrow">MANUAL ENTRY</span><h2>Add transaction</h2></div><button type="button" className="icon-button" onClick={() => setShowManual(false)}><X size={18} /></button></div>
        <Field label="Customer name"><input required value={manual.customer} onChange={(event) => setManual({ ...manual, customer: event.target.value })} placeholder="e.g. Ramesh" /></Field>
        <Field label="Amount (₹)"><input required min="1" type="number" value={manual.amount} onChange={(event) => setManual({ ...manual, amount: event.target.value })} placeholder="e.g. 250" /></Field>
        <Field label="Items (comma separated)"><input value={manual.items} onChange={(event) => setManual({ ...manual, items: event.target.value })} placeholder="Rice, oil" /></Field>
        <Field label="Payment type"><select value={manual.paymentType} onChange={(event) => setManual({ ...manual, paymentType: event.target.value })}><option>Credit</option><option>Paid</option></select></Field>
        <button className="primary-button full" type="submit"><Check size={17} /> Save transaction</button>
      </form></div>}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, tone, detail }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={19} /></div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function Field({ label, children }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function Step({ number, title, text }) {
  return <div className="step-row"><div className="step-number">{number}</div><div><b>{title}</b><p>{text}</p></div></div>;
}

function EmptyState({ text }) {
  return <div className="empty-state"><ShoppingBag size={25} /><p>{text}</p></div>;
}

function TransactionTable({ transactions }) {
  if (!transactions.length) return <EmptyState text="No transactions found. Record your first sale using the microphone." />;
  return <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Items</th><th>Time</th><th>Payment</th><th className="align-right">Amount</th></tr></thead><tbody>
    {transactions.map((transaction) => <tr key={transaction.id}>
      <td><div className="customer-cell"><span className="customer-avatar small">{transaction.customer?.slice(0, 1).toUpperCase() || "?"}</span><b>{transaction.customer || "Unknown"}</b></div></td>
      <td>{transaction.items?.length ? transaction.items.map((item) => `${item.name} × ${item.quantity}`).join(", ") : "Items not listed"}</td>
      <td><span className="time-cell"><Clock3 size={13} /> {timeLabel(transaction.createdAt || Date.now())}</span></td>
      <td><span className={`payment-badge ${transaction.paymentType === "Credit" ? "credit" : "paid"}`}>{transaction.paymentType}</span></td>
      <td className="align-right amount-cell">{formatCurrency(transaction.amount)}</td>
    </tr>)}
  </tbody></table></div>;
}

export default App;