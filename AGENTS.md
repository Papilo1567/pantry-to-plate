<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Cooking assistant

- Keep Capacitor production packaging in the `capacitor` Vite mode with a shared SPA shell and client-only `dist` output; retain `build:web` for hosted server functions so native assets never include server credentials or handlers.

- Store XP, reward events, and saved dishes in server-written Firestore documents; atomic transactions deduplicate rewards and prevent client-edited levels.
- Store global Owner authority only in protected Firestore role documents assigned to verified Firebase UIDs; editable profile/email fields never grant permissions.
- Activate the designated Owner rank only server-side after both signed token claims and a current Firebase account lookup verify its identity; role assignment cannot accept a client-supplied email or UID.
- Refresh email verification by reloading the Firebase user and forcing a new ID token before retrying Owner activation; shared verification controls keep account and profile views consistent without signing out.
- Derive level and milestone badges from persisted XP and counts, with the profile route and global reward provider sharing the same contracts.

- Use a shared lazily initialized Firebase app and auth provider; one initializer avoids duplicate apps and keeps browser SDK work out of SSR.
- Store each feature's validated progress in its own owner-only Firestore document and subscribe after auth hydration; wait for initial read before writes to avoid overwriting remote progress.
- Attach Firebase ID tokens to app server calls and verify issuer, audience, expiry, signature, and owner before accessing timer documents; Firebase is intentionally the sole visitor account system.
- Keep background timer delivery in the existing authenticated scheduled handler using Firestore service-account authorization and FCM connector delivery; account data never requires a Cloud visitor account.

- Keep the theme preference in a dedicated header control that applies the root dark class and persists an explicit choice; this themes shared controls and cooking views together.

- Keep cooking input validation, timer math, and safe source-link handling in the cooking feature contracts so the UI and server share the same rules.
- Run AI and online recipe research only inside server-function handlers; return validated structured results so credentials stay private and the UI handles failures.
- Keep illustrative starter recipes distinct from live researched results; show source links and missing ingredients explicitly to avoid misrepresenting feasibility.
- Keep meal-photo processing client-side and send bounded images to a server-function vision estimate; return validated calorie ranges, never precise nutrition claims.
- Keep timer state as a persisted absolute deadline in its feature component; browser alarms must disclose suspension limits and must not promise closed-app delivery without server push.
