# Changelog

All notable changes to the `authkit` module are documented in this file. The
format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
the module follows [Semantic Versioning](https://semver.org/). While at v0.x,
minor releases may contain breaking changes.

Releases of this module are tagged `authkit/vX.Y.Z`.

## [Unreleased]

### Added

- `Config.Avatars`, which fills the new `Identity.Avatar`, the signed-in user's `avatar` in the login, session and activate answers, none when nil or off.
- `Config.AvatarSize`, the size that avatar is drawn at, `avatar.DefaultSize` when zero.

### Changed

- The module needs Go 1.27.5.

## [0.25.0] - 2026-12-01

### Added

- `Invitations` from `NewInvitations` serves the invite, resend and activate calls `@gopherium/react-auth` posts to `/api/users/invite`, `/api/users/invite/resend` and `/api/auth/activate`.
- Invite and resend answer `{"delivered": true}` for an address with no invitation to renew, so while the sender delivers, the answer tells nothing about the address.
- A resend that fails before its new link is kept leaves the link sent before working.
- `InviteSender` delivers each activation link. With none set, a new or renewed invitation answers its link instead.
- `LinkLimiter` caps the dead links one client spends on activate, and `ratelimit.Limiter` fits it. An IPv6 client counts by its /64 network, as at login.
- `NewInvitations` panics when `InvitationsConfig.ActivationURL` is empty.

### Changed

- The module needs Go 1.27.4.

### Fixed

- `CrossOriginGuard` logs the path percent-encoded and writes the method, host, origin and fetch site as printable ASCII, so a rejected write cannot put a control character in the log.

## [0.24.0] - 2026-10-25

### Added

- `Account.Editable`, true when the account's role is undeclared or the reader's role carries every capability of it, the rule every write uses.
- `ListAccounts` and `CreateAccount` judge `Editable` for the reader the context identifies, and every account is editable without `AdminConfig.Roles`.
- `Setup.CreateFirstAccount` answers the first account with `Editable` true, as its holder sees it.
- `AdminConfig.Avatars`, which gives each account an `avatar` from gouncer's `avatar` package, none when nil or off.
- `AdminConfig.AvatarSize`, the size avatars are drawn at, `avatar.DefaultSize` when zero.
- `ErrUserNotEditable`, a 403 with the code `user_not_editable` and WordPress's "Sorry, you are not allowed to edit this user.", for any write on an account the actor may not edit.
- `ErrRoleNotGrantable`, a 403 with the code `role_not_grantable` and WordPress's "Sorry, you are not allowed to give users that role.", for giving a role the actor may not give or re-enabling an account whose role nothing declares.

### Changed

- **Breaking.** The code `role_beyond_reach` splits into `user_not_editable` and `role_not_grantable`, as WordPress's REST API splits `rest_cannot_edit` and `rest_user_invalid_role`.
- The module builds against gouncer v0.5.0, the first release with `avatar`.
- The module needs Go 1.27.3.

### Removed

- **Breaking.** `ErrBeyondReach`, replaced by `ErrUserNotEditable` and `ErrRoleNotGrantable`. No alias keeps the name.

## [0.23.0] - 2026-10-18

### Added

- `AdminHandlers.SetAccountRoleFrom` and `SetAccountDisabledFrom`, the writes the handlers use, answering `ErrRoleChanged` under `AdminConfig.Roles` when the role moved.
- `ErrBeyondReach`, answered as a 403 with the code `role_beyond_reach`, which `SetAccountDisabledFrom` returns when re-enabling an account whose held role `AdminConfig.Roles` does not declare.

## [0.22.0] - 2026-10-18

### Added

- `NewSetup` and `SetupConfig`, the one-time setup of a site's first account from a setup code in a file the application names, at mode 0600.
- The code works for `CodeLifetime`, or `DefaultSetupCodeLifetime` (one hour) when zero, and a negative lifetime is refused.
- `Setup.Prepare` keeps or writes the code while the store holds no account, and removes it once one exists.
- `Setup.Check` checks a code against the file and the store, and writes a fresh code when the old one expired.
- On systems with `flock`, a renewal takes a lock file kept beside the code file, its path plus `.lock`, so two copies write one fresh code. Elsewhere only renewals in one process take turns.
- `Setup.CreateFirstAccount` creates the first account from a `FirstAccount` under the application's role and spends the code.
- `Setup.Status`, `Setup.CheckCode` and `Setup.Create` serve these over HTTP, with no session after the account.
- `SetupStore`, with `HasUsers` and `CreateFirstUser`.
- The errors `ErrSetupDone` (409 `setup_done`), `ErrSetupCodeInvalid` (401 `setup_code_invalid`), `ErrSetupCodeExpired` (401 `setup_code_expired`), `ErrSetupCodeFile` (500 `setup_code_file`) and `ErrSetupMisconfigured` (500 `internal`).

### Changed

- **Breaking.** `storetest.Store` gains `HasUsers` and `CreateFirstUser`. `testkit` implements them and `storetest` checks them.

## [0.21.0] - 2026-10-14

### Changed

- `storetest` checks that a conditional write from a role the last
  enabled admin left answers `ErrRoleChanged` and changes nothing.

## [0.20.0] - 2026-10-13

### Changed

- **Breaking.** `storetest.Store` gains `UsersByIDs`, which reads many
  accounts by id in one call without their password hashes. `testkit`
  implements it and `storetest` checks it.

## [0.19.0] - 2026-10-11

### Added

- `Config.Capabilities`, a `CapabilitySource` that fills
  `Identity.Capabilities`. A source that also answers `Grantable` fills
  `Identity.Grantable`. Without a source the JSON is unchanged.
- `RequireCapability`, refusing a request that lacks the capability with
  a 403, the code `capability_missing` and `meta.capability`.
- `AdminConfig.Roles` and `InvitesConfig.Roles`, a `RoleSource`. With
  one, `CreateAccount`, `SetAccountRole` and `Invite` refuse an
  undeclared or empty role with `ErrUnknownRole`, answered as a 422
  with the code `role_unknown`.
- With a role source, `Create`, `SetRole` and `SetDisabled` answer a 403
  with the code `role_beyond_reach` when the actor does not outrank the
  role handed out or the role the account holds. Re-enabling also needs
  the account to hold a declared role. The account is read through the
  store's `UserByID` when it has one, else through `ListUsers`.
- `ErrRoleChanged`, answered as a 409 with the code `role_changed` when
  the account's role moved between the check and the write.

### Changed

- **Breaking.** `Identity` holds two lists, so it can no longer be
  compared with `==`. Compare its `ID` instead.
- **Breaking.** `AdminStore` gains `SetUserRoleFrom` and
  `SetUserDisabledFrom`, which write only while the account still holds
  the role checked, or return `ErrRoleChanged`. With a role source the
  admin handlers write through them. `testkit` implements both and
  `storetest` checks them.

## [0.18.0] - 2026-10-10

### Added

- `storetest`, the contract every account store keeps: `Run` for any
  store, and `RunHeld` for a store that can hold an account in a write
  transaction.
- The in-memory store in `testkit` gains `DeleteExpiredSessions` and
  `GrantRoleToRoleless`.

### Fixed

- The in-memory store takes calls from several goroutines at once.
- The in-memory store's `SetUserRole` and `SetUserDisabledUnderCover`
  refuse with `gouncer.ErrLastPrivileged` to leave no enabled account
  under a privileged role, as the PostgreSQL store does.
- The in-memory store's `ReplaceToken` refuses an invite for a confirmed
  account.
- The in-memory store's `DeleteExpiredTokens` spares an unconfirmed
  account that still holds a live invite, and removes a stranded
  account's sessions and tokens with it.

## [0.17.0] - 2026-10-10

### Added

- `Sweep`, one sweep of expired sessions and tokens now, which returns
  both counts, with `ErrSweepSessions` and `ErrSweepTokens` marking the
  half that failed.

### Changed

- The module needs Go 1.27.2.

## [0.16.0] - 2026-10-05

### Added

- `CrossOriginGuard`, root middleware on `http.NewCrossOriginProtection`
  that refuses cross-origin browser writes with a 403 and the code
  `request_cross_origin`.
- Each refused write logs `write refused` with the reason `fetch-site`
  or `origin`.
- The guard reads no forwarded headers, so a reverse proxy must keep the
  visitor's `Host`.

## [0.15.0] - 2026-08-31

### Added

- `InvitesConfig.ResetTokensLive`, how many reset tokens may stand at
  once. Anything below one applies 1, so a nonsensical cap falls back to
  the most restrictive one rather than refusing every reset. That keeps
  the single link behaviour, so a
  consumer is unchanged until it opts in. With a higher cap a repeated
  `RequestReset` stacks an independent link instead of refusing, and
  refuses with `gouncer.ErrTokenExists` only at the cap. No request can
  invalidate a link someone already holds.

### Changed

- **Breaking.** `InviteStore.CreateToken` takes the number of live
  tokens it may admit, refusing at that cap. The invite flow passes 1.
- **Breaking behaviour, unchanged signature.** `ResetByToken` must also
  end every other reset token the account holds, in the same change, so
  spending any link of a stack kills its siblings. A store adopting this
  release has to write both. Adopting only the signature leaves siblings
  redeemable after a completed reset, which the compiler cannot catch.
  A store that writes neither still behaves correctly while
  `ResetTokensLive` is left at 1, since a single standing link is its
  own family.
- The testkit store matches both.

### Removed

- **Breaking.** `Invites.ResendReset`, one release after it shipped.
  Nothing consumed it, stacking covers the delivery retry it existed
  for, and replacing a standing reset token is exactly the operation a
  public endpoint must never reach. No alias keeps the name.

## [0.14.0] - 2026-08-31

### Added

- `Invites.ResendReset`, replacing the standing reset token of a
  confirmed enabled account so a failed delivery can be retried.

## [0.13.0] - 2026-08-30

### Added

- `Account` carries `Confirmed`, false for an invited account until
  activation.

## [0.12.0] - 2026-08-29

### Added

- `Invites`, the invite and reset flows over an `InviteStore`: `Invite`
  creates an unconfirmed account with its activation token,
  `ResendInvite` replaces a pending token, `RedeemInvite` sets the
  password, confirms the address and answers the account,
  `RequestReset` issues a reset token for confirmed enabled accounts
  only, and `RedeemReset` replaces the password and ends every session
  the account holds.
- `InviteStore` asks for each redemption whole. `ActivateByToken` spends
  the invite token, stores the password and confirms the address, and
  `ResetByToken` spends the reset token, stores the password and ends
  every session, each landing complete or not at all. A refused
  redemption spends no token, so the same link stays good and a
  transient store failure costs the holder nothing.
- `InviteStore` asks for each issuance whole too. `CreateToken` stores a
  token only for an enabled account, and `ReplaceToken` puts one in
  place of every token the account holds for the same purpose as one
  change. A refused resend therefore leaves the standing invite good
  rather than stranding the account without a link.
- Disabling an account revokes every invite and reset token it holds,
  so a link posted before the disable stays dead through any later
  re-enable. Issuance and both redemptions answer
  `gouncer.ErrUserNotFound` for a disabled account, so a disable cannot
  be straddled by a token being minted or spent, and `ResendInvite`
  refuses one the way `RequestReset` always has.
- `ActivateByToken` answers `gouncer.ErrUserNotFound` for an account
  already confirmed, so a token minted while another redemption
  activates the same account cannot replace the password it settled on.
- Token secrets reach the caller alone. The store is handed the hash
  by itself, so no `InviteStore` is in a position to persist one.
- `InviteStore`, the storage capabilities the flows need beyond
  `gouncer.Store`, and `ErrAlreadyActivated`.
- `DefaultInviteTTL` (seven days) and `DefaultResetTTL` (one hour).
- `TokenReaper`, swept by the reaper alongside sessions when the store
  offers it, taking expired tokens and the unconfirmed accounts an
  expired invite leaves behind.
- The testkit store carries tokens and implements every new capability.

### Changed

- The module builds against gouncer v0.4.0.

## [0.11.0] - 2026-08-25

### Changed

- `EnsureAdmin` stamps its role onto an existing account that holds
  none, so a seed run repairs an installation that adopted roles after
  the account was created. An account already holding any role is left
  exactly as it is.

## [0.10.0] - 2026-08-23

### Changed

- **Breaking.** The error body is named for what it is. `Refusal` becomes
  `ErrorResponse` and carries its JSON tags itself, `RespondRefusal`
  folds into `RespondError`, which now takes the struct instead of a
  bare message, and `RefusalForAuthError` becomes
  `ErrorResponseForAuthError`. No alias keeps the old names.
- Nothing on the wire changes. The envelope stays `{error, code, meta}`
  and every code keeps its value, `self_disable_refused`,
  `self_role_refused` and `last_privileged_refused` included.

## [0.9.0] - 2026-08-22

### Changed

- **Breaking.** The concept is named role, never rank. `Identity.Rank`
  becomes `Identity.Role` and `Account.Rank` becomes `Account.Role`, both
  carrying `role` on the wire, `SetAccountRank` becomes `SetAccountRole`,
  the `SetRank` handler becomes `SetRole`, `AdminStore.SetUserRank`
  becomes `SetUserRole`, and `ErrSelfRank` becomes `ErrSelfRole`.
  `CreateAccount`, `CreateAdmin` and `EnsureAdmin` keep their names and
  take a role. No alias keeps the old names.
- **Breaking.** The refusal codes `rank_insufficient` and
  `self_rank_refused` become `role_insufficient` and `self_role_refused`,
  and the `rank` field in the body that creates an account or writes the
  role of one becomes `role`, which the role write requires.
- `testkit.Store` matches, with `SetRoleErr` in place of `SetRankErr`.
- Requires `gouncer` v0.3.0 for its role vocabulary.

## [0.8.0] - 2026-08-21

### Changed

- **Breaking.** `CreateAdmin` and `EnsureAdmin` take the rank the account
  starts under, refusing an empty one. Neither reads the privileged ranks,
  so the caller names a rank its own gate admits.

## [0.7.0] - 2026-08-20

### Added

- `AdminConfig`, naming the store an administration serves and the ranks
  it admits.
- `Account.Rank`, the rank a listed account holds, and a `rank` field in
  the body that creates an account, naming the rank it starts under.
- `AdminHandlers.SetRank` and `AdminHandlers.SetAccountRank`, writing the
  rank an account holds, refusing an actor changing its own with the code
  `self_rank_refused`.
- `ErrSelfRank`, reported when an account changes its own rank.
- The refusal code `last_privileged_refused`, answering a write that
  would leave no enabled account under a privileged rank.

### Changed

- **Breaking.** `NewAdmin` takes an `AdminConfig` rather than a store.
- **Breaking.** `CreateAccount` takes the rank the account starts under.
- **Breaking.** `AdminStore` requires `SetUserDisabledUnderCover` and
  `SetUserRank` in place of `SetUserDisabled`, so every disable an
  administration performs passes the privileged guard.
- Every administration route refuses an actor holding no privileged rank
  with the code `rank_insufficient`. Configuring no ranks admits every
  actor, so a consumer is unaffected until it names them.

## [0.6.0] - 2026-08-20

### Added

- `Identity.Rank`, the rank the authenticated account holds, resolved by
  both `Authenticate` and `SessionIdentity`.
- `Config.Privileged`, the ranks a gate admits, copied on construction so
  a caller mutating its own slice cannot widen a gate.
- `Handlers.RequirePrivilege`, refusing a request whose identity holds no
  privileged rank with the code `rank_insufficient`. Configuring no ranks
  admits every request.

### Changed

- Requires `gouncer` v0.2.0 for its rank vocabulary.
- The toolchain moves to go1.26.7, which carries the standard library
  fixes for GO-2026-5972, GO-2026-6088 and GO-2026-6090.

## [0.5.0] - 2026-08-17

### Added

- A stable `Code` on every refusal, so a consumer can answer a refusal in
  its own words rather than matching on message text.

## [0.4.0] - 2026-08-06

### Added

- `Handlers.Authenticate`, `Handlers.StartSession`, `Handlers.EndSession`,
  `Handlers.SessionIdentity`, and `Handlers.CookieName`, the transport free
  service seams the HTTP handlers now delegate to.
- `ErrInvalidCredentials`, reported by `Authenticate` for unknown, wrong,
  or disabled logins.
- `Account`, `AdminHandlers.ListAccounts`, `AdminHandlers.CreateAccount`,
  and `AdminHandlers.SetAccountDisabled`, the administration seams behind
  the admin handlers.
- `ErrSelfDisable`, reported when an account disables itself.

## [0.3.0] - 2026-07-30

### Added

- `testkit.Store.UserByID`, keeping the in-memory double aligned with the
  postgres store.

## [0.2.0] - 2026-07-26

### Added

- `EnsureAdmin` creating a user account unless the email is already
  taken, for non-interactive bootstrapping such as development seeders.

## [0.1.0] - 2026-07-16

### Added

- `Config` and `New` building `Handlers` with `Login`, `Logout`,
  `Session`, and the `RequireSession` middleware, with a configurable
  cookie name and session lifetime.
- `Identity`, `WithIdentity`, and `IdentityFromContext` for the
  authenticated request identity.
- `AdminStore` and `NewAdmin` building `AdminHandlers` with `List`,
  `Create`, and `SetDisabled`, guarding against self-disabling.
- `SessionReaper` and `NewReaper` building a `Reaper` that sweeps
  expired sessions with `Start` and `Stop`.
- `CreateAdmin` for command-line account bootstrapping.
- `Respond`, `RespondError`, `Decode`, `MaxRequestBodyBytes`, and
  `StatusForAuthError` JSON helpers shared with application handlers.
- `testkit.Store`, an in-memory store double encoding the gouncer
  contract semantics.

[0.13.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.13.0
[0.12.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.12.0
[0.11.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.11.0
[0.10.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.10.0
[0.9.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.9.0
[0.8.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.8.0
[0.7.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.7.0
[0.6.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.6.0
[0.5.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.5.0
[0.4.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.4.0
[0.3.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.3.0
[0.2.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.2.0
[0.1.0]: https://github.com/gopherium/gouncer/releases/tag/authkit%2Fv0.1.0
