# Secrets & variables

How the `uraijs` CLI provides secrets to your tool/workflow at runtime, how to
read them in code, and how this maps to production.

> **Never commit secrets and never hardcode them.** `uraijs init` gitignores
> `*-secrets.json`, `.secrets.json`, `.vars.json`, and `.env` for you. Always
> resolve secrets at runtime — see "Reading secrets in code" below.

## Providing secrets to the CLI

Every run-capable command (`call`, `test`, `dev`, `eval`/`run`, `workflow run`)
accepts secrets from three sources. They're **merged**, with this precedence
(lowest to highest):

```
environment  <  --secrets-file  <  --secrets (inline)
```

### 1. Environment variables

An env var is passed to the runtime if **either**:

- its name matches one of the built-in patterns — ends with `_TOKEN`, `_KEY`,
  `_SECRET`, `_URL`, `_ID`, or starts with `URAI_`; **or**
- it matches the explicit allowlist in `urai.toml` (recommended):

  ```toml
  [run]
  env_secrets = ["OPENAI_API_KEY", "TWILIO_*"]   # exact names, or PREFIX*
  ```

```bash
export OPENAI_API_KEY=sk-...
uraijs call tool.ts summarize -a '{"text":"…"}'
```

> Prefer the `env_secrets` allowlist over the built-in patterns — it's explicit
> about exactly which vars cross into the sandbox, instead of implicitly passing
> anything that happens to end in `_KEY`/`_URL`/etc.

### 2. A secrets file (JSON)

A JSON object of `{"NAME": "value"}`:

```bash
uraijs call tool.ts summarize -a '{...}' --secrets-file .secrets.json
```

Or set a default in `urai.toml` (the `--secrets-file` flag still overrides it):

```toml
[run]
secrets_file = ".secrets.json"
```

### 3. Inline on the command line (highest precedence)

```bash
uraijs call tool.ts summarize -a '{...}' -s '{"OPENAI_API_KEY":"sk-..."}'
```

Handy for one-off overrides; avoid it in shell history for real secrets.

## Reading secrets in code

Two APIs, both resolving from the **same merged local sources** above:

| Form | Sync/async | Missing key | Use when |
|---|---|---|---|
| `meta.secrets.KEY` | sync | returns `undefined` | simple, per-call values |
| `import { secrets } from "urai:secrets"; await secrets.get("KEY")` | async | **rejects** (`Secret 'KEY' not found`) | preferred going forward; required for expiring/OIDC-backed secrets in production |

```ts
import { secrets } from "urai:secrets";

class BillingTool {
  @tool
  static async charge({ amount }: { amount: number }) {
    const token = await secrets.get("STRIPE_KEY");   // async — throws if absent
    const legacy = meta.secrets.LEGACY_KEY;          // sync — undefined if absent
    // …
  }
}
```

Prefer `await secrets.get(...)` in new code — in production it goes through the
host secret manager (org store, OIDC, token refresh), while `meta.secrets` only
ever holds sync per-call values.

## Finding which secrets a project needs

`uraijs secrets detect` statically scans your sources for **both** forms
(`meta.secrets.X` and `secrets.get("X")`) and prints the names:

```bash
uraijs secrets detect
# TWILIO_ACCOUNT_SID
# TWILIO_TOKEN

uraijs secrets detect --json    # {"detected": ["TWILIO_ACCOUNT_SID", ...]}
```

Use it in CI to assert your declared/required secrets are complete.

## Variables (non-secret config)

Non-secret config uses the parallel `vars` channel — `-v/--vars '<json>'`,
`--vars-file <path>`, or `[run].vars_file` in `urai.toml` — read in code as
`meta.vars.KEY`. Precedence is file `<` inline.

```bash
uraijs call tool.ts run -a '{...}' -v '{"region":"us-east-1"}'
```

## In CI

- Put secrets in your pipeline's env (matching the patterns or the `env_secrets`
  allowlist), or write a `--secrets-file` from your CI secret store.
- Every command uses meaningful exit codes and `--json` output, so `uraijs test`
  / `uraijs call` gate a pipeline cleanly. Logs and status go to **stderr**; the
  result payload goes to **stdout**.

```bash
export OPENAI_API_KEY=${{ secrets.OPENAI_API_KEY }}
uraijs test tool.ts   # non-zero exit fails the job
```

## Local vs production parity

- **Locally**, secrets come only from what you provide (env/file/inline). The
  async `secrets.get()` reads those same values — it does **not** reproduce
  production OIDC token minting, expiry, or refresh; it returns the static value
  you supplied (or rejects if absent).
- **In production**, `urai:secrets` is host-proxied (org secret store + OIDC +
  refresh) and `meta.secrets` carries per-call values. After you `git push`, the
  server regenerates required-secret metadata from your code.
