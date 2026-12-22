# Releases

Gathering notes as I start the process of going from just local to the integration environment.

## Integration

### Wranlger File

I updated my wrangler file to have things structured for multiple environments. I started reading the docs and honestly kind of figured I might as well just have Claude do it. I'm not going to meaningfully retain that information anyway. Commit 0120b3e32f7f5057969d097cd3877c9df5780a36 is the one for these changes. Keep everything at the top level as that is what wrangler uses locally.

### Secret

1. `openssl rand -base64 32` for a random string
2. `pnpm exec wrangler secret put SESSION_SECRET_KEY --env <env name>` and it'll prompt you for the secret action

### Deploy

- `integration`: merge to `main`
- `staging`: run the manual job created for a tag
- `prodution`: run another manual job off the same workflow as the `staging` job was run on
