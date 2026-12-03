const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const transcript = document.getElementById("chat-transcript");
const chatStatus = document.getElementById("chat-status");
const sendButton = document.getElementById("send-button");
const clearChatButton = document.getElementById("clear-chat");
const businessSelect = document.getElementById("business-select");
const businessDescription = document.getElementById("business-description");
const adviserTitle = document.getElementById("adviser-title");
const languageSelect = document.getElementById("reply-language");
const customLanguageInput = document.getElementById("custom-language");
const workerList = document.getElementById("worker-list");
const addWorkerButton = document.getElementById("add-worker");
const financeInputs = [...document.querySelectorAll("#finance-sales, #finance-stock, #finance-expenses, #working-days")];
const loanEnabled = document.getElementById("loan-enabled");
const loanFields = document.getElementById("loan-fields");
const loanInputs = [...document.querySelectorAll("#loan-principal, #loan-rate, #loan-term")];
const conversation = [];
const welcomeMessage = transcript.querySelector(".assistant-message p");

let selectedBusiness = null;
let workerSequence = 0;
let selectedLanguage = localStorage.getItem("furbReplyLanguage") || "English";
let customLanguage = localStorage.getItem("furbCustomLanguage") || "";

languageSelect.value = ["English", "Hindi", "Bengali", "Telugu", "Marathi", "Tamil", "Urdu", "Gujarati", "Kannada", "Odia", "Malayalam", "Punjabi", "Assamese", "Maithili", "Santali", "Kashmiri", "Nepali", "Konkani", "Manipuri", "Bodo", "Dogri", "Custom"].includes(selectedLanguage)
    ? selectedLanguage
    : "English";
selectedLanguage = languageSelect.value;
customLanguageInput.hidden = languageSelect.value !== "Custom";
customLanguageInput.value = customLanguage;

function getReplyLanguage() {
    return selectedLanguage === "Custom" ? customLanguageInput.value.trim() : selectedLanguage;
}

function updateSelectedLanguage() {
    selectedLanguage = languageSelect.value;
    customLanguageInput.hidden = selectedLanguage !== "Custom";
    if (selectedLanguage !== "Custom") customLanguageInput.value = "";
    localStorage.setItem("furbReplyLanguage", selectedLanguage);
    localStorage.setItem("furbCustomLanguage", customLanguageInput.value.trim());
    if (conversation.length) {
        conversation.length = 0;
        transcript.replaceChildren();
        addMessage("assistant", getWelcomeMessage());
    }
}

languageSelect.addEventListener("change", updateSelectedLanguage);
customLanguageInput.addEventListener("input", () => {
    customLanguage = customLanguageInput.value.trim();
    localStorage.setItem("furbCustomLanguage", customLanguage);
});

const currencyFormatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
});

function financeStorageKey() {
    return `furb-finance-${selectedBusiness?.business_name || "general"}`;
}

function addWorker(worker = {}) {
    workerSequence += 1;
    const row = document.createElement("div");
    row.className = "worker-row";
    row.dataset.workerId = String(workerSequence);
    row.innerHTML = `
        <div class="worker-name-field">
            <label for="worker-name-${workerSequence}">Worker</label>
            <input id="worker-name-${workerSequence}" class="worker-name" type="text" maxlength="80" placeholder="Name (optional)" value="${escapeAttribute(worker.name || "")}">
        </div>
        <div class="worker-salary-field">
            <label for="worker-salary-${workerSequence}">Monthly salary</label>
            <div class="money-field"><span aria-hidden="true">&#8377;</span><input id="worker-salary-${workerSequence}" class="worker-salary" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" value="${escapeAttribute(worker.salary ?? "")}"></div>
        </div>
        <div class="worker-days-field">
            <label for="worker-days-${workerSequence}">Days attended</label>
            <input id="worker-days-${workerSequence}" class="worker-days" type="number" min="0" step="1" inputmode="numeric" placeholder="0" value="${escapeAttribute(worker.days ?? "")}">
        </div>
        <output class="worker-estimate">Pay estimate: ${currencyFormatter.format(0)}</output>
        <button class="remove-worker" type="button" aria-label="Remove worker" title="Remove worker">&times;</button>
    `;
    workerList.append(row);
    row.querySelectorAll("input").forEach(input => input.addEventListener("input", updateProfitAndLoss));
    row.querySelector(".remove-worker").addEventListener("click", () => {
        row.remove();
        updateProfitAndLoss();
    });
    updateProfitAndLoss();
}

