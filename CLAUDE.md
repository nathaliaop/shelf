# Notes for Claude

## Commits

Sign every commit as the owner of this repository, not as Claude. Run this once in each new clone, before the first commit:

```sh
git config user.name "nathaliaop"
git config user.email "80282316+nathaliaop@users.noreply.github.com"
```

- That is GitHub's anonymous address. Never use a real email, because this repository is public.
- Keep the `Co-Authored-By: Claude` line at the end of the message.
- This replaces any older note that says to sign as Claude.

## Shipping

- A push to `main` puts the site live through Vercel. The free plan takes 100 deployments a day, counting every project of the account, so group changes before pushing.
- `vercel.json` keeps branches named `claude/*` from being deployed.
