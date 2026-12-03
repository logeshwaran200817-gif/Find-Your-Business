
# Find Your Business

An AI-Driven Hyper-Local Business Advisory and Financial Structuring Assistant for Rural Micro-Entrepreneurs.

## Purpose
Find Your Business helps aspiring entrepreneurs explore business opportunities, understand estimated startup costs, analyse local market conditions and plan their finances.

## Core Features
- Business opportunity recommendations
- Local market analysis
- Startup cost estimation
- Monthly expense and revenue planning
- Break-even analysis
- Government scheme discovery
- Business comparison tool
- Retail AI adviser chat

## Technology Stack
- Frontend: HTML, CSS, JavaScript
- Backend: FastAPI
- Online database: Supabase (PostgreSQL)
- Local legacy data: SQLite (`backend/users.db`)
- Future AI/ML integration: Python Machine Learning

## Configure Supabase
1. Create a Supabase project and open its SQL Editor.
2. Run the SQL in `backend/supabase_schema.sql` to create the account and login-history tables.
3. From the project root, create a local `.env` file and open it:

	```powershell
	Copy-Item .env.example .env
	notepad .env
	```

	Replace the placeholders with the Supabase project URL and server-only service role key. Keep `.env` private; it is ignored by Git and must never be added to browser JavaScript.
4. Start or restart FastAPI from the project root:

	```powershell
	.\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
	```

## Migrate Existing SQLite Accounts
After configuring the two Supabase environment variables and applying the schema, run this once from the project root:

```powershell
.\.venv\Scripts\python.exe -m backend.migrate_sqlite_to_supabase
```

The migration preserves existing bcrypt password hashes and sign-in timestamps. It skips accounts that already exist online. Keep a backup of `backend/users.db` until you have verified the imported records. New registrations and successful sign-ins are then stored in Supabase.

## Configure the Retail AI Adviser
The retail chat page is `Find your Business/index.html/retail-adviser.html`. The AI provider is called only from FastAPI, so its key stays on the server. Add these values to the project-root `.env` file:

```env
AI_API_KEY=your-provider-api-key
AI_MODEL=gpt-4o-mini
AI_BASE_URL=https://api.openai.com/v1
```

Use a key from the AI provider configured by `AI_BASE_URL`; AI-provider billing may apply. Restart FastAPI after setting it. For a new setup, add these values to `.env.example` before copying it to `.env`, or add them directly to an existing `.env`. Without `AI_API_KEY`, the chat page shows a setup message. Conversation history currently lives only in the open browser tab and is not saved to Supabase.

The adviser receives the current business catalog from `Find your Business/data/business_categories.csv` and general retail practices from `backend/retail_knowledge.md`. This grounds its answers in project data but does not train or fine-tune the provider model, browse current sources, or guarantee correctness. It should show assumptions and request local details for laws, taxes, prices, and other changing facts; verify important decisions with current official sources or qualified local professionals.

Select a business from the dropdown on the Retail AI Adviser page, or click **Ask the AI about this idea** on a business recommendation. The chosen catalog entry is added to the AI context and the adviser title/greeting update to that business. The selection is encoded in the page URL and can be bookmarked.

The adviser also has a reply-language selector for English and India's 22 scheduled languages, plus a custom-language option. The selected language is saved in the browser and sent with each chat request. The AI provider/model must support the requested language; dialect accuracy and transliteration can vary, so users can clarify or switch languages if a phrase is misunderstood.

The adviser page also includes a local monthly loan estimator. It uses a fixed-rate reducing-balance payment estimate, includes the monthly installment in the profit/loss result, and saves inputs in the browser per selected business. Fees, insurance, variable rates, taxes, and lender-specific terms are not included; confirm actual repayments with the lender.

## Project Goal
Help people make better-informed business decisions before investing money.