function escapeAttribute(value) {
    return String(value).replace(/[&"'<>]/g, character => ({
        "&": "&amp;",
        "\"": "&quot;",
        "'": "&#39;",
        "<": "&lt;",
        ">": "&gt;"
    })[character]);
}

function readNonnegative(input) {
    if (input.value.trim() === "") return 0;
    const value = Number(input.value);
    return Number.isFinite(value) && value >= 0 ? value : 0;
}

function updateProfitAndLoss() {
    const sales = readNonnegative(document.getElementById("finance-sales"));
    const stock = readNonnegative(document.getElementById("finance-stock"));
    const expenses = readNonnegative(document.getElementById("finance-expenses"));
    const workingDaysInput = document.getElementById("working-days");
    const rawWorkingDays = Number(workingDaysInput.value);
    const workingDaysValid = Number.isInteger(rawWorkingDays) && rawWorkingDays >= 1 && rawWorkingDays <= 31;
    const workingDays = workingDaysValid ? rawWorkingDays : 26;
    workingDaysInput.setCustomValidity(workingDaysValid ? "" : "Enter 1 to 31 working days.");

    let payroll = 0;
    const workers = [...workerList.querySelectorAll(".worker-row")].map(row => {
        const salary = readNonnegative(row.querySelector(".worker-salary"));
        const daysInput = row.querySelector(".worker-days");
        const rawDays = daysInput.value.trim();
        const daysValue = rawDays ? Number(rawDays) : 0;
        const daysValid = Number.isInteger(daysValue) && daysValue >= 0 && daysValue <= workingDays;
        const days = daysValid ? daysValue : 0;
        daysInput.setCustomValidity(daysValid ? "" : `Enter 0 to ${workingDays} attended days.`);
        const pay = workingDaysValid ? salary * days / workingDays : 0;
        payroll += pay;
        row.querySelector(".worker-estimate").textContent = `Pay estimate: ${currencyFormatter.format(pay)}`;
        return { name: row.querySelector(".worker-name").value.trim(), salary, days };
    });

    const principal = readNonnegative(document.getElementById("loan-principal"));
    const annualRate = readNonnegative(document.getElementById("loan-rate"));
    const termMonthsValue = Number(document.getElementById("loan-term").value);
    const termMonthsValid = Number.isInteger(termMonthsValue) && termMonthsValue >= 1 && termMonthsValue <= 600;
    const loanTerm = termMonthsValid ? termMonthsValue : 0;
    document.getElementById("loan-term").setCustomValidity(
        loanEnabled.checked && principal > 0 && !termMonthsValid ? "Enter a loan term from 1 to 600 months." : ""
    );
    document.getElementById("loan-rate").setCustomValidity(
        annualRate > 100 ? "Annual interest rate cannot exceed 100%." : ""
    );
    document.getElementById("loan-principal").setCustomValidity(
        loanEnabled.checked && principal <= 0 ? "Enter a loan amount greater than zero." : ""
    );

    let loanPayment = 0;
    let totalInterest = 0;
    if (loanEnabled.checked && principal > 0 && termMonthsValid && annualRate <= 100) {
        const monthlyRate = annualRate / 100 / 12;
        loanPayment = monthlyRate === 0
            ? principal / loanTerm
            : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -loanTerm));
        totalInterest = loanPayment * loanTerm - principal;
    }

    const totalCosts = stock + expenses + payroll + loanPayment;
    const net = sales - totalCosts;
    document.getElementById("profit-value").textContent = currencyFormatter.format(net);
    document.getElementById("profit-value").classList.toggle("is-loss", net < 0);
    document.getElementById("profit-state").textContent = net > 0
        ? "Estimated monthly profit"
        : net < 0
            ? "Estimated monthly loss"
            : sales || totalCosts
                ? "Break-even based on entered figures"
                : "Add your monthly figures";
    document.getElementById("summary-sales").textContent = currencyFormatter.format(sales);
    document.getElementById("summary-stock").textContent = currencyFormatter.format(stock);
    document.getElementById("summary-expenses").textContent = currencyFormatter.format(expenses);
    document.getElementById("summary-payroll").textContent = currencyFormatter.format(payroll);
    document.getElementById("summary-loan").textContent = currencyFormatter.format(loanPayment);
    document.getElementById("summary-costs").textContent = currencyFormatter.format(totalCosts);
    document.getElementById("loan-payment").textContent = currencyFormatter.format(loanPayment);
    document.getElementById("loan-interest-total").textContent = `Total interest: ${currencyFormatter.format(totalInterest)}`;

    localStorage.setItem(financeStorageKey(), JSON.stringify({
        sales: document.getElementById("finance-sales").value,
        stock: document.getElementById("finance-stock").value,
        expenses: document.getElementById("finance-expenses").value,
        workingDays: document.getElementById("working-days").value,
        loanEnabled: loanEnabled.checked,
        loanPrincipal: document.getElementById("loan-principal").value,
        loanRate: document.getElementById("loan-rate").value,
        loanTerm: document.getElementById("loan-term").value,
        workers
    }));
}

