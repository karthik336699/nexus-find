# Deployment Notes

Set `CORS_ORIGINS`, `PORT`, `AI_SERVICE_URL`, and future database/cache secrets as environment variables. Never place API secrets in the React bundle. Run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and the AI pytest suite before deployment.
