const authForm = document.getElementById("auth-form");
const authTitle = document.getElementById("auth-title");
const authIntro = document.getElementById("auth-intro");
const authMessage = document.getElementById("auth-message");
const nameField = document.getElementById("name-field");
const nameInput = document.getElementById("name");
const passwordInput = document.getElementById("password");
const submitButton = document.getElementById("submit-button");
const switchModeButton = document.getElementById("switch-mode");
const authSwitch = document.getElementById("auth-switch");

let isRegisterMode = false;

function setAuthMode(registerMode) {
    isRegisterMode = registerMode;
    authTitle.textContent = registerMode ? "Create your account" : "Welcome back";
    authIntro.textContent = registerMode
        ? "Set up an account to start planning your business."
        : "Sign in to continue exploring business opportunities.";
    nameField.hidden = !registerMode;
    nameInput.required = registerMode;
    passwordInput.autocomplete = registerMode ? "new-password" : "current-password";
    submitButton.textContent = registerMode ? "Create account" : "Sign in";
    authSwitch.firstChild.textContent = registerMode ? "Already have an account? " : "New here? ";
    switchModeButton.textContent = registerMode ? "Sign in" : "Create an account";
    authMessage.textContent = "";
    authMessage.dataset.kind = "";
}

switchModeButton.addEventListener("click", () => setAuthMode(!isRegisterMode));

authForm.addEventListener("submit", async event => {
    event.preventDefault();
    authMessage.textContent = isRegisterMode ? "Creating your account..." : "Signing you in...";
    authMessage.dataset.kind = "";
    submitButton.disabled = true;

    const body = {
        email: document.getElementById("email").value.trim(),
        password: passwordInput.value
    };

    if (isRegisterMode) {
        body.name = nameInput.value.trim();
    }

    try {
        const response = await fetch(`http://127.0.0.1:8000/${isRegisterMode ? "register" : "login"}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
        const data = await response.json();

        if (!response.ok) {
            const detail = Array.isArray(data.detail)
                ? data.detail.map(error => error.msg).join(" ")
                : data.detail;
            throw new Error(detail || "Unable to complete your request.");
        }

        authMessage.dataset.kind = "success";
        if (isRegisterMode) {
            localStorage.setItem("furbUserName", nameInput.value.trim());
            setAuthMode(false);
            authMessage.dataset.kind = "success";
            authMessage.textContent = "Account created. Sign in with your email and password.";
        } else {
            if (data.user?.name) {
                localStorage.setItem("furbUserName", data.user.name);
            }
            authMessage.textContent = `Welcome${data.user?.name ? `, ${data.user.name}` : ""}. You are signed in.`;
            window.location.href = "FURB.html";
        }
    } catch (error) {
        authMessage.textContent = error.message.includes("Failed to fetch")
            ? "Cannot connect to FastAPI. Start the backend and try again."
            : error.message;
    } finally {
        submitButton.disabled = false;
    }
});