function loadFinanceInputs() {
    const saved = localStorage.getItem(financeStorageKey());
    workerList.replaceChildren();
    for (const input of financeInputs) input.value = input.id === "working-days" ? "26" : "";
    loanEnabled.checked = false;
    loanFields.hidden = true;
    for (const input of loanInputs) input.value = "";

    if (saved) {
        try {
            const values = JSON.parse(saved);
            document.getElementById("finance-sales").value = values.sales ?? "";
            document.getElementById("finance-stock").value = values.stock ?? "";
            document.getElementById("finance-expenses").value = values.expenses ?? "";
            document.getElementById("working-days").value = values.workingDays || "26";
            loanEnabled.checked = Boolean(values.loanEnabled);
            loanFields.hidden = !loanEnabled.checked;
            document.getElementById("loan-principal").value = values.loanPrincipal ?? "";
            document.getElementById("loan-rate").value = values.loanRate ?? "";
            document.getElementById("loan-term").value = values.loanTerm ?? "";
            (values.workers || []).forEach(worker => addWorker(worker));
        } catch {
            localStorage.removeItem(financeStorageKey());
        }
    }
    updateProfitAndLoss();
}

function getWelcomeMessage() {
    const savedName = localStorage.getItem("furbUserName")?.trim();
    const givenName = savedName?.split(/\s+/)[0];
    const greeting = givenName ? `Hi, ${givenName}.` : "Hi.";
    const businessIntro = selectedBusiness
        ? ` Let’s focus on your ${selectedBusiness.business_name}.`
        : " Tell me a little about your shop and what you’re working on.";
    return `${greeting}${businessIntro} What would you like help with today? I’m happy to work through inventory, pricing, costs, or ways to bring in customers.`;
}

welcomeMessage.textContent = getWelcomeMessage();

function applyBusinessSelection(business) {
    selectedBusiness = business;
    const title = business ? `${business.business_name} Adviser` : "Retail AI Adviser";
    adviserTitle.textContent = title;
    document.title = `${title} | Find Your Business`;
    businessDescription.textContent = business
        ? `${business.category} · startup budget INR ${Number(business.starting_budget_min).toLocaleString("en-IN")}–${Number(business.starting_budget_max).toLocaleString("en-IN")}`
        : "Choose a business idea to focus this conversation.";
    welcomeMessage.textContent = getWelcomeMessage();
    loadFinanceInputs();
    const messageLabel = transcript.querySelector(".assistant-message .message-label");
    if (messageLabel) messageLabel.textContent = business ? business.business_name.toUpperCase() : "RETAIL ADVISER";
}

async function loadBusinessOptions() {
    const query = new URLSearchParams(location.search);
    try {
        const response = await fetch("http://127.0.0.1:8000/business-catalog");
        if (!response.ok) throw new Error("Could not load the business catalog.");
        const data = await response.json();
        data.businesses.forEach(business => {
            const option = document.createElement("option");
            option.value = business.business_name;
            option.textContent = business.business_name;
            businessSelect.append(option);
        });

        const requestedName = query.get("business");
        const requestedBusiness = data.businesses.find(
            business => business.business_name.toLowerCase() === requestedName?.toLowerCase()
        );
        if (requestedBusiness) {
            businessSelect.value = requestedBusiness.business_name;
            applyBusinessSelection(requestedBusiness);
        }

        businessSelect.addEventListener("change", () => {
            const business = data.businesses.find(item => item.business_name === businessSelect.value) || null;
            applyBusinessSelection(business);
            conversation.length = 0;
            transcript.replaceChildren();
            addMessage("assistant", getWelcomeMessage());
            const nextUrl = new URL(location.href);
            if (business) nextUrl.searchParams.set("business", business.business_name);
            else nextUrl.searchParams.delete("business");
            history.replaceState(null, "", nextUrl);
        });
    } catch (error) {
        businessDescription.textContent = "Business choices are unavailable. General retail advice is still available.";
        chatStatus.textContent = error.message;
    }
}

loadBusinessOptions();

financeInputs.forEach(input => input.addEventListener("input", updateProfitAndLoss));
addWorkerButton.addEventListener("click", () => addWorker());
loanEnabled.addEventListener("change", () => {
    loanFields.hidden = !loanEnabled.checked;
    updateProfitAndLoss();
});
loanInputs.forEach(input => input.addEventListener("input", updateProfitAndLoss));
loadFinanceInputs();

function addMessage(role, text) {
    const message = document.createElement("article");
    message.className = role === "user" ? "user-message" : "assistant-message";

    if (role === "assistant") {
        const label = document.createElement("span");
        label.className = "message-label";
        label.textContent = selectedBusiness ? selectedBusiness.business_name.toUpperCase() : "RETAIL ADVISER";
        message.append(label);
    }

    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    message.append(paragraph);
    transcript.append(message);
    transcript.scrollTop = transcript.scrollHeight;
}

async function sendMessage(text) {
    const content = text.trim();
    if (!content || sendButton.disabled) return;
    if (languageSelect.value === "Custom" && !customLanguageInput.value.trim()) {
        chatStatus.textContent = "Please enter the language you’d like me to use.";
        customLanguageInput.focus();
        return;
    }

    conversation.push({ role: "user", content });
    addMessage("user", content);
    chatInput.value = "";
    chatStatus.textContent = "The adviser is thinking...";
    sendButton.disabled = true;

    try {
        const response = await fetch("http://127.0.0.1:8000/retail-chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                messages: conversation.slice(-12),
                business_name: selectedBusiness?.business_name || null,
                reply_language: getReplyLanguage() || "English"
            })
        });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.detail || `Chat request failed (${response.status}).`);
        }

        conversation.push({ role: "assistant", content: data.reply });
        addMessage("assistant", data.reply);
        chatStatus.textContent = "Advice is general; verify local legal, tax, and financial requirements.";
    } catch (error) {
        conversation.pop();
        chatStatus.textContent = error.message.includes("Failed to fetch")
            ? "Cannot connect to FastAPI. Start the backend and try again."
            : error.message;
    } finally {
        sendButton.disabled = false;
        chatInput.focus();
    }
}

chatForm.addEventListener("submit", event => {
    event.preventDefault();
    sendMessage(chatInput.value);
});

chatInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        chatForm.requestSubmit();
    }
});

document.querySelectorAll("[data-prompt]").forEach(button => {
    button.addEventListener("click", () => {
        chatInput.value = button.dataset.prompt;
        chatInput.focus();
    });
});

clearChatButton.addEventListener("click", () => {
    conversation.length = 0;
    transcript.replaceChildren();
    addMessage("assistant", getWelcomeMessage());
    chatStatus.textContent = "Conversation cleared. Advice is general; verify local legal, tax, and financial requirements.";
    chatInput.focus();
